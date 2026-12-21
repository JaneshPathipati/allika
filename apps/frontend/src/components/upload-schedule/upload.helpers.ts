import dayjs from 'dayjs';
import { newDayjs } from '@gitroom/frontend/components/layout/set.timezone';
import {
  Draft,
  Limits,
  Media,
  MediaInfo,
} from '@gitroom/frontend/components/upload-schedule/upload.types';

export const isVideo = (media: Media) =>
  media.type === 'video' || /\.(mp4|mov|webm|m4v)$/i.test(media.path);

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The editor and the posts API work in HTML paragraphs
export const toHtml = (text: string) =>
  text
    .split('\n')
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('');

export const hashtagLine = (draft: Draft) =>
  draft.hashtags.map((p) => `#${p}`).join(' ');

// Hashtags go in the first comment when the user asked for it and the
// platform does that
export const hashtagsInComment = (draft: Draft, inComment: boolean) =>
  inComment &&
  !!draft.limits.hashtagsInFirstComment &&
  draft.hashtags.length > 0;

// The text as it will be posted
export const postText = (draft: Draft, inComment = false) => {
  const tags = hashtagLine(draft);
  if (!tags || hashtagsInComment(draft, inComment)) {
    return draft.text;
  }
  return draft.text + `\n\n${tags}`;
};

export const formatSeconds = (seconds?: number) => {
  if (seconds === undefined || !isFinite(seconds)) {
    return '';
  }
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const formatSize = (bytes?: number) => {
  if (!bytes) {
    return '';
  }
  if (bytes > 1024 * 1024) {
    return `${(bytes / 1024 / 1024).toFixed(
      bytes > 100 * 1024 * 1024 ? 0 : 1
    )} MB`;
  }
  return `${Math.round(bytes / 1024)} KB`;
};

const SHAPES: [string, number][] = [
  ['9:16', 9 / 16],
  ['2:3', 2 / 3],
  ['4:5', 4 / 5],
  ['1:1', 1],
  ['4:3', 4 / 3],
  ['16:9', 16 / 9],
];

// The standard shape closest to the media's width / height
export const shapeOf = (info: MediaInfo) => {
  if (!info.width || !info.height) {
    return null;
  }
  const ratio = info.width / info.height;
  const [name, value] = SHAPES.reduce((best, shape) =>
    Math.abs(shape[1] - ratio) < Math.abs(best[1] - ratio) ? shape : best
  );
  return Math.abs(value - ratio) / value < 0.04
    ? name
    : `${info.width}:${info.height}`;
};

export type FormatCheck = {
  kind: 'shape' | 'length';
  ok: boolean;
  // shape: the media's shape; length: the platform's limit in seconds
  shape?: string;
  vertical?: boolean;
  limit?: number;
};

// Does the media fit the platform: its shape and, for a video, its length
export const formatChecks = (
  media: Media,
  info: MediaInfo,
  limits: Limits
): FormatCheck[] => {
  const checks: FormatCheck[] = [];
  const shape = shapeOf(info);
  if (shape && limits.aspectRatios?.length) {
    checks.push({
      kind: 'shape',
      ok: limits.aspectRatios.includes(shape),
      shape,
      vertical: !!info.height && !!info.width && info.height > info.width,
    });
  }
  if (isVideo(media) && info.seconds && limits.maxVideoSeconds) {
    checks.push({
      kind: 'length',
      ok: info.seconds <= limits.maxVideoSeconds,
      limit: limits.maxVideoSeconds,
    });
  }
  return checks;
};

// The next time this platform's audience is usually active, from the
// provider's posting times ("HH:mm" in the user's timezone), at least 15
// minutes from now. Without times: the given fallback.
export const nextPostingTime = (
  times: string[] | undefined,
  fallback: dayjs.Dayjs,
  after = newDayjs().add(15, 'minute')
) => {
  if (!times?.length) {
    return fallback;
  }
  const candidates = [0, 1, 2].flatMap((day) =>
    times.map((time) => {
      const [hour, minute] = time.split(':').map(Number);
      return newDayjs()
        .add(day, 'day')
        .hour(hour)
        .minute(minute || 0)
        .second(0)
        .millisecond(0);
    })
  );
  return (
    candidates
      .filter((p) => p.isAfter(after))
      .sort((a, b) => a.valueOf() - b.valueOf())[0] || fallback
  );
};

// <input type="datetime-local"> works in local wall-clock text
export const toInputValue = (date: dayjs.Dayjs) =>
  date.format('YYYY-MM-DDTHH:mm');
