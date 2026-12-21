'use client';

import { useCallback, useEffect, useState } from 'react';
import useSWR from 'swr';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import {
  Limits,
  Media,
  MediaInfo,
  Rule,
} from '@gitroom/frontend/components/upload-schedule/upload.types';
import { isVideo } from '@gitroom/frontend/components/upload-schedule/upload.helpers';

// Every connected channel's limits, to check the content before writing
export const useCaptionLimits = () => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    const res = await fetch('/captions/limits');
    if (!res.ok) {
      return {} as Record<string, Limits>;
    }
    const list: { integrationId: string; limits: Limits }[] = await res.json();
    return Object.fromEntries(list.map((p) => [p.integrationId, p.limits]));
  }, []);
  return useSWR('caption-limits', load, { revalidateOnFocus: false });
};

// The writing rules the AI follows
export const useAiRules = () => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    const res = await fetch('/captions/rules');
    return res.ok ? ((await res.json()) as Rule[]) : [];
  }, []);
  return useSWR('ai-rules', load);
};

// The options of a setting the user has to pick, like Pinterest boards
export const useProviderChoices = (
  integrationId: string,
  name: string | undefined
) => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    const res = await fetch('/integrations/function', {
      method: 'POST',
      body: JSON.stringify({ name, id: integrationId }),
    });
    if (!res.ok) {
      return [] as { id: string; name: string }[];
    }
    const data = await res.json();
    return (Array.isArray(data) ? data : []) as { id: string; name: string }[];
  }, [integrationId, name]);
  return useSWR(
    name ? `provider-choices-${integrationId}-${name}` : null,
    load,
    {
      revalidateOnFocus: false,
    }
  );
};

// Width, height and length of the picked media, read in the browser
export const useMediaInfo = (media: Media | null) => {
  const [info, setInfo] = useState<MediaInfo>({});

  useEffect(() => {
    setInfo({});
    if (!media) {
      return;
    }
    if (isVideo(media)) {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () =>
        setInfo({
          width: video.videoWidth,
          height: video.videoHeight,
          seconds: video.duration,
        });
      video.src = media.path;
      return () => {
        video.onloadedmetadata = null;
        video.src = '';
      };
    }
    const image = new Image();
    image.onload = () =>
      setInfo({ width: image.naturalWidth, height: image.naturalHeight });
    image.src = media.path;
    return () => {
      image.onload = null;
    };
  }, [media?.path]);

  return info;
};
