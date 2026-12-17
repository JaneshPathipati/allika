'use client';

import { FC, useMemo } from 'react';
import clsx from 'clsx';
import dayjs from 'dayjs';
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

const warningClass =
  'flex-1 min-w-[260px] rounded-[8px] border border-amber-500/40 bg-amber-500/10 text-amber-300 px-[12px] py-[9px]';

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
      {warnings?.gaps?.map((gap) => (
        <div key={`gap-${gap.integration.id}`} className={warningClass}>
          {t(
            'gap_warning',
            'Gap: no {{channel}} post since {{date}} ({{days}} days).',
            {
              channel: gap.integration.name,
              date: newDayjs(gap.lastPostAt).format('D MMM'),
              days: String(gap.days),
            }
          )}{' '}
          <button
            type="button"
            onClick={() => openUploadSchedule()}
            className="underline hover:text-white"
          >
            {t('schedule_one', 'Schedule one')}
          </button>
        </div>
      ))}
      {warnings?.crowded?.map((crowd) => (
        <div key={`crowded-${crowd.integration.id}`} className={warningClass}>
          {t(
            'crowded_warning',
            'Crowded: {{posts}} {{channel}} posts within {{hours}} hours on {{day}}. Spread them out?',
            {
              posts: String(crowd.count),
              channel: crowd.integration.name,
              hours: String(warnings.crowdedHours),
              day: newDayjs(crowd.startsAt).format('ddd'),
            }
          )}
        </div>
      ))}
      {calendar.display === 'week' && (
        <button
          type="button"
          role="switch"
          aria-checked={calendar.showBestTimes && hasBestTimes}
          onClick={() => calendar.setShowBestTimes(!calendar.showBestTimes)}
          disabled={!hasBestTimes}
          title={
            hasBestTimes
              ? undefined
              : t(
                  'best_times_need_data',
                  'Suggested slots show once a platform has 15 published posts with results'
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
                calendar.showBestTimes && hasBestTimes
                  ? 'start-[14px]'
                  : 'start-[2px]'
              )}
            />
          </span>
          {t('show_best_times', 'Show best times')}
        </button>
      )}
    </div>
  );
};

// A suggested slot inside a day/week cell: "Best time · Instagram 19:30,
// reach +38%", from the platform's own results
export const BestTimeSlot: FC<{ date: dayjs.Dayjs }> = ({ date }) => {
  const t = useT();
  const { showBestTimes, integrations } = useCalendar();
  const { data: bestTimes } = useBestTimes();

  const slots = useMemo(() => {
    if (
      !showBestTimes ||
      !bestTimes ||
      date.add(1, 'hour').isBefore(newDayjs())
    ) {
      return [];
    }
    // dayjs: 0 = Sunday, slots: 0 = Monday
    const weekday = (date.day() + 6) % 7;
    return Object.entries(bestTimes).flatMap(([provider, list]) => {
      const integration = integrations.find(
        (i) => i.identifier === provider && !i.disabled
      );
      if (!integration) {
        return [];
      }
      return list
        .filter(
          (slot) =>
            slot.weekday === weekday &&
            Number(slot.time.split(':')[0]) === date.hour()
        )
        .map((slot) => ({ ...slot, name: integration.name }));
    });
  }, [showBestTimes, bestTimes, date, integrations]);

  if (!slots.length) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute bottom-[4px] inset-x-[4px] z-[5] rounded-[8px] border border-dashed border-btnPrimary text-btnPrimary bg-newBgColorInner/80 text-[10px] leading-[1.3] px-[6px] py-[3px]">
      {slots.map((slot) => (
        <div key={slot.name + slot.time} className="line-clamp-2">
          {t('best_time_slot', 'Best time · {{channel}} {{time}}', {
            channel: slot.name,
            time: slot.time,
          })}
          {slot.lift !== null && slot.lift > 0
            ? ` · ${t('reach_lift', 'reach +{{percent}}%', {
                percent: String(Math.round(slot.lift * 100)),
              })}`
            : ''}
        </div>
      ))}
    </div>
  );
};

const statusStyles: Record<string, string> = {
  PUBLISHED: 'bg-green-500/15 text-green-400',
  APPROVED: 'bg-green-500/15 text-green-400',
  QUEUE: 'bg-btnPrimary/20 text-textColor',
  IN_REVIEW: 'bg-amber-500/15 text-amber-300',
  CHANGES_REQUESTED: 'bg-red-500/15 text-red-400',
  ERROR: 'bg-red-500/15 text-red-400',
  DRAFT: 'bg-newTableBorder text-textColor',
};

// A post's status on its calendar card: the approval step of its content
// while it is in approval (Approvals), otherwise its publishing state
export const PostStatusChip: FC<{ state: string; postId: string }> = ({
  state,
  postId,
}) => {
  const t = useT();
  const { data: approvals } = useApprovalStatuses();
  const review = approvals?.[postId];
  // a published or failed post is past its approval
  const status =
    review && state !== 'PUBLISHED' && state !== 'ERROR' ? review : state;
  const labels: Record<string, string> = {
    PUBLISHED: t('published', 'Published'),
    QUEUE: t('scheduled', 'Scheduled'),
    ERROR: t('failed', 'Failed'),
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
