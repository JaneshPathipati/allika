'use client';

import React, { FC } from 'react';
import clsx from 'clsx';
import {
  Avatar,
  Folded,
  MediaBox,
  feedColors,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.parts';
import {
  compact,
  hashtagsCheck,
  lengthCheck,
  titleCheck,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.checks';
import {
  FeedPost,
  FeedPreview,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.types';

// A Pin: tall picture, title, a short start of the description
const Pin: FC<{ post: FeedPost; phone?: boolean }> = ({ post, phone }) => {
  const c = feedColors(post.dark);
  return (
    <div
      className={clsx(
        'flex flex-col gap-[6px] text-[10px] self-start',
        phone ? 'w-full p-[10px] pt-[28px]' : 'w-[170px]',
        c.text
      )}
    >
      <MediaBox
        media={post.media}
        cover
        className="w-full aspect-[2/3] rounded-[14px]"
      />
      <b className="text-[11px] leading-[1.25] line-clamp-2">{post.title}</b>
      <Folded text={post.text} at={60} className={c.muted} />
      <div className="flex items-center gap-[5px]">
        <Avatar post={post} size={16} />
        <span className={c.muted}>{post.account.name}</span>
      </div>
    </div>
  );
};

export const pinterestFeedPreview: FeedPreview = {
  label: (view, post, t) =>
    view === 'web'
      ? t('preview_pinterest_web', 'Pinterest · web')
      : t('preview_pinterest_app', 'Pinterest app'),
  Web: ({ post }) => <Pin post={post} />,
  Phone: ({ post }) => <Pin post={post} phone />,
  checks: (post, view, t) =>
    compact([
      titleCheck(post, t),
      lengthCheck(post, t),
      hashtagsCheck(post, t),
    ]),
};
