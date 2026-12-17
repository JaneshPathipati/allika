'use client';

import { FC, useEffect, useMemo, useRef } from 'react';
import clsx from 'clsx';
import dayjs from 'dayjs';
import { useRouter, useSearchParams } from 'next/navigation';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useCalendar } from '@gitroom/frontend/components/launches/calendar.context';
import { useOpenUploadSchedule } from '@gitroom/frontend/components/upload-schedule/upload.schedule';
import {
  calendarRange,
  useApprovalStatuses,
  useBestTimes,
  useWarnings,
} from '@gitroom/frontend/components/launches/planning/planning.hooks';
import { newDayjs } from '@gitroom/frontend/components/layout/set.timezone';

// Quiet channels, crowded channels and the best-times switch, above the calendar
export const PlanningBar: FC = () => {
  const t = useT();
  const calendar = useCalendar();
  const openUploadSchedule = useOpenUploadSchedule();
  const range = useMemo(
    () => calendarRange(calendar.startDate, calendar.endDate),
    [calendar.startDate, calendar.endDate]
  );
  const { data: warnings } = useWarnings(range);
  const { data: bestTimes } = useBestTimes();
  const hasBestTimes = !!bestTimes && Object.keys(bestTimes).length > 0;

  if (calendar.display === 'list') {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-[8px] text-[12px] items-center">
      {warnings?.gaps.map((gap) => (
        <div
          key={`gap-${gap.integration.id}`}
          className="flex-1 min-w-[260px] rounded-[8px] border border-[#5a3a1a] bg-[#2a1f14] text-[#f2c08a] px-[12px] py-[9px]"
        >
          {t('gap_warning', 'Gap: no {{channel}} post since {{date}} ({{days}} days).', {
            channel: gap.integration.name,
            date: newDayjs(gap.lastPostAt).format('D MMM'),
            days: gap.days,
          })}{' '}
          <button
            onClick={() => openUploadSchedule()}
            className="underline hover:text-white"
          >
            {t('schedule_one', 'Schedule one')}
          </button>
        </div>
      ))}
      {warnings?.crowded.map((crowd) => (
        <div
          key={`crowded-${crowd.integration.id}`}
          className="flex-1 min-w-[260px] rounded-[8px] border border-[#5a3a1a] bg-[#2a1f14] text-[#f2c08a] px-[12px] py-[9px]"
        >
          {t(
            'crowded_warning',
            'Crowded: {{count}} {{channel}} posts within {{hours}} hours on {{day}}. Spread them out?',
            {
              count: crowd.count,
              channel: crowd.integration.name,
              hours: warnings.crowdedHours,
              day: newDayjs(crowd.startsAt).format('ddd'),
            }
          )}
        </div>
      ))}
      {calendar.display === 'week' && (
        <button
          onClick={() => calendar.setShowBestTimes(!calendar.showBestTimes)}
          disabled={!hasBestTimes}
          title={
            hasBestTimes
              ? undefined
              : t(
                  'best_times_need_data',
                  'Suggested slots show once your published posts have results'
                )
          }
          className={clsx(
            'ms-auto flex items-center gap-[8px] rounded-[8px] border border-newTableBorder px-[12px] h-[34px]',
            !hasBestTimes && 'opacity-50 cursor-not-allowed'
          )}
        >
          <span
            className={clsx(
              'w-[26px] h-[14px] rounded-[7px] relative transition-colors',
              calendar.showBestTimes && hasBestTimes
                ? 'bg-btnPrimary'
                : 'bg-newTableBorder'
            )}
          >
            <span
              className={clsx(
                'absolute top-[2px] w-[10px] h-[10px] rounded-full bg-white transition-all',
                calendar.showBestTimes && hasBestTimes ? 'start-[14px]' : 'start-[2px]'
              )}
            />
          </span>
          {t('show_best_times', 'Show best times')}
        </button>
      )}
    </div>
  );
};

// A suggested slot inside a week-view cell, from the channels' past results
export const BestTimeSlot: FC<{ date: dayjs.Dayjs }> = ({ date }) => {
  const t = useT();
  const { showBestTimes, integrations } = useCalendar();
  const { data: bestTimes } = useBestTimes();

  const names = useMemo(() => {
    if (!showBestTimes || !bestTimes || date.isBefore(newDayjs())) {
      return [];
    }
    const utc = date.utc();
    // dayjs: 0 = Sunday, the API: 0 = Monday
    const weekday = (utc.day() + 6) % 7;
    return Object.entries(bestTimes)
      .filter(([, slots]) =>
        // only each channel's 3 strongest slots, or the week fills up
        [...slots]
          .sort((a, b) => b.score - a.score)
          .slice(0, 3)
          .some((s) => s.weekday === weekday && s.hour === utc.hour())
      )
      .map(([provider]) => {
        const integration = integrations.find(
          (i) => i.identifier === provider && !i.disabled
        );
        return integration?.name;
      })
      .filter(Boolean) as string[];
  }, [showBestTimes, bestTimes, date, integrations]);

  if (!names.length) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute bottom-[4px] inset-x-[4px] z-[5] rounded-[8px] border border-dashed border-[#fc69ff] text-[#fc69ff] text-[10px] leading-[1.3] px-[6px] py-[3px] truncate">
      {t('best_time_for', 'Best time · {{channels}}', {
        channels: names.join(', '),
      })}
    </div>
  );
};

// The sidebar's "Upload & Schedule" opens the calendar with ?upload=1; open
// it once the channels are loaded and drop the parameter
export const OpenUploadFromQuery: FC = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { integrations } = useCalendar();
  const openUploadSchedule = useOpenUploadSchedule();
  const opened = useRef(false);

  useEffect(() => {
    if (searchParams.get('upload') !== '1') {
      // ready for the next click on the sidebar
      opened.current = false;
      return;
    }
    if (opened.current || !integrations.length) {
      return;
    }
    opened.current = true;
    router.replace('/launches');
    openUploadSchedule();
  }, [searchParams, integrations, openUploadSchedule]);

  return null;
};

const statusStyles: Record<string, string> = {
  PUBLISHED: 'bg-[#16372d] text-[#5fe0b4]',
  APPROVED: 'bg-[#16372d] text-[#5fe0b4]',
  QUEUE: 'bg-[#2b2160] text-[#b9a3ff]',
  IN_REVIEW: 'bg-[#3a2e10] text-[#f2c45a]',
  CHANGES_REQUESTED: 'bg-[#3d1a1a] text-[#ff9b9b]',
  ERROR: 'bg-[#3d1a1a] text-[#ff9b9b]',
  DRAFT: 'bg-newTableBorder text-textColor',
};

// A post's status on its calendar card: the approval step while the content
// is in approval, otherwise its publishing state
export const PostStatusChip: FC<{ group: string; state: string }> = ({
  group,
  state,
}) => {
  const t = useT();
  const { data: approvals } = useApprovalStatuses();
  const approval = approvals?.[group];
  // a published or failed post is past its approval
  const status =
    approval && state !== 'PUBLISHED' && state !== 'ERROR' ? approval : state;

  const labels: Record<string, string> = {
    PUBLISHED: t('published', 'Published'),
    QUEUE: t('scheduled', 'Scheduled'),
    ERROR: t('error', 'Error'),
    DRAFT: t('draft', 'Draft'),
    IN_REVIEW: t('in_review', 'In review'),
    CHANGES_REQUESTED: t('changes_requested', 'Changes requested'),
    APPROVED: t('approved', 'Approved'),
  };

  return (
    <span
      className={clsx(
        'self-start text-[10px] font-[600] rounded-[4px] px-[6px] py-[1px] whitespace-nowrap',
        statusStyles[status] || statusStyles.DRAFT
      )}
    >
      {labels[status] || status}
    </span>
  );
};
