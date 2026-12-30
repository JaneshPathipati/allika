import { FC } from 'react';
import { clsx } from 'clsx';
import { hasExtension } from '@gitroom/helpers/utils/has.extension';
export const VideoOrImage: FC<{
  src: string;
  autoplay: boolean;
  isContain?: boolean;
  imageClassName?: string;
  videoClassName?: string;
  controls?: boolean; // play controls with sound, for a full-size preview
}> = (props) => {
  const { src, autoplay, isContain, imageClassName, videoClassName, controls } =
    props;
  if (hasExtension(src, 'mp4')) {
    return (
      <video
        src={src}
        autoPlay={autoplay}
        className={clsx('w-full h-full', videoClassName)}
        // browsers only autoplay muted videos: with controls the sound is
        // one click away, or on from the start when the video doesn't autoplay
        muted={!controls || autoplay}
        controls={controls}
        playsInline={true}
        loop={true}
      />
    );
  }
  return (
    <img
      className={clsx(
        isContain ? 'object-contain' : 'object-cover',
        'w-full h-full',
        imageClassName
      )}
      src={src}
    />
  );
};
