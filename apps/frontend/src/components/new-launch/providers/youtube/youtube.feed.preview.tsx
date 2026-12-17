'use client';

import React from 'react';
import clsx from 'clsx';
import {
  Avatar,
  Folded,
  MediaBox,
  ReelOverlay,
  feedColors,
  isVertical,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.parts';
import {
  captionCoversCheck,
  compact,
  lengthCheck,
  titleCheck,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.checks';
import { FeedPreview } from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.types';

// YouTube: Shorts on desktop or the watch page, a Short or the app on phones
export const youtubeFeedPreview: FeedPreview = {
  label: (view, post, t) =>
    isVertical(post.media)
      ? view === 'web'
        ? t('preview_youtube_shorts_web', 'YouTube · Shorts on desktop')
        : t('preview_youtube_short', 'YouTube Short')
      : view === 'web'
      ? t('preview_youtube_web', 'YouTube · watch page')
      : t('preview_youtube_app', 'YouTube app'),
  Web: ({ post }) => {
    const c = feedColors(post.dark);
    return isVertical(post.media) ? (
      <div className="flex gap-[10px] items-end w-full max-w-[300px]">
        <MediaBox
          media={post.media}
          cover
          className="w-[150px] aspect-[9/16] rounded-[10px] shrink-0"
        />
        <div className={clsx('flex flex-col gap-[4px] text-[10px]', c.text)}>
          <b className="text-[12px] leading-[1.25] line-clamp-3">
            {post.title}
          </b>
          <span className={c.muted}>{post.account.name} · Subscribe</span>
        </div>
      </div>
    ) : (
      <div
        className={clsx(
          'flex flex-col gap-[6px] w-full max-w-[300px] text-[10px]',
          c.text
        )}
      >
        <MediaBox
          media={post.media}
          className="w-full aspect-video rounded-[8px]"
        />
        <b className="text-[12px] leading-[1.25] line-clamp-2">{post.title}</b>
        <div className="flex items-center gap-[6px]">
          <Avatar post={post} size={18} />
          <span className={c.muted}>{post.account.name}</span>
        </div>
        <Folded text={post.text} at={100} className={c.muted} />
      </div>
    );
  },
  Phone: ({ post }) => {
    const c = feedColors(post.dark);
    return isVertical(post.media) ? (
      <ReelOverlay post={post}>
        <b className="block mb-[2px]">@{post.account.name} · Subscribe</b>
        <span className="line-clamp-2">{post.title}</span>
      </ReelOverlay>
    ) : (
      <div
        className={clsx(
          'pt-[24px] flex flex-col gap-[6px] text-[10px]',
          c.text
        )}
      >
        <MediaBox media={post.media} className="w-full aspect-video" />
        <div className="flex gap-[6px] px-[8px]">
          <Avatar post={post} size={20} />
          <div className="flex flex-col min-w-0">
            <b className="leading-[1.25] line-clamp-2">{post.title}</b>
            <span className={c.muted}>{post.account.name}</span>
          </div>
        </div>
      </div>
    );
  },
  checks: (post, view, t) =>
    compact([
      titleCheck(post, t, view === 'phone' ? 40 : undefined),
      lengthCheck(post, t),
      view === 'phone' ? captionCoversCheck(post, t) : null,
    ]),
};
