'use client';

import React from 'react';
import {
  AccountName,
  Avatar,
  CardPost,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.parts';
import {
  compact,
  hashtagsCheck,
  hookCheck,
  lengthCheck,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.checks';
import { FeedPreview } from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.types';

const fold = (limits: { visibleCharacters?: number }) =>
  limits.visibleCharacters || 80;

// Google Business Profile: an update on the business profile in Search and Maps
export const gmbFeedPreview: FeedPreview = {
  label: (view, post, t) =>
    view === 'web'
      ? t('preview_gmb_web', 'Google · business profile')
      : t('preview_gmb_app', 'Google Maps app'),
  Web: ({ post }) => (
    <CardPost
      post={post}
      header={
        <>
          <Avatar post={post} size={20} />
          <AccountName post={post} sub="Update" />
        </>
      }
      foldAt={fold(post.limits)}
      more="More"
      textFirst={false}
      mediaClassName="w-full aspect-[4/3] mt-[6px]"
    />
  ),
  Phone: ({ post }) => (
    <div className="pt-[24px]">
      <CardPost
        post={post}
        header={
          <>
            <Avatar post={post} size={18} />
            <AccountName post={post} sub="Update" />
          </>
        }
        foldAt={fold(post.limits)}
        more="More"
        textFirst={false}
        mediaClassName="w-full aspect-[4/3] mt-[6px]"
        className="max-w-none rounded-none border-x-0"
      />
    </div>
  ),
  checks: (post, view, t) =>
    compact([
      hookCheck(post, fold(post.limits), t),
      lengthCheck(post, t),
      hashtagsCheck(post, t),
    ]),
};
