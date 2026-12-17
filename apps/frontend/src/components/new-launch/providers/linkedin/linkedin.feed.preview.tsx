'use client';

import React from 'react';
import {
  AccountName,
  Avatar,
  CardPost,
  isVertical,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.parts';
import {
  compact,
  hashtagsCheck,
  hookCheck,
  lengthCheck,
  sideBarsCheck,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.checks';
import { FeedPreview } from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.types';

const fold = (limits: { visibleCharacters?: number }) =>
  limits.visibleCharacters || 140;

// LinkedIn: the feed on the web shows video wide; the app shows it tall
export const linkedinFeedPreview: FeedPreview = {
  label: (view, post, t) =>
    view === 'web'
      ? t('preview_linkedin_web', 'LinkedIn · feed')
      : t('preview_linkedin_app', 'LinkedIn app'),
  Web: ({ post }) => (
    <CardPost
      post={post}
      header={
        <>
          <Avatar post={post} size={22} square />
          <AccountName post={post} sub="now" />
        </>
      }
      foldAt={fold(post.limits)}
      more="see more"
      mediaClassName="w-full aspect-video"
    />
  ),
  Phone: ({ post }) => (
    <div className="pt-[24px]">
      <CardPost
        post={post}
        header={
          <>
            <Avatar post={post} size={20} square />
            <AccountName post={post} sub="now" />
          </>
        }
        foldAt={fold(post.limits)}
        more="more"
        mediaClassName={
          isVertical(post.media) ? 'w-full aspect-[4/5]' : 'w-full aspect-video'
        }
        className="max-w-none rounded-none border-x-0"
      />
    </div>
  ),
  checks: (post, view, t) =>
    compact([
      hookCheck(post, fold(post.limits), t),
      lengthCheck(post, t),
      view === 'web'
        ? sideBarsCheck(post, t)
        : isVertical(post.media) && post.media?.video
        ? {
            ok: true,
            text: t(
              'check_vertical_phone',
              'Vertical video fills the screen on phones'
            ),
          }
        : null,
      hashtagsCheck(post, t),
    ]),
};
