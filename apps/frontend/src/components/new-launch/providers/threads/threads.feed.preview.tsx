'use client';

import React from 'react';
import { TextFirstPost } from '@gitroom/frontend/components/new-launch/providers/feed-preview/text.post';
import {
  compact,
  hashtagsCheck,
  lengthCheck,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.checks';
import { FeedPreview } from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.types';

// Threads shows the whole post, with one topic tag at most
export const threadsFeedPreview: FeedPreview = {
  label: (view, post, t) =>
    view === 'web'
      ? t('preview_threads_web', 'Threads · web')
      : t('preview_threads_app', 'Threads app'),
  Web: ({ post }) => <TextFirstPost post={post} sub="1m" />,
  Phone: ({ post }) => <TextFirstPost post={post} sub="1m" phone />,
  checks: (post, view, t) =>
    compact([lengthCheck(post, t), hashtagsCheck(post, t)]),
};
