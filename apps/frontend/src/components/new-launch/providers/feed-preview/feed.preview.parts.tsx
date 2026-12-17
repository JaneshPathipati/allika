'use client';

import React, { FC, ReactNode } from 'react';
import clsx from 'clsx';
import {
  FeedMedia,
  FeedPost,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.types';

// The colours of a platform's own feed, light or dark. These imitate the
// platforms, so they are not the app's tokens.
export const feedColors = (dark: boolean) =>
  dark
    ? {
        page: 'bg-[#0f0f0f]',
        card: 'bg-[#181818]',
        text: 'text-[#f1f1f1]',
        muted: 'text-[#9a9a9a]',
        border: 'border-[#2a2a2a]',
      }
    : {
        page: 'bg-[#f3f2ef]',
        card: 'bg-white',
        text: 'text-[#111]',
        muted: 'text-[#6b6b6b]',
        border: 'border-[#e3e3e3]',
      };

export const isVertical = (media: FeedMedia | null) =>
  !!media?.width && !!media?.height && media.height / media.width > 1.1;

// A laptop browser window around a web feed
export const BrowserFrame: FC<{ dark: boolean; children: ReactNode }> = ({
  dark,
  children,
}) => (
  <div className="rounded-[10px] bg-[#2b2b2b] p-[6px] pt-0 shadow-lg">
    <div className="flex gap-[5px] h-[18px] items-center ps-[6px]">
      <span className="w-[6px] h-[6px] rounded-full bg-[#5a5a5a]" />
      <span className="w-[6px] h-[6px] rounded-full bg-[#5a5a5a]" />
      <span className="w-[6px] h-[6px] rounded-full bg-[#5a5a5a]" />
    </div>
    <div
      className={clsx(
        'rounded-[4px] overflow-hidden h-[340px] flex justify-center p-[10px]',
        feedColors(dark).page
      )}
    >
      {children}
    </div>
  </div>
);

// A phone around an app screen
export const PhoneFrame: FC<{ dark: boolean; children: ReactNode }> = ({
  dark,
  children,
}) => (
  <div className="rounded-[26px] bg-[#2b2b2b] p-[6px] w-[200px] shrink-0 shadow-lg">
    <div
      className={clsx(
        'relative rounded-[21px] overflow-hidden h-[400px]',
        feedColors(dark).page
      )}
    >
      <span className="absolute top-[6px] start-1/2 -translate-x-1/2 w-[56px] h-[12px] rounded-full bg-black z-[2]" />
      {children}
    </div>
  </div>
);

// The post's picture or video inside a box of the platform's shape. A video
// of another shape shows with bars, as the platform shows it.
export const MediaBox: FC<{
  media: FeedMedia | null;
  className?: string;
  cover?: boolean;
}> = ({ media, className, cover }) => {
  if (!media) {
    return null;
  }
  const fit = cover ? 'object-cover' : 'object-contain';
  return (
    <div className={clsx('bg-black overflow-hidden', className)}>
      {media.video ? (
        <video
          src={media.path}
          poster={media.thumbnail}
          muted
          playsInline
          preload="metadata"
          className={clsx('w-full h-full', fit)}
        />
      ) : (
        <img src={media.path} alt="" className={clsx('w-full h-full', fit)} />
      )}
    </div>
  );
};

// The caption cut where the platform shows "more"
export const Folded: FC<{
  text: string;
  at?: number;
  more?: string;
  className?: string;
  lead?: ReactNode;
}> = ({ text, at, more = 'more', className, lead }) => {
  const cut = !!at && text.length > at;
  return (
    <p className={clsx('whitespace-pre-wrap break-words', className)}>
      {lead}
      {cut ? text.slice(0, at).trimEnd() + '… ' : text}
      {cut && <span className="opacity-60">{more}</span>}
    </p>
  );
};

export const Avatar: FC<{ post: FeedPost; size: number; square?: boolean }> = ({
  post,
  size,
  square,
}) => (
  <img
    src={post.account.picture || '/no-picture.jpg'}
    alt=""
    width={size}
    height={size}
    onError={(e) => {
      (e.target as HTMLImageElement).src = '/no-picture.jpg';
    }}
    className={clsx(
      'object-cover shrink-0',
      square ? 'rounded-[4px]' : 'rounded-full'
    )}
    style={{ width: size, height: size }}
  />
);

// A full-screen vertical video with the app's overlay: side buttons and the
// account and caption at the bottom (Reels, Shorts)
export const ReelOverlay: FC<{
  post: FeedPost;
  children: ReactNode;
}> = ({ post, children }) => (
  <div className="absolute inset-0 bg-black">
    <MediaBox
      media={post.media}
      cover={isVertical(post.media)}
      className="absolute inset-0"
    />
    <div className="absolute end-[8px] bottom-[90px] flex flex-col gap-[12px]">
      {[0, 1, 2].map((p) => (
        <span key={p} className="w-[22px] h-[22px] rounded-full bg-white/30" />
      ))}
    </div>
    <div className="absolute inset-x-0 bottom-0 p-[10px] pt-[30px] bg-gradient-to-t from-black/70 to-transparent text-white text-[10px] leading-[1.35]">
      {children}
    </div>
  </div>
);

// A post in a feed: header, text, media (web feeds and app feeds)
export const CardPost: FC<{
  post: FeedPost;
  header: ReactNode;
  foldAt?: number;
  more?: string;
  mediaClassName: string;
  textFirst?: boolean;
  footer?: ReactNode;
  className?: string;
}> = ({
  post,
  header,
  foldAt,
  more,
  mediaClassName,
  textFirst = true,
  footer,
  className,
}) => {
  const c = feedColors(post.dark);
  const text = (
    <Folded
      text={post.text}
      at={foldAt}
      more={more}
      className={clsx('text-[10px] leading-[1.4] px-[10px] py-[6px]', c.text)}
    />
  );
  return (
    <div
      className={clsx(
        'w-full max-w-[190px] self-start rounded-[6px] border overflow-hidden',
        c.card,
        c.border,
        className
      )}
    >
      <div className="flex items-center gap-[6px] px-[10px] pt-[8px]">
        {header}
      </div>
      {textFirst && text}
      <MediaBox media={post.media} className={mediaClassName} />
      {!textFirst && text}
      {footer}
    </div>
  );
};

export const AccountName: FC<{ post: FeedPost; sub?: string }> = ({
  post,
  sub,
}) => {
  const c = feedColors(post.dark);
  return (
    <div className="flex flex-col min-w-0 text-[10px] leading-[1.2]">
      <b className={clsx('truncate', c.text)}>{post.account.name}</b>
      {sub && <span className={clsx('truncate', c.muted)}>{sub}</span>}
    </div>
  );
};
