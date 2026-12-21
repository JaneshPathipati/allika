'use client';

import React from 'react';
import clsx from 'clsx';
import {
  AccountName,
  Avatar,
  CardPost,
  Folded,
  ReelOverlay,
  feedColors,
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

// Instagram: a post on the web feed, a Reel (or a feed post) in the app
export const instagramFeedPreview: FeedPreview = {
  label: (view, post, t) =>
    view === 'web'
      ? t('preview_instagram_web', 'Instagram · web')
      : post.media?.video
      ? t('preview_instagram_reel', 'Instagram Reel')
      : t('preview_instagram_post', 'Instagram post'),
  Web: ({ post }) => (
    <CardPost
      post={{ ...post, text: '' }}
      header={
        <>
          <Avatar post={post} size={20} />
          <AccountName post={post} />
        </>
      }
      mediaClassName="w-full aspect-[4/5] mt-[6px]"
      textFirst={false}
      footer={
        <Folded
          text={post.text}
          at={fold(post.limits)}
          lead={<b>{post.account.name} </b>}
          className={clsx(
            'text-[10px] leading-[1.4] p-[10px]',
            feedColors(post.dark).text
          )}
        />
      }
    />
  ),
  Phone: ({ post }) =>
    post.media?.video ? (
      <ReelOverlay post={post}>
        <b className="block mb-[2px]">{post.account.name} · Follow</b>
        <Folded text={post.text} at={60} />
        <span className="block mt-[3px] opacity-80">♫ Original audio</span>
      </ReelOverlay>
    ) : (
      <div className="pt-[24px]">
        <CardPost
          post={{ ...post, text: '' }}
          header={
            <>
              <Avatar post={post} size={18} />
              <AccountName post={post} />
            </>
          }
          mediaClassName="w-full aspect-[4/5] mt-[6px]"
          textFirst={false}
          className="max-w-none rounded-none border-x-0"
          footer={
            <Folded
              text={post.text}
              at={fold(post.limits)}
              lead={<b>{post.account.name} </b>}
              className={clsx(
                'text-[10px] leading-[1.4] p-[8px]',
                feedColors(post.dark).text
              )}
            />
          }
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
