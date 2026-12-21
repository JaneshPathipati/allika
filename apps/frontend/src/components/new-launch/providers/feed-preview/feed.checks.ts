import {
  FeedCheck,
  FeedPost,
  Translate,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.types';
import { isVertical } from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.parts';

// Checks that providers combine into their own list (feed.previews.ts)

export const lengthCheck = (post: FeedPost, t: Translate): FeedCheck => {
  const length = post.text.length;
  const max = post.limits.maxLength;
  return {
    ok: length <= max,
    text:
      length > max
        ? t('check_over_limit', '{{chars}} / {{max}} characters: too long', {
            chars: length.toLocaleString(),
            max: max.toLocaleString(),
          })
        : t('check_within_limit', '{{chars}} / {{max}} characters', {
            chars: length.toLocaleString(),
            max: max.toLocaleString(),
          }),
  };
};

// Short platforms: say when a link would not fit any more
export const roomForLinkCheck = (post: FeedPost, t: Translate): FeedCheck => {
  const length = post.text.length;
  const max = post.limits.maxLength;
  if (length > max) {
    return lengthCheck(post, t);
  }
  return length > max - 24
    ? {
        ok: false,
        text: t(
          'check_no_room_link',
          '{{count}} / {{max}} characters: no room for a link',
          {
            count: length,
            max,
          }
        ),
      }
    : lengthCheck(post, t);
};

// The first line, which is all most people read before "more"
export const hookCheck = (
  post: FeedPost,
  at: number,
  t: Translate
): FeedCheck => {
  if (post.text.length <= at) {
    return {
      ok: true,
      text: t('check_shows_in_full', 'The whole text shows without "more"'),
    };
  }
  const firstLine = post.text.split('\n')[0];
  return firstLine.length <= at
    ? {
        ok: true,
        text: t(
          'check_hook_fits',
          'Hook fits before "more" (first {{count}} characters)',
          {
            count: at,
          }
        ),
      }
    : {
        ok: false,
        text: t(
          'check_hook_cut',
          'The first line is cut by "more" after {{count}} characters',
          {
            count: at,
          }
        ),
      };
};

export const titleCheck = (
  post: FeedPost,
  t: Translate,
  lineChars?: number
): FeedCheck => {
  const length = (post.title || '').length;
  const max = post.limits.titleMaxLength || 100;
  if (!length) {
    return { ok: false, text: t('check_title_missing', 'Add a title') };
  }
  if (length > max) {
    return {
      ok: false,
      text: t(
        'check_title_long',
        'Title is {{count}} characters, the limit is {{max}}',
        {
          count: length,
          max,
        }
      ),
    };
  }
  if (lineChars && length > lineChars * 2) {
    return {
      ok: false,
      text: t(
        'check_title_lines',
        'Title is cut after 2 lines on phones ({{count}} characters)',
        {
          count: length,
        }
      ),
    };
  }
  return {
    ok: true,
    text: lineChars
      ? t('check_title_two_lines', 'Title fits in 2 lines')
      : t('check_title_full', 'Title shows in full ({{count}} characters)', {
          count: length,
        }),
  };
};

export const hashtagsCheck = (
  post: FeedPost,
  t: Translate
): FeedCheck | null => {
  const max = post.limits.maxHashtags;
  const count = post.hashtags.length;
  if (max === 0) {
    return count
      ? {
          ok: false,
          text: t(
            'check_no_hashtags',
            'Hashtags are not used here: remove them'
          ),
        }
      : null;
  }
  if (!count) {
    return null;
  }
  return {
    ok: !max || count <= max,
    text: post.firstComment
      ? t(
          'check_hashtags_comment',
          '{{count}} / {{max}} hashtags, in first comment',
          {
            count,
            max: max ?? count,
          }
        )
      : t('check_hashtags', '{{count}} / {{max}} hashtags', {
          count,
          max: max ?? count,
        }),
  };
};

// Web feeds that show video wide or square: a vertical video gets bars
export const sideBarsCheck = (post: FeedPost, t: Translate): FeedCheck | null =>
  post.media?.video && isVertical(post.media)
    ? {
        ok: false,
        text: t(
          'check_side_bars',
          'Vertical video shows with black side bars. Use a 1:1 copy?'
        ),
      }
    : null;

// Full-screen phone players: the caption covers the bottom of the video
export const captionCoversCheck = (
  post: FeedPost,
  t: Translate
): FeedCheck | null =>
  post.media?.video && isVertical(post.media)
    ? {
        ok: false,
        text: t(
          'check_caption_covers',
          'Bottom 20% is covered by the caption. Keep text in the video above it.'
        ),
      }
    : null;

export const compact = (checks: (FeedCheck | null)[]) =>
  checks.filter((p): p is FeedCheck => !!p);
