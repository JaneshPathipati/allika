import { FC } from 'react';
import { useT } from '@gitroom/react/translation/get.transation.service.client';

// What a feed preview needs to draw a post the way a platform shows it.
// Each provider describes its own look and checks (see feed.previews.ts);
// the preview pages stay generic.

export type FeedMedia = {
  path: string;
  thumbnail?: string;
  video: boolean;
  width?: number;
  height?: number;
  seconds?: number;
};

export type FeedPost = {
  text: string;
  title?: string;
  hashtags: string[];
  // hashtags that go into the first comment instead of the caption
  firstComment?: string;
  media: FeedMedia | null;
  account: { name: string; picture?: string };
  dark: boolean;
  limits: {
    maxLength: number;
    titleMaxLength?: number;
    visibleCharacters?: number;
    maxHashtags?: number;
  };
};

export type FeedCheck = { ok: boolean; text: string };

export type FeedView = 'web' | 'phone';

export type Translate = ReturnType<typeof useT>;

export type FeedPreview = {
  // e.g. "Instagram · web", "Instagram Reel"
  label: (view: FeedView, post: FeedPost, t: Translate) => string;
  Web: FC<{ post: FeedPost }>;
  Phone: FC<{ post: FeedPost }>;
  checks: (post: FeedPost, view: FeedView, t: Translate) => FeedCheck[];
};
