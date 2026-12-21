'use client';

import { useCallback } from 'react';
import useSWR from 'swr';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';

export type InsightPlatform = {
  provider: string;
  name: string;
  posts: number;
  ready: boolean;
  needed: number;
};

export type InsightFinding = {
  key: string;
  provider: string;
  kind: 'question' | 'hashtags' | 'length';
  params: Record<string, any>;
  posts: number;
  ready: boolean;
  usedByAi: boolean;
};

export type InsightsOverview = {
  threshold: number;
  niches: string[];
  niche: string | null;
  totalPosts: number;
  platforms: InsightPlatform[];
  findings: InsightFinding[];
};

export type HeatmapCell = {
  weekday: number;
  part: string;
  posts: number;
  averageViews: number | null;
  score: number | null;
};

export type Slot = {
  weekday: number;
  part: string;
  posts: number;
  averageViews: number | null;
  time: string;
};

export type PlatformHeatmap = {
  provider: string;
  name: string;
  posts: number;
  ready: boolean;
  cells: HeatmapCell[];
  strongest: Slot[];
};

export type MemoryCaption = {
  id: string;
  provider: string;
  platform: string;
  text: string;
  views: number | null;
  engagementRate: number | null;
  enabled: boolean;
};

const query = (niche: string) =>
  niche ? `niche=${encodeURIComponent(niche)}` : '';

export const useInsights = (niche: string) => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    const res = await fetch(`/insights?${query(niche)}`);
    return res.ok ? ((await res.json()) as InsightsOverview) : null;
  }, [niche]);
  return useSWR(`insights-${niche}`, load, { revalidateOnFocus: false });
};

export const useHeatmap = (niche: string, tz: string) => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    const res = await fetch(
      `/insights/heatmap?tz=${encodeURIComponent(tz)}&${query(niche)}`
    );
    return res.ok ? ((await res.json()) as PlatformHeatmap[]) : [];
  }, [niche, tz]);
  return useSWR(`insights-heatmap-${niche}-${tz}`, load, {
    revalidateOnFocus: false,
  });
};

export const useCaptionMemory = () => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    const res = await fetch('/insights/memory');
    return res.ok ? ((await res.json()) as MemoryCaption[]) : [];
  }, []);
  return useSWR('insights-memory', load, { revalidateOnFocus: false });
};
