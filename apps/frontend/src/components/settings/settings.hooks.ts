'use client';

import { useCallback } from 'react';
import useSWR from 'swr';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';

export type BrandProfile = {
  products?: string;
  audience?: string;
  languages?: string[];
  bannedWords?: string[];
  links?: string[];
  handles?: string[];
};

// Settings → Brand profile
export const useBrandProfile = () => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    const res = await fetch('/captions/brand-profile');
    return res.ok
      ? ((await res.json()) as {
          profile: BrandProfile;
          updatedAt: string | null;
        })
      : { profile: {}, updatedAt: null };
  }, []);
  return useSWR('brand-profile', load, { revalidateOnFocus: false });
};
