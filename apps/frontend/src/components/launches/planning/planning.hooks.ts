'use client';

import { useCallback } from 'react';
import useSWR from 'swr';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import {
  getTimezone,
  newDayjs,
} from '@gitroom/frontend/components/layout/set.timezone';

export interface PlanningIntegration {
  id: string;
  name: string;
  picture: string | null;
  providerIdentifier: string;
}

export interface PostingGoal {
  id: string;
  perWeek: number;
  done: number;
  integration: PlanningIntegration;
}

export interface PlanningWarnings {
  gaps: {
    integration: PlanningIntegration;
    lastPostAt: string;
    days: number;
  }[];
  crowded: {
    integration: PlanningIntegration;
    startsAt: string;
    count: number;
  }[];
  gapDays: number;
  crowdedHours: number;
}

// a platform's strongest slots, in the calendar's timezone (weekday 0 = Monday)
export type BestSlot = {
  weekday: number;
  part: string;
  time: string; // HH:mm
  posts: number;
  averageViews: number | null;
  lift: number | null;
};
export type BestTimes = Record<string, BestSlot[]>;

// this week in the user's timezone, sent as UTC
export const thisWeek = () => {
  const start = newDayjs().startOf('isoWeek');
  return {
    startDate: start.toISOString(),
    endDate: start.add(1, 'week').toISOString(),
  };
};

// the days the calendar shows, sent as UTC
export const calendarRange = (startDate: string, endDate: string) => ({
  startDate: newDayjs(startDate).startOf('day').toISOString(),
  endDate: newDayjs(endDate).endOf('day').toISOString(),
});

const query = (range: { startDate: string; endDate: string }) =>
  new URLSearchParams(range).toString();

export const useGoals = (range: { startDate: string; endDate: string }) => {
  const fetch = useFetch();
  const load = useCallback(async (path: string) => {
    return (await fetch(path)).json() as Promise<PostingGoal[]>;
  }, []);
  return useSWR(`/planning/goals?${query(range)}`, load);
};

export const useWarnings = (range: { startDate: string; endDate: string }) => {
  const fetch = useFetch();
  const load = useCallback(async (path: string) => {
    return (await fetch(path)).json() as Promise<PlanningWarnings>;
  }, []);
  return useSWR(`/planning/warnings?${query(range)}`, load);
};

// suggested slots learned from past results; none until a platform has
// enough published posts with numbers
export const useBestTimes = () => {
  const fetch = useFetch();
  const tz = getTimezone();
  const load = useCallback(async (): Promise<BestTimes> => {
    const res = await fetch(
      `/planning/best-slots?tz=${encodeURIComponent(tz)}`
    );
    return res.ok ? res.json() : {};
  }, [tz]);
  return useSWR(`calendar-best-times-${tz}`, load, {
    revalidateOnFocus: false,
  });
};

// the approval step of every post whose content is in approval, by post id
export const useApprovalStatuses = () => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    const res = await fetch('/approvals');
    if (!res.ok) {
      return {} as Record<string, string>;
    }
    const list: { status: string; posts: { id: string }[] }[] =
      await res.json();
    return Object.fromEntries(
      list.flatMap((p) => p.posts.map((post) => [post.id, p.status]))
    ) as Record<string, string>;
  }, []);
  return useSWR('calendar-approval-statuses', load);
};
