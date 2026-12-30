import {
  CaptionGuidelines,
  PostMetricLabels,
  AuthTokenDetails,
  PostDetails,
  PostResponse,
  SocialProvider,
} from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import {
  RefreshToken,
  SocialAbstract,
  ValidityMedia,
} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { InstagramDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/instagram.dto';
import { InstagramProvider } from '@gitroom/nestjs-libraries/integrations/social/instagram.provider';
import { META_GRAPH_API_VERSION } from '@gitroom/nestjs-libraries/integrations/social/facebook.provider';
import { DashboardFunction } from '@gitroom/nestjs-libraries/integrations/dashboard.function.decorator';
import { Tool } from '@gitroom/nestjs-libraries/integrations/tool.decorator';
import { Integration } from '@prisma/client';

const instagramProvider = new InstagramProvider();

// The token of Meta's Unified Login (a business integration system user
// token) never expires: stored with the same "does not expire" lifetime the
// X provider uses for its non-expiring tokens.
const NEVER_EXPIRES = 999999999;

const graph = `https://graph.facebook.com/${META_GRAPH_API_VERSION}`;

// The redirect registered in the Meta app; plain-http dev URLs go through
// redirectmeto like the other Meta providers
const redirectUri = () =>
  `${
    process?.env.FRONTEND_URL?.indexOf('https') == -1
      ? `https://redirectmeto.com/${process?.env.FRONTEND_URL}`
      : `${process?.env.FRONTEND_URL}`
  }/integrations/social/instagram-unified`;

// Instagram professional accounts (Creator or Business) connected through
// Meta's Instagram API with Unified Login: the person logs in with Instagram
// or Facebook, picks a business portfolio and the accounts to share. No
// Facebook Page is needed. Everything after login is the Facebook-login
// Instagram provider on graph.facebook.com.
export class InstagramUnifiedProvider
  extends SocialAbstract
  implements SocialProvider
{
  identifier = 'instagram-unified';
  name = 'Instagram\n(Instagram login)';
  toolTip =
    'Log in with Instagram or Facebook. Works with Creator and Business accounts; no Facebook Page needed.';
  // one login can share several accounts: they are picked after the login
  isBetweenSteps = true;
  multiAdd = true;
  // until an account is picked the channel holds the business portfolio
  pageRequiredToPost = true;
  // the token never expires: nothing to refresh on a timer or before a call
  noRefreshBeforeCall = true;
  // paid partnership label and Reels audio work on graph.facebook.com
  facebookGraphFeatures = true;
  scopes = [
    'instagram_basic',
    'instagram_content_publish',
    'instagram_manage_comments',
    'instagram_manage_insights',
  ];
  override maxConcurrentJob = 400;
  dto = InstagramDto;
  editor = 'normal' as const;

  isConfigured() {
    return (
      !!process.env.FACEBOOK_APP_ID &&
      !!process.env.FACEBOOK_APP_SECRET &&
      !!process.env.INSTAGRAM_UNIFIED_CONFIG_ID
    );
  }

  maxLength() {
    return 2200;
  }

  // which postAnalytics labels hold the metrics Compare and Insights use
  postMetricLabels: PostMetricLabels = {
    views: ['Views'],
    likes: ['Likes'],
    comments: ['Comments'],
    shares: ['Shares'],
    saves: ['Saves'],
    follows: ['Follows'],
  };

  captionGuidelines(): CaptionGuidelines {
    return {
      maxHashtags: 5,
      visibleCharacters: 125,
      style:
        'Hook in the first line, short lines, a question or call to action near the end, a few emojis at most.',
      format: { aspectRatios: ['9:16', '4:5', '1:1'], maxVideoSeconds: 900 },
      defaultSettings: { post_type: 'post' },
      postTypes: {
        key: 'post_type',
        label: 'Post type',
        options: [
          { value: 'post', label: 'Post (a video goes out as a Reel)' },
          { value: 'story', label: 'Story' },
        ],
      },
      hashtagsInFirstComment: true,
      postingTimes: ['19:30', '12:30'],
    };
  }

  override async checkValidity(
    [firstPost]: Array<ValidityMedia[]>,
    settings: any
  ): Promise<string | true> {
    if (!firstPost?.length) {
      return 'Should have at least one media';
    }
    if (firstPost.length > 20) {
      return 'Instagram carousel only supports up to 20 media attachments';
    }
    if (this.assetBoolean(settings?.is_trial_reel)) {
      if ((firstPost?.length ?? 0) > 1) {
        return 'Trial Reels can only have one video';
      }
      const hasVideo = firstPost?.some(
        (f) => (f?.path?.indexOf?.('mp4') ?? -1) > -1
      );
      if (!hasVideo) {
        return 'Trial Reels must be a video';
      }
    }
    if (firstPost?.some((f) => (f?.alt?.length ?? 0) > 1000)) {
      return 'Instagram alt text can be up to 1000 characters';
    }
    // graph.facebook.com takes Reels audio, with the same limits as the
    // Facebook-login Instagram channel
    if (settings?.audio?.id) {
      if (settings?.post_type === 'story') {
        return 'Audio can only be added to Reels, not to Stories';
      }
      if ((firstPost?.length ?? 0) > 1) {
        return 'Audio can only be added to a single video Reel';
      }
      const hasVideo = firstPost?.some(
        (f) => (f?.path?.indexOf?.('mp4') ?? -1) > -1
      );
      if (!hasVideo) {
        return 'Audio can only be added to a video Reel';
      }
    }
    return true;
  }

  public override handleErrors(
    body: string,
    status: number
  ):
    | {
        type: 'refresh-token' | 'bad-body' | 'retry' | 'disconnect';
        value: string;
      }
    | undefined {
    const handled = instagramProvider.handleErrors(body, status);
    // The business token stays valid when the account stops being a
    // professional one, so a refresh can't fix it: fail the post with the
    // message instead of refreshing and retrying it
    if (
      handled?.type === 'refresh-token' &&
      body.toLowerCase().indexOf('the user is not an instagram business') > -1
    ) {
      return { type: 'bad-body', value: handled.value };
    }
    return handled;
  }

  async generateAuthUrl() {
    const state = makeSecureId(6);
    return {
      url:
        'https://www.facebook.com/dialog/oauth' +
        `?client_id=${process.env.FACEBOOK_APP_ID}` +
        `&config_id=${process.env.INSTAGRAM_UNIFIED_CONFIG_ID}` +
        `&redirect_uri=${encodeURIComponent(redirectUri())}` +
        '&response_type=code' +
        `&state=${state}` +
        // shows both the Instagram and the Facebook login, also to someone
        // already logged in to Facebook
        '&prompt=login',
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  // The business portfolio the token belongs to: the channel's root until an
  // Instagram account is picked
  private async business(accessToken: string) {
    const me = await (
      await fetch(
        `${graph}/me?fields=id,name,client_business_id&access_token=${accessToken}`
      )
    ).json();
    if (me.error || !me.id) {
      throw new Error(
        me.error?.message || 'Could not read the Instagram login, please connect again'
      );
    }
    return {
      id: String(me.client_business_id || me.id),
      name: me.name || 'Instagram',
    };
  }

  async authenticate(params: {
    code: string;
    codeVerifier: string;
    refresh: string;
  }) {
    const exchange = await (
      await fetch(
        `${graph}/oauth/access_token` +
          `?client_id=${process.env.FACEBOOK_APP_ID}` +
          `&redirect_uri=${encodeURIComponent(
            `${redirectUri()}${
              params.refresh ? `?refresh=${params.refresh}` : ''
            }`
          )}` +
          `&client_secret=${process.env.FACEBOOK_APP_SECRET}` +
          `&code=${params.code}`
      )
    ).json();

    if (!exchange.access_token) {
      console.error(
        'Instagram unified login token exchange failed:',
        JSON.stringify(exchange.error || {})
      );
      throw new Error(
        exchange.error?.message || 'Instagram token exchange failed'
      );
    }
    const accessToken: string = exchange.access_token;

    // a system user token may not answer me/permissions: then the scopes the
    // configuration grants are trusted, the login does not fail over it
    let scopes = this.scopes;
    try {
      const { data } = await (
        await fetch(`${graph}/me/permissions?access_token=${accessToken}`)
      ).json();
      if (Array.isArray(data) && data.length) {
        scopes = data
          .filter((d: any) => d.status === 'granted')
          .map((p: any) => p.permission);
      } else {
        console.log(
          'Instagram unified login: me/permissions not available, scope check skipped'
        );
      }
    } catch (err) {
      console.log(
        'Instagram unified login: me/permissions failed, scope check skipped'
      );
    }
    this.checkScopes(this.scopes, scopes);

    const { id, name } = await this.business(accessToken);

    return {
      id,
      name,
      accessToken,
      refreshToken: accessToken,
      expiresIn: NEVER_EXPIRES,
      picture: '',
      username: '',
      scopes,
    };
  }

  // The token does not expire: a refresh only checks it still works (it stops
  // when the account moves to another portfolio or the app is removed) and
  // keeps it. The account itself is re-read by reConnect.
  async refreshToken(refresh_token: string): Promise<AuthTokenDetails> {
    const { id, name } = await this.business(refresh_token);
    // a token that shares no account anymore (the app was removed, the
    // account moved to another portfolio) needs a new login; a list that
    // fails for a moment (a rate limit) doesn't decide that
    const shared = await this.pages(refresh_token).catch(() => null);
    if (shared && !shared.length) {
      throw new Error(
        'No Instagram account is shared with Allika anymore, please reconnect the channel'
      );
    }
    return {
      id,
      name,
      accessToken: refresh_token,
      refreshToken: refresh_token,
      expiresIn: NEVER_EXPIRES,
      picture: '',
      username: '',
    };
  }

  // the Instagram accounts the business shared with the app
  @DashboardFunction()
  async pages(accessToken: string) {
    const accounts: { id: string; username?: string }[] = [];
    let nextUrl: string | undefined =
      `${graph}/me/assigned_instagram_accounts?fields=id,username&limit=100&access_token=${accessToken}`;
    while (nextUrl) {
      const response: any = await (await fetch(nextUrl)).json();
      if (response.error) {
        throw new Error(response.error.message);
      }
      accounts.push(...(response.data || []));
      nextUrl = response.paging?.next;
    }

    return Promise.all(
      accounts.map(async (account) => {
        const profile = await this.profile(accessToken, account.id).catch(
          () => ({} as Awaited<ReturnType<typeof this.profile>>)
        );
        return {
          id: account.id,
          username: profile.username || account.username || '',
          name: profile.name || profile.username || account.username || '',
          picture: { data: { url: profile.picture || '' } },
        };
      })
    );
  }

  private async profile(accessToken: string, id: string) {
    const data = await (
      await fetch(
        `${graph}/${id}?fields=id,username,name,profile_picture_url&access_token=${accessToken}`
      )
    ).json();
    if (data.error || !data.id) {
      throw new Error(
        data.error?.message || 'Could not read this Instagram account'
      );
    }
    return {
      id: String(data.id),
      username: data.username as string,
      name: (data.name || data.username) as string,
      picture: (data.profile_picture_url || '') as string,
    };
  }

  // the picked account: its Instagram id becomes the channel's internalId and
  // the business token is used as is
  async fetchPageInformation(accessToken: string, data: { id: string }) {
    const { id, username, name, picture } = await this.profile(
      accessToken,
      data.id
    );
    return {
      id,
      name,
      picture,
      access_token: accessToken,
      username,
    };
  }

  async reConnect(
    id: string,
    requiredId: string,
    token: string
  ): Promise<Omit<AuthTokenDetails, 'refreshToken' | 'expiresIn'>> {
    // a list that fails (a rate limit) doesn't prove the account is gone:
    // reading the account itself below decides then
    const shared = await this.pages(token)
      .then((list) => list.some((p) => p.id === requiredId))
      .catch(() => true);
    if (!shared) {
      throw new Error(
        'This Instagram account is no longer shared with Allika. Connect it again and pick it in the Instagram login'
      );
    }
    const information = await this.fetchPageInformation(token, {
      id: requiredId,
    });
    return {
      id: information.id,
      name: information.name,
      accessToken: information.access_token,
      picture: information.picture,
      username: information.username,
    };
  }

  // Reels audio for the Audio picker, same as the Facebook-login channel
  @Tool({
    description:
      'Search audio (music or original sounds) to attach to a Reel via the "audio" setting, an empty query returns trending audio',
    dataSchema: [
      {
        key: 'q',
        type: 'string',
        description: 'Search query, leave empty for trending audio',
      },
      {
        key: 'type',
        type: 'string',
        description: 'Either "music" or "original_sound", defaults to "music"',
      },
    ],
  })
  async audioSearch(
    token: string,
    data: { q?: string; type?: 'music' | 'original_sound' },
    internalId?: string
  ) {
    // the search runs with the Facebook-login channel's error handling, which
    // asks for a token refresh on some errors a refresh of this business
    // token can't fix: the picker shows no audio then instead of retrying
    return instagramProvider
      .audioSearch(token, data, internalId)
      .catch((err) => {
        if (err instanceof RefreshToken) {
          console.log('Instagram unified audio search failed:', err.message);
          return [];
        }
        throw err;
      });
  }

  async post(
    id: string,
    accessToken: string,
    postDetails: PostDetails<InstagramDto>[],
    integration: Integration
  ): Promise<PostResponse[]> {
    return instagramProvider.post(
      id,
      accessToken,
      postDetails,
      integration,
      'graph.facebook.com'
    );
  }

  async postPending(
    id: string,
    accessToken: string,
    postDetails: PostDetails<InstagramDto>[],
    integration: Integration
  ): Promise<PostResponse[]> {
    return instagramProvider.postPending(
      id,
      accessToken,
      postDetails,
      integration,
      'graph.facebook.com'
    );
  }

  // the graph domain travels inside pendingData, so these are pure delegations
  override async checkPostStatus(
    accessToken: string,
    pendingData: any,
    integration: Integration
  ) {
    return instagramProvider.checkPostStatus(
      accessToken,
      pendingData,
      integration
    );
  }

  override async finalizePost(
    accessToken: string,
    pendingData: any,
    integration: Integration
  ) {
    return instagramProvider.finalizePost(
      accessToken,
      pendingData,
      integration
    );
  }

  async comment(
    id: string,
    postId: string,
    lastCommentId: string | undefined,
    accessToken: string,
    postDetails: PostDetails<InstagramDto>[],
    integration: Integration
  ): Promise<PostResponse[]> {
    return instagramProvider.comment(
      id,
      postId,
      lastCommentId,
      accessToken,
      postDetails,
      integration,
      'graph.facebook.com'
    );
  }

  analyticsDays() {
    return [7, 30];
  }

  async analytics(id: string, accessToken: string, date: number, offset = 0) {
    return instagramProvider.analytics(
      id,
      accessToken,
      date,
      offset,
      'graph.facebook.com'
    );
  }

  async postAnalytics(
    integrationId: string,
    accessToken: string,
    postId: string,
    date: number,
    integration?: Integration
  ) {
    return instagramProvider.postAnalytics(
      integrationId,
      accessToken,
      postId,
      date,
      integration,
      'graph.facebook.com'
    );
  }

  async postComments(
    integrationId: string,
    accessToken: string,
    postId: string,
    integration?: Integration
  ) {
    return instagramProvider.postComments(
      integrationId,
      accessToken,
      postId,
      integration,
      'graph.facebook.com'
    );
  }

  async replyToComment(
    integrationId: string,
    accessToken: string,
    commentId: string,
    message: string,
    integration?: Integration
  ) {
    return instagramProvider.replyToComment(
      integrationId,
      accessToken,
      commentId,
      message,
      integration,
      'graph.facebook.com'
    );
  }
}
