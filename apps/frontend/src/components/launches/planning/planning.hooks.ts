'use client';

import { useCallback } from 'react';
import useSWR from 'swr';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { newDayjs } from '@gitroom/frontend/components/layout/set.timezone';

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
  gaps: { integration: PlanningIntegration; lastPostAt: string; days: number }[];
  crowded: { integration: PlanningIntegration; startsAt: string; count: number }[];
  gapDays: number;
  crowdedHours: number;
}

// weekday 0 = Monday, hour in UTC
export type BestTimes = Record<
  string,
  { weekday: number; hour: number; score: number }[]
>;

export type ApprovalStatus =
  | 'DRAFT'
  | 'IN_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED';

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

// suggested slots learned from past results; none until there is enough data
export const useBestTimes = () => {
  const fetch = useFetch();
  const load = useCallback(async (): Promise<BestTimes> => {
    const res = await fetch('/insights/best-times');
    return res.ok ? res.json() : {};
  }, []);
  return useSWR('calendar-best-times', load, { revalidateOnFocus: false });
};

// the approval status of each content group that has one
export const useApprovalStatuses = () => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    const res = await fetch('/approvals');
    if (!res.ok) {
      return {} as Record<string, ApprovalStatus>;
    }
    const list: { group: string; status: ApprovalStatus }[] = await res.json();
    return Object.fromEntries(list.map((a) => [a.group, a.status]));
  }, []);
  return useSWR('calendar-approval-statuses', load);
};
