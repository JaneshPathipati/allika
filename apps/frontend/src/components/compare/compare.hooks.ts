'use client';

import { useCallback } from 'react';
import useSWR from 'swr';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';

export type CompareWindow = '1h' | '24h' | '7d';

export type CompareItem = {
  id: string;
  title: string;
  picture: string | null;
  date: string;
  platforms: number;
  providers: string[];
};

export type CompareMetrics = {
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  follows: number | null;
};

export type CompareRow = {
  postId: string;
  integrationId: string;
  channel: string;
  picture: string | null;
  provider: string;
  platform: string;
  url: string | null;
  publishedAt: string;
  // window: numbers at this age; latest: the age was missed, latest numbers;
  // not_yet: younger than the window; waiting: not read yet;
  // unavailable: the platform does not report post numbers
  status: 'window' | 'latest' | 'not_yet' | 'waiting' | 'unavailable';
  capturedAt: string | null;
  metrics: CompareMetrics;
  engagementRate: number | null;
  vsAverage: number | null;
};

export type CompareDetail = {
  id: string;
  title: string;
  date: string;
  window: CompareWindow;
  totals: {
    views: number | null;
    viewsVsAverage: number | null;
    mostViews: { platform: string; share: number | null } | null;
    bestEngagement: { platform: string; rate: number | null } | null;
    newFollowers: { total: number; platforms: number } | null;
  };
  rows: CompareRow[];
};

// Content posted to 2+ platforms
export const useCompareList = (days: number) => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    const res = await fetch(`/compare?days=${days}`);
    return res.ok ? ((await res.json()) as CompareItem[]) : [];
  }, [days]);
  return useSWR(`compare-list-${days}`, load, { revalidateOnFocus: false });
};

// One piece of content, per platform, at one age
export const useCompareDetail = (id: string | null, window: CompareWindow) => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    const res = await fetch(`/compare/${id}?window=${window}`);
    return res.ok ? ((await res.json()) as CompareDetail) : null;
  }, [id, window]);
  return useSWR(id ? `compare-${id}-${window}` : null, load, {
    revalidateOnFocus: false,
  });
};

// "What this tells you", written by Claude from the numbers
export const useCompareSummary = (
  id: string | null,
  window: CompareWindow,
  ready: boolean
) => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    const res = await fetch(`/compare/${id}/summary?window=${window}`);
    return res.ok
      ? ((await res.json()) as { sentences: string[] }).sentences
      : [];
  }, [id, window]);
  return useSWR(id && ready ? `compare-summary-${id}-${window}` : null, load, {
    revalidateOnFocus: false,
  });
};
