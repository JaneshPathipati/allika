'use client';

import { FC, useCallback, useMemo, useState } from 'react';
import useSWR from 'swr';
import clsx from 'clsx';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useModals } from '@gitroom/frontend/components/layout/new-modal';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { Button } from '@gitroom/react/form/button';
import { useCalendar } from '@gitroom/frontend/components/launches/calendar.context';
import {
  PostingGoal,
  thisWeek,
  useGoals,
} from '@gitroom/frontend/components/launches/planning/planning.hooks';

// opened in a modal, outside the calendar, so it gets the channels
const GoalModal: FC<{
  goals: PostingGoal[];
  channels: { id: string; name: string }[];
  onSaved: () => void;
}> = ({ goals, channels, onSaved }) => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const modal = useModals();
  const [integrationId, setIntegrationId] = useState(channels[0]?.id || '');
  const [perWeek, setPerWeek] = useState(
    goals.find((g) => g.integration.id === channels[0]?.id)?.perWeek || 3
  );

  const pick = useCallback(
    (id: string) => {
      setIntegrationId(id);
      setPerWeek(goals.find((g) => g.integration.id === id)?.perWeek || 3);
    },
    [goals]
  );

  const save = useCallback(async () => {
    const res = await fetch('/planning/goals', {
      method: 'POST',
      body: JSON.stringify({ integrationId, perWeek }),
    });
    if (!res.ok) {
      toaster.show(t('goal_not_saved', 'Could not save the goal'), 'warning');
      return;
    }
    onSaved();
    modal.closeAll();
  }, [integrationId, perWeek, onSaved]);

  return (
    <div className="flex flex-col gap-[16px] text-textColor">
      <div className="flex flex-col gap-[6px]">
        <label htmlFor="goal-channel" className="text-[14px]">
          {t('channel', 'Channel')}
        </label>
        <select
          id="goal-channel"
          value={integrationId}
          onChange={(e) => pick(e.target.value)}
          className="bg-newBgColorInner h-[42px] border-newTableBorder border rounded-[8px] text-textColor px-[12px] text-[14px] outline-none"
        >
          {channels.map((channel) => (
            <option key={channel.id} value={channel.id}>
              {channel.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-[6px]">
        <label htmlFor="goal-per-week" className="text-[14px]">
          {t('posts_per_week', 'Posts per week')}
        </label>
        <input
          id="goal-per-week"
          type="number"
          min={1}
          max={50}
          value={perWeek}
          onChange={(e) =>
            setPerWeek(Math.max(1, Math.min(50, +e.target.value || 1)))
          }
          className="bg-newBgColorInner h-[42px] border-newTableBorder border rounded-[8px] text-textColor px-[12px] text-[14px] outline-none"
        />
      </div>
      <Button onClick={save} disabled={!integrationId}>
        {t('save', 'Save')}
      </Button>
    </div>
  );
};

// "This week's goals": posts this week against a weekly target per channel
export const GoalsPanel: FC = () => {
  const t = useT();
  const fetch = useFetch();
  const modal = useModals();
  const { integrations } = useCalendar();
  const channels = useMemo(
    () => integrations.filter((i) => !i.disabled && !i.inBetweenSteps),
    [integrations]
  );
  const range = useMemo(() => thisWeek(), []);
  const { data: goals, mutate } = useGoals(range);

  const edit = useCallback(() => {
    modal.openModal({
      title: t('weekly_goals', 'Weekly goals'),
      withCloseButton: true,
      children: (
        <GoalModal
          goals={goals || []}
          channels={channels}
          onSaved={() => mutate()}
        />
      ),
    });
  }, [goals, channels, mutate]);

  const remove = useCallback(
    (id: string) => async () => {
      await fetch(`/planning/goals/${id}`, { method: 'DELETE' });
      mutate();
    },
    [mutate]
  );

  return (
    <div className="flex flex-col gap-[10px] border-t border-newTableBorder pt-[14px] group-[.sidebar]:hidden">
      <div className="flex items-center gap-[8px]">
        <h3 className="flex-1 text-[14px] font-[600]">
          {t('this_weeks_goals', "This week's goals")}
        </h3>
        <button
          onClick={edit}
          className="text-[12px] text-textItemBlur hover:text-textItemFocused"
        >
          {goals?.length ? t('edit', 'Edit') : t('add', 'Add')}
        </button>
      </div>
      {!goals?.length && (
        <div className="text-[12px] text-textItemBlur">
          {t(
            'no_goals_yet',
            'Set how many posts a week each channel should get.'
          )}
        </div>
      )}
      {goals?.map((goal) => {
        const percent = Math.min(100, (goal.done / goal.perWeek) * 100);
        return (
          <div
            key={goal.id}
            className="group/goal flex flex-col gap-[4px] text-[12px]"
          >
            <div className="flex gap-[6px]">
              <span className="flex-1 truncate">{goal.integration.name}</span>
              <span className="text-textItemBlur">
                {goal.done} / {goal.perWeek}
              </span>
              <button
                onClick={remove(goal.id)}
                aria-label={t('remove_goal', 'Remove goal')}
                className="hidden group-hover/goal:block text-textItemBlur hover:text-red-500"
              >
                ×
              </button>
            </div>
            <div className="h-[6px] rounded-[3px] bg-newTableBorder">
              <div
                className={clsx(
                  'h-[6px] rounded-[3px]',
                  goal.done === 0 ? 'bg-orange-500' : 'bg-btnPrimary'
                )}
                style={{ width: `${Math.max(percent, 2)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

// "Content categories": the post tags, whose colour marks each post
export const CategoriesPanel: FC = () => {
  const t = useT();
  const fetch = useFetch();
  const loadTags = useCallback(async () => {
    return (await fetch('/posts/tags')).json();
  }, []);
  const { data } = useSWR<{ tags: { name: string; color: string }[] }>(
    'tags',
    loadTags
  );

  if (!data?.tags?.length) {
    return null;
  }

  return (
    <div className="flex flex-col gap-[8px] border-t border-newTableBorder pt-[14px] text-[12px] group-[.sidebar]:hidden">
      <h3 className="text-[14px] font-[600]">
        {t('content_categories', 'Content categories')}
      </h3>
      {data.tags.map((tag) => (
        <div key={tag.name} className="flex items-center gap-[8px]">
          <span
            className="w-[10px] h-[10px] rounded-[2px] shrink-0"
            style={{ backgroundColor: tag.color }}
          />
          <span className="truncate">{tag.name}</span>
        </div>
      ))}
    </div>
  );
};
