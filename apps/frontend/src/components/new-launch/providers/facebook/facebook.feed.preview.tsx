'use client';

import React from 'react';
import {
  AccountName,
  Avatar,
  CardPost,
  Folded,
  ReelOverlay,
  isVertical,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.parts';
import {
  captionCoversCheck,
  compact,
  hashtagsCheck,
  hookCheck,
  lengthCheck,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.checks';
import { FeedPreview } from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.types';

const fold = (limits: { visibleCharacters?: number }) =>
  limits.visibleCharacters || 125;

// Facebook: a Page post in the feed; a vertical video plays as a Reel on phones
export const facebookFeedPreview: FeedPreview = {
  label: (view, post, t) =>
    view === 'web'
      ? t('preview_facebook_web', 'Facebook · Page feed')
      : post.media?.video && isVertical(post.media)
      ? t('preview_facebook_reel', 'Facebook Reel')
      : t('preview_facebook_app', 'Facebook app'),
  Web: ({ post }) => (
    <CardPost
      post={post}
      header={
        <>
          <Avatar post={post} size={22} />
          <AccountName post={post} sub="now" />
        </>
      }
      foldAt={fold(post.limits)}
      more="See more"
      mediaClassName={
        isVertical(post.media) ? 'w-full aspect-[4/5]' : 'w-full aspect-video'
      }
    />
  ),
  Phone: ({ post }) =>
    post.media?.video && isVertical(post.media) ? (
      <ReelOverlay post={post}>
        <b className="block mb-[2px]">{post.account.name} · Follow</b>
        <Folded text={post.text} at={60} more="See more" />
      </ReelOverlay>
    ) : (
      <div className="pt-[24px]">
        <CardPost
          post={post}
          header={
            <>
              <Avatar post={post} size={20} />
              <AccountName post={post} sub="now" />
            </>
          }
          foldAt={fold(post.limits)}
          more="See more"
          mediaClassName="w-full aspect-[4/5]"
          className="max-w-none rounded-none border-x-0"
        />
      </div>
    ),
  checks: (post, view, t) =>
    compact([
      hookCheck(post, fold(post.limits), t),
      lengthCheck(post, t),
      view === 'phone' ? captionCoversCheck(post, t) : null,
      hashtagsCheck(post, t),
    ]),
};
