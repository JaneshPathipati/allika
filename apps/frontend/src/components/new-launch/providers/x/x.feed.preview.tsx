'use client';

import React from 'react';
import { TextFirstPost } from '@gitroom/frontend/components/new-launch/providers/feed-preview/text.post';
import {
  compact,
  hashtagsCheck,
  roomForLinkCheck,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.checks';
import { FeedPreview } from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.types';

// X shows the whole post: what matters is the character count
export const xFeedPreview: FeedPreview = {
  label: (view, post, t) =>
    view === 'web'
      ? t('preview_x_web', 'X · timeline')
      : t('preview_x_app', 'X app'),
  Web: ({ post }) => <TextFirstPost post={post} sub="· now" />,
  Phone: ({ post }) => <TextFirstPost post={post} sub="· now" phone />,
  checks: (post, view, t) =>
    compact([roomForLinkCheck(post, t), hashtagsCheck(post, t)]),
};
