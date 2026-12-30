import { Integration } from '@prisma/client';

export interface ClientInformation {
  client_id: string;
  client_secret: string;
  instanceUrl: string;
}
export interface IAuthenticator {
  authenticate(
    params: {
      code: string;
      codeVerifier: string;
      refresh?: string;
    },
    clientInformation?: ClientInformation
  ): Promise<AuthTokenDetails | string>;
  refreshToken(refreshToken: string): Promise<AuthTokenDetails>;
  reConnect?(
    id: string,
    requiredId: string,
    accessToken: string
  ): Promise<Omit<AuthTokenDetails, 'refreshToken' | 'expiresIn'>>;
  generateAuthUrl(
    clientInformation?: ClientInformation
  ): Promise<GenerateAuthUrlResponse>;
  analytics?(
    id: string,
    accessToken: string,
    date: number,
    offset?: number // Days to move the window back: offset = date loads the previous period
  ): Promise<AnalyticsData[]>;
  analyticsPreviousPeriod?: boolean; // analytics() honors `offset`, so the previous period is loaded for comparison
  analyticsDays?(): number[]; // Date ranges (in days) analytics() supports, empty hides the channel analytics
  postAnalytics?(
    integrationId: string,
    accessToken: string,
    postId: string,
    fromDate: number,
    integration?: Integration
  ): Promise<AnalyticsData[]>;
  resolveReleaseId?(
    accessToken: string,
    releaseId: string,
    integration: Integration,
    settings: any,
    releaseURL: string
  ): Promise<
    | { postId: string; releaseURL: string }
    | { pending: true }
    | { unavailable: true }
    | undefined
  >; // Final id + URL to persist when the stored releaseId is still a publish id, pending when the platform has no final id yet, unavailable when the post will never get one, undefined when nothing to resolve
  releaseUrl?(
    accessToken: string,
    releaseId: string,
    integration: Integration
  ): Promise<string | undefined>; // URL of a post the user connected by hand
  changeNickname?(
    id: string,
    accessToken: string,
    name: string
  ): Promise<{ name: string }>;
  changeProfilePicture?(
    id: string,
    accessToken: string,
    url: string
  ): Promise<{ url: string }>;
  missing?(
    id: string,
    accessToken: string
  ): Promise<{ id: string; url: string }[]>;
  postComments?(
    integrationId: string,
    accessToken: string,
    postId: string,
    integration?: Integration
  ): Promise<PlatformComment[]>; // The audience's comments on a published post, newest first, each with its replies
  replyToComment?(
    integrationId: string,
    accessToken: string,
    commentId: string,
    message: string,
    integration?: Integration
  ): Promise<PlatformComment>; // Replies to a comment as the channel, returns the new reply
}

// A comment the audience left on a published post, read from the platform
export interface PlatformComment {
  id: string;
  author: string;
  picture?: string;
  text: string;
  date: string; // ISO date of the comment
  likes?: number;
  fromChannel?: boolean; // Written by the channel itself
  canReply: boolean; // Replies can be posted under it (top-level comments only on most platforms)
  replies: PlatformComment[];
}

export interface AnalyticsBreakdown {
  label: string; // The dimension, e.g. 'Content type'
  values: Array<{ label: string; total: string }>;
}

export interface AnalyticsData {
  label: string;
  data: Array<{ total: string; date: string }>;
  percentageChange: number;
  average?: boolean; // averaged instead of summed, and shown with a %
  ratio?: boolean; // The values are 0-1 ratios, shown as percentages
  notDaily?: boolean; // The points are not one per day (e.g. a start and an end value): the period total is shown, never charted
  aggregation?: 'sum' | 'average' | 'latest'; // How the daily points make the period value: sum (default), average (daily unique counts like reach) or latest (levels like total followers)
  breakdowns?: AnalyticsBreakdown[]; // The metric split by a dimension (content type, reaction...), shown inside its card
  total?: string; // The period value, set by the analytics service from data and aggregation
  previous?: { total: string; from: string; to: string }; // The same metric over the previous period of the same length, when the provider loads it
}

export type GenerateAuthUrlResponse = {
  url: string;
  codeVerifier: string;
  state: string;
};

export type AuthTokenDetails = {
  id: string;
  name: string;
  error?: string;
  accessToken: string; // The obtained access token
  refreshToken?: string; // The refresh token, if applicable
  expiresIn?: number; // The duration in seconds for which the access token is valid
  picture?: string;
  username: string;
  scopes?: string[]; // The permissions the user granted, when the platform reports them
  additionalSettings?: {
    title: string;
    description: string;
    type: 'checkbox' | 'text' | 'textarea';
    value: any;
    regex?: string;
  }[];
};

export interface ISocialMediaIntegration {
  post(
    id: string,
    accessToken: string,
    postDetails: PostDetails[],
    integration: Integration
  ): Promise<PostResponse[]>; // Schedules a new post

  postPending?(
    id: string,
    accessToken: string,
    postDetails: PostDetails[],
    integration: Integration
  ): Promise<PostResponse[]>; // Like `post`, but may return a `pending` response the workflow resolves via checkPostStatus / finalizePost

  comment?(
    id: string,
    postId: string,
    lastCommentId: string | undefined,
    accessToken: string,
    postDetails: PostDetails[],
    integration: Integration
  ): Promise<PostResponse[]>; // Schedules a new post
}

export type PostResponse = {
  id: string; // The db internal id of the post
  postId: string; // The ID of the scheduled post returned by the platform
  releaseURL: string; // The URL of the post on the platform
  status: string; // Status of the operation or initial post status, 'pending' means the workflow must poll checkPostStatus
  pendingData?: any; // Opaque provider state used by checkPostStatus / finalizePost, never inspected by generic code
};

// Returned by checkPostStatus / finalizePost:
// 'pending' - the platform is still processing, poll again later
// 'ready' - processing is done, the workflow must call finalizePost to run the remaining mutations
// 'completed' - the post is fully published
//
// Contract: once finalizePost's mutations have actually gone through on the
// platform, checkPostStatus must return 'completed' - never 'ready' again -
// otherwise a finalizePost retry after an unknown-outcome failure would re-run
// the mutations and duplicate the post. The only exception: when finalizePost's
// mutation is idempotent (like setting a thumbnail), returning 'ready' again is
// allowed, since re-running it cannot duplicate anything.
export type PendingCheckResponse =
  | { status: 'pending'; pendingData: any }
  | { status: 'ready'; pendingData: any }
  | { status: 'completed'; postId: string; releaseURL: string };

export type PostDetails<T = any> = {
  id: string;
  message: string;
  settings: T;
  media?: MediaContent[];
  poll?: PollDetails;
};

export type PollDetails = {
  options: string[]; // Array of poll options
  duration: number; // Duration in hours for which the poll will be active
};

export type MediaContent = {
  type: 'image' | 'video'; // Type of the media content
  path: string;
  alt?: string;
  thumbnail?: string;
  thumbnailTimestamp?: number;
};

export type FetchPageInformationResult = {
  id: string;
  name: string;
  access_token: string;
  picture: string;
  username: string;
};

// What the AI caption writer (Upload & Schedule) needs to know about a
// platform beyond maxLength. Each provider describes itself, so the generic
// caption code never checks which platform it is writing for.
export type CaptionGuidelines = {
  // the most hashtags a post may carry
  maxHashtags?: number;
  // characters shown before the platform folds the text behind "more"
  visibleCharacters?: number;
  // a separate title field, filled into the provider settings
  title?: { maxLength: number; settingsKey: string };
  // keyword tags (not hashtags), filled into the provider settings
  tags?: { maxTotalLength: number; settingsKey: string };
  // how text on this platform is usually written
  style?: string;
  // the media shapes the feed shows well, like "9:16" or "1:1", and the
  // longest video it takes in seconds; used to warn before posting
  format?: { aspectRatios: string[]; maxVideoSeconds?: number };
  // provider settings every post needs, with a sensible default, so a post
  // can be scheduled without opening the editor
  defaultSettings?: Record<string, any>;
  // a setting the user has to pick, its options come from one of the
  // provider's functions (like a Pinterest board)
  requiredChoice?: { key: string; label: string; function: string };
  // the kinds of post the platform takes (like a feed post or a story): a
  // provider setting with fixed options, the first one is the default
  postTypes?: { key: string; label: string; options: { value: string; label: string }[] };
  // the platform's habit of putting hashtags in the first comment
  hashtagsInFirstComment?: boolean;
  // when its audience engages most, "HH:mm" in the user's timezone, used
  // until the user's own results show better times
  postingTimes?: string[];
};

// The metrics every platform can be compared on (Compare / Insights)
export type PostMetricKey =
  | 'views'
  | 'likes'
  | 'comments'
  | 'shares'
  | 'saves'
  | 'follows';

// Which postAnalytics labels hold each common metric, in order of preference:
// the first label the platform returned is used; a metric left out is not
// reported by this platform
export type PostMetricLabels = Partial<Record<PostMetricKey, string[]>>;

export interface SocialProvider
  extends IAuthenticator,
    ISocialMediaIntegration {
  identifier: string;
  refreshWait?: boolean;
  // A token rejected by finalizePost means its mutation did not run (it makes
  // one mutating call): the post activity then refreshes the token and repeats
  // finalizePost itself. Without it the workflow refreshes and goes back to
  // checkPostStatus, which for an arm -> confirm -> publish provider finds the
  // confirmed attempt and stops with a false "may have already published".
  // Never set it when finalizePost can throw RefreshToken after a mutation
  // that cannot be repeated.
  refreshRepeat?: boolean;
  convertToJPEG?: boolean;
  stripLinks?: (settings?: any) => boolean;
  // posts through graph.facebook.com, where the paid partnership label and
  // Reels audio are available (not on graph.instagram.com)
  facebookGraphFeatures?: boolean;
  refreshCron?: boolean;
  // The token is never refreshed before an analytics / missing call: it
  // cannot be refreshed and does not expire on its stored expiration date,
  // or those calls don't use it
  noRefreshBeforeCall?: boolean;
  refreshErrorMessage?(err: any): string | undefined;
  dto?: any;
  maxLength: (additionalSettings?: any, settings?: any) => number;
  captionGuidelines?(): CaptionGuidelines;
  // false hides the channel from Add Channel, e.g. while the app keys it
  // needs aren't set on this server. Left out = always shown.
  isConfigured?(): boolean;
  postMetricLabels?: PostMetricLabels;
  // for platforms that charge per read: post metrics are read only at the
  // 1 h, 24 h and 7 days checkpoints, never refreshed in between
  metricsCheckpointsOnly?: boolean;
  checkValidity(
    posts: Array<{ path: string; thumbnail?: string; alt?: string }[]>,
    settings: any,
    additionalSettings: any[]
  ): Promise<string | true>;
  checkPostStatus(
    accessToken: string,
    pendingData: any,
    integration: Integration
  ): Promise<PendingCheckResponse>;
  migrationMatch(
    auth: Pick<AuthTokenDetails, 'id' | 'username'>,
    integration: Omit<Integration, 'token' | 'refreshToken'>
  ): boolean;
  finalizePost(
    accessToken: string,
    pendingData: any,
    integration: Integration
  ): Promise<PendingCheckResponse>;
  editor: 'none' | 'normal' | 'markdown' | 'html';
  inlineImages?: (settings?: any) => boolean;
  customFields?: () => Promise<
    {
      key: string;
      label: string;
      defaultValue?: string;
      validation: string;
      type: 'text' | 'password';
      hint?: string;
    }[]
  >;
  name: string;
  toolTip?: string;
  oneTimeToken?: boolean;
  isBetweenSteps: boolean;
  // several pages of one login can be picked at once, each saved as a channel
  multiAdd?: boolean;
  pageRequiredToPost?: boolean;
  isPageId?: (internalId: string) => boolean;
  scopes: string[];
  externalUrl?: (
    url: string
  ) => Promise<{ client_id: string; client_secret: string }>;
  mention?: (
    token: string,
    data: { query: string },
    id: string,
    integration: Integration
  ) => Promise<
    | { id: string; label: string; image: string; doNotCache?: boolean }[]
    | { none: true }
  >;
  mentionFormat?(idOrHandle: string, name: string): string;
  fetchPageInformation?(
    accessToken: string,
    data: any
  ): Promise<FetchPageInformationResult>;
}

