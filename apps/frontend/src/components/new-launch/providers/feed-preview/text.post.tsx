'use client';

import React, { FC } from 'react';
import clsx from 'clsx';
import {
  Avatar,
  MediaBox,
  feedColors,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.parts';
import { FeedPost } from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.types';

// A text-first post: avatar beside the text, media in a rounded box under
// it (X and Threads build their look from this)
export const TextFirstPost: FC<{
  post: FeedPost;
  sub: string;
  phone?: boolean;
}> = ({ post, sub, phone }) => {
  const c = feedColors(post.dark);
  return (
    <div
      className={clsx(
        'flex gap-[8px] w-full p-[10px] self-start text-[10px] leading-[1.4]',
        phone ? 'pt-[28px]' : 'max-w-[280px] rounded-[6px] border',
        c.card,
        c.border,
        c.text
      )}
    >
      <Avatar post={post} size={22} />
      <div className="flex flex-col gap-[4px] min-w-0 flex-1">
        <div className="truncate">
          <b>{post.account.name}</b> <span className={c.muted}>{sub}</span>
        </div>
        <p className="whitespace-pre-wrap break-words">{post.text}</p>
        <MediaBox
          media={post.media}
          className="w-full max-h-[200px] aspect-video rounded-[10px] border border-black/10"
        />
      </div>
    </div>
  );
};
