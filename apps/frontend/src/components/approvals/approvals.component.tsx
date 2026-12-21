'use client';

import { FC, useCallback, useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';
import clsx from 'clsx';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import Link from 'next/link';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useModals } from '@gitroom/frontend/components/layout/new-modal';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { Button } from '@gitroom/react/form/button';
import { VideoOrImage } from '@gitroom/react/helpers/video.or.image';
import { stripHtmlValidation } from '@gitroom/helpers/utils/strip.html.validation';
import { fromUtc } from '@gitroom/frontend/components/layout/set.timezone';
import { isUSCitizen } from '@gitroom/frontend/components/launches/helpers/isuscitizen.utils';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';
import { CommentsComponents } from '@gitroom/frontend/components/preview/comments.components';
import { PreviewCommentsProvider } from '@gitroom/frontend/components/preview/preview.comments.context';

dayjs.extend(utc);

type ApprovalStatus = 'DRAFT' | 'IN_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED';

interface Person {
  id: string;
  name: string;
}

interface ApprovalPost {
  id: string;
  content: string;
  image: string | null;
  publishDate: string;
  state: 'QUEUE' | 'PUBLISHED' | 'ERROR' | 'DRAFT';
  integration: {
    id: string;
    name: string;
    picture: string | null;
    providerIdentifier: string;
  };
}

export interface Approval {
  id: string;
  group: string;
  status: ApprovalStatus;
  reviewer: Person | null;
  requestedBy: Person | null;
  decidedBy: Person | null;
  changeNote: string | null;
  posts: ApprovalPost[];
  commentsCount: number;
}

const useApprovals = (mine: boolean) => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    return (await fetch(`/approvals${mine ? '?mine=true' : ''}`)).json();
  }, [mine]);
  return useSWR<Approval[]>(`/approvals${mine ? '?mine=true' : ''}`, load);
};

// the team, for "Assign to"
const useReviewers = () => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    return (await fetch('/approvals/reviewers')).json();
  }, []);
  return useSWR<Person[]>('/approvals/reviewers', load);
};

const columns: { status: ApprovalStatus; title: [string, string] }[] = [
  { status: 'DRAFT', title: ['approvals_draft', 'Draft'] },
  { status: 'IN_REVIEW', title: ['approvals_in_review', 'In review'] },
  {
    status: 'CHANGES_REQUESTED',
    title: ['approvals_changes_requested', 'Changes requested'],
  },
  { status: 'APPROVED', title: ['approvals_approved', 'Approved → scheduled'] },
];

const titleOf = (approval: Approval) =>
  stripHtmlValidation(
    'none',
    approval.posts[0]?.content || '',
    false,
    true,
    false
  )
    .split('\n')
    .find((p) => p.trim())
    ?.trim() || '';

const mediaOf = (post?: ApprovalPost) => {
  try {
    return (JSON.parse(post?.image || '[]') as { path: string }[]).filter(
      (p) => p?.path
    );
  } catch (err) {
    return [];
  }
};

// the earliest time a channel of the content goes out
const firstDate = (approval: Approval) =>
  approval.posts.length
    ? approval.posts
        .map((p) => dayjs.utc(p.publishDate))
        .reduce((a, b) => (a.isBefore(b) ? a : b))
    : null;

const timeLeft = (date: dayjs.Dayjs) => {
  const minutes = date.diff(dayjs(), 'minute');
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days) {
    return `${days} d ${hours} h`;
  }
  return hours ? `${hours} h ${minutes % 60} m` : `${minutes % 60} m`;
};

const Avatars: FC<{ posts: ApprovalPost[] }> = ({ posts }) => (
  <div className="flex items-center gap-[4px]">
    {posts.map((post) => (
      <div
        key={post.id}
        className="relative w-[20px] h-[20px] shrink-0"
        data-tooltip-id="tooltip"
        data-tooltip-content={post.integration.name}
      >
        <img
          className="w-[20px] h-[20px] rounded-[8px]"
          src={post.integration.picture || '/no-picture.jpg'}
          alt={post.integration.name}
        />
        <PlatformIcon
          identifier={post.integration.providerIdentifier}
          size={10}
          className="absolute -bottom-[2px] -end-[2px]"
          iconClassName="w-[10px] h-[10px] rounded-[4px] border border-fifth"
          markClassName="bg-newBgColorInner"
        />
      </div>
    ))}
  </div>
);

const ApprovalCard: FC<{
  approval: Approval;
  selected: boolean;
  onClick: () => void;
}> = ({ approval, selected, onClick }) => {
  const t = useT();
  const date = firstDate(approval);
  // the weekday is enough this week, further out the date is needed
  const soon = !!date && date.diff(dayjs(), 'day') < 6;
  const timeFormat = `${soon ? 'ddd' : 'ddd D MMM'} ${
    isUSCitizen() ? 'hh:mm A' : 'HH:mm'
  }`;

  return (
    <div
      onClick={onClick}
      className={clsx(
        'bg-newBgColor rounded-[10px] p-[10px] flex flex-col gap-[6px] text-[12px] cursor-pointer hover:bg-boxHover',
        selected && 'outline outline-2 outline-btnPrimary'
      )}
    >
      <div className="text-[13px] font-[600] line-clamp-2 break-words">
        {titleOf(approval) || t('no_content', 'no content')}
      </div>
      <div className="flex items-center gap-[6px] text-[11px] text-textItemBlur flex-wrap">
        <Avatars posts={approval.posts} />
        <span>
          {date
            ? fromUtc(date).format(timeFormat)
            : t('not_scheduled', 'Not scheduled')}
          {approval.status === 'IN_REVIEW' && !!approval.commentsCount && (
            <>
              {' · '}
              {t('approvals_comments_count', '{{count}} comments', {
                count: approval.commentsCount,
              })}
            </>
          )}
        </span>
      </div>
      {approval.status === 'DRAFT' && !!approval.requestedBy && (
        <div className="text-[11px] text-textItemBlur">
          {t('approvals_by', 'by {{name}}', {
            name: approval.requestedBy.name,
          })}
        </div>
      )}
      {approval.status === 'IN_REVIEW' && (
        <>
          <div className="text-[11px] text-textItemBlur">
            {approval.reviewer
              ? t('approvals_waiting_for', 'Waiting for {{name}}', {
                  name: approval.reviewer.name,
                })
              : approval.requestedBy
              ? t('approvals_requested_by', 'Requested by {{name}}', {
                  name: approval.requestedBy.name,
                })
              : null}
          </div>
          {!!date && (
            <div className="text-[11px] text-amber-400">
              {date.isAfter(dayjs())
                ? t(
                    'approvals_needs_approval_within',
                    'Needs approval within {{time}}',
                    { time: timeLeft(date) }
                  )
                : t('approvals_held', 'Held: its time passed')}
            </div>
          )}
        </>
      )}
      {approval.status === 'CHANGES_REQUESTED' && !!approval.changeNote && (
        <div className="text-[12px] text-red-400 line-clamp-3 break-words">
          “{approval.changeNote}”
        </div>
      )}
      {approval.status === 'APPROVED' && !!approval.decidedBy && (
        <div className="text-[11px] text-green-400">
          {t('approvals_approved_by', 'Approved by {{name}}', {
            name: approval.decidedBy.name,
          })}
        </div>
      )}
    </div>
  );
};

const RequestChangesForm: FC<{
  onSubmit: (note: string) => Promise<void>;
}> = ({ onSubmit }) => {
  const t = useT();
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  return (
    <div className="flex flex-col gap-[12px]">
      <textarea
        autoFocus={true}
        value={note}
        maxLength={2000}
        onChange={(e) => setNote(e.target.value)}
        placeholder={t(
          'approvals_what_should_change',
          'What should be changed?'
        )}
        className="bg-newBgColor border border-newTableBorder rounded-[8px] p-[12px] min-h-[120px] text-[14px] outline-none resize-none"
      />
      <div className="flex justify-end">
        <Button
          disabled={!note.trim()}
          loading={loading}
          onClick={async () => {
            setLoading(true);
            await onSubmit(note.trim());
            setLoading(false);
          }}
        >
          {t('approvals_request_changes', 'Request changes')}
        </Button>
      </div>
    </div>
  );
};

const ReviewPanel: FC<{ approval: Approval; onChange: () => void }> = ({
  approval,
  onChange,
}) => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const modals = useModals();
  const user = useUser();
  const [current, setCurrent] = useState(approval.posts[0]?.id);
  const [loading, setLoading] = useState(false);
  const post =
    approval.posts.find((p) => p.id === current) || approval.posts[0];
  const media = mediaOf(post);

  useEffect(() => {
    setCurrent(approval.posts[0]?.id);
  }, [approval.id]);

  const { data: reviewers } = useReviewers();

  const post$ = useCallback(
    async (path: string, body: object) => {
      const response = await fetch(`/approvals/${approval.id}/${path}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        toaster.show(t('approvals_failed', 'Something went wrong'), 'warning');
        return;
      }
      onChange();
    },
    [approval.id, onChange]
  );

  const approve = useCallback(async () => {
    setLoading(true);
    const response = await fetch(`/approvals/${approval.id}/approve`, {
      method: 'POST',
    });
    setLoading(false);
    if (!response.ok) {
      toaster.show(t('approvals_failed', 'Something went wrong'), 'warning');
      return;
    }
    const { held } = await response.json();
    toaster.show(
      held
        ? t(
            'approvals_approved_held',
            'Approved, but its time passed: it was kept as a draft'
          )
        : t('approvals_approved_scheduled', 'Approved and scheduled')
    );
    onChange();
  }, [approval.id]);

  const requestChanges = useCallback(() => {
    modals.openModal({
      title: t('approvals_request_changes', 'Request changes'),
      withCloseButton: true,
      children: (close) => (
        <RequestChangesForm
          onSubmit={async (note) => {
            const response = await fetch(
              `/approvals/${approval.id}/request-changes`,
              { method: 'POST', body: JSON.stringify({ note }) }
            );
            if (!response.ok) {
              toaster.show(
                t('approvals_failed', 'Something went wrong'),
                'warning'
              );
              return;
            }
            toaster.show(t('approvals_changes_sent', 'Changes requested'));
            close();
            onChange();
          }}
        />
      ),
    });
  }, [approval.id]);

  if (!post) {
    return null;
  }

  return (
    <div className="flex flex-col gap-[16px]">
      <div className="text-[18px] font-[600] break-words">
        {t('approvals_review', 'Review')}: {titleOf(approval)}
      </div>
      <div className="flex gap-[6px] flex-wrap">
        {approval.posts.map((p) => (
          <div
            key={p.id}
            onClick={() => setCurrent(p.id)}
            className={clsx(
              'flex items-center gap-[6px] rounded-[8px] px-[8px] py-[4px] text-[12px] cursor-pointer',
              p.id === post.id ? 'bg-btnPrimary text-white' : 'bg-btnSimple'
            )}
          >
            <img
              className="w-[16px] h-[16px] rounded-[6px]"
              src={p.integration.picture || '/no-picture.jpg'}
              alt={p.integration.name}
            />
            {p.integration.name}
          </div>
        ))}
      </div>
      {!!media.length && (
        <div className="flex gap-[8px] overflow-x-auto">
          {media.map((m) => (
            <div
              key={m.path}
              className="w-[140px] h-[180px] shrink-0 rounded-[8px] overflow-hidden bg-newBgColor"
            >
              <VideoOrImage src={m.path} autoplay={false} />
            </div>
          ))}
        </div>
      )}
      <div className="text-[14px] whitespace-pre-wrap break-words bg-newBgColor rounded-[8px] p-[12px] max-h-[220px] overflow-y-auto">
        {stripHtmlValidation('none', post.content, false, true, false)}
      </div>
      <Link
        href={`/p/${post.id}`}
        target="_blank"
        className="text-[13px] text-btnPrimary hover:underline"
      >
        {t('approvals_open_full_preview', 'Open full preview')}
      </Link>
      <PreviewCommentsProvider
        key={post.id}
        previewId={post.id}
        postIds={[post.id]}
        organizationId={user?.orgId || ''}
      >
        <CommentsComponents previewId={post.id} />
      </PreviewCommentsProvider>
      {approval.status !== 'APPROVED' && (
        <div className="flex items-center gap-[8px] text-[13px]">
          <label htmlFor="approval-reviewer" className="text-textItemBlur">
            {t('approvals_assign_to', 'Assign to')}
          </label>
          <select
            id="approval-reviewer"
            value={approval.reviewer?.id || ''}
            onChange={(e) =>
              post$('assign', { reviewerId: e.target.value || undefined })
            }
            className="flex-1 bg-btnSimple rounded-[8px] px-[10px] h-[34px] outline-none cursor-pointer"
          >
            <option value="">{t('approvals_anyone', 'Anyone in the team')}</option>
            {(reviewers || []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {approval.status === 'DRAFT' && (
        <Button
          className="rounded-[8px]"
          onClick={() => post$('stage', { stage: 'IN_REVIEW' })}
        >
          {t('approvals_send_for_review', 'Send for review')}
        </Button>
      )}
      {(approval.status === 'IN_REVIEW' ||
        approval.status === 'CHANGES_REQUESTED') && (
        <button
          onClick={() => post$('stage', { stage: 'DRAFT' })}
          className="self-start text-[12px] text-textItemBlur hover:text-textColor underline"
        >
          {t('approvals_move_to_draft', 'Move back to draft')}
        </button>
      )}
      {approval.status !== 'APPROVED' && approval.status !== 'DRAFT' && (
        <div className="flex gap-[10px]">
          {approval.status !== 'CHANGES_REQUESTED' && (
            <Button
              secondary={true}
              className="flex-1 rounded-[8px]"
              onClick={requestChanges}
            >
              {t('approvals_request_changes', 'Request changes')}
            </Button>
          )}
          <Button
            className="flex-1 rounded-[8px]"
            loading={loading}
            onClick={approve}
          >
            {t('approvals_approve', 'Approve')}
          </Button>
        </div>
      )}
    </div>
  );
};

export const ApprovalsComponent: FC = () => {
  const t = useT();
  const [mine, setMine] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const { data, isLoading, mutate } = useApprovals(mine);

  const approval = useMemo(
    () => data?.find((p) => p.id === selected) || null,
    [data, selected]
  );

  return (
    <div className="flex flex-1 gap-[1px] min-w-0 mobile:flex-col">
      <div className="bg-newBgColorInner flex-1 min-w-0 flex flex-col p-[20px] mobile:p-[12px] gap-[16px]">
        <div className="flex items-center gap-[14px] flex-wrap">
          <h1 className="text-[22px] font-[600]">
            {t('approvals', 'Approvals')}
          </h1>
          <div className="text-[12px] text-amber-300 bg-amber-500/10 rounded-[6px] px-[8px] py-[4px]">
            {t(
              'approvals_optional',
              'Optional: only if a team or clients approve posts'
            )}
          </div>
          <div className="flex-1" />
          <select
            value={mine ? 'mine' : 'all'}
            onChange={(e) => setMine(e.target.value === 'mine')}
            className="bg-btnSimple rounded-[8px] px-[12px] h-[38px] text-[13px] outline-none cursor-pointer"
          >
            <option value="all">{t('approvals_all', 'All')}</option>
            <option value="mine">
              {t('approvals_assigned_to_me', 'Assigned to me')}
            </option>
          </select>
        </div>
        <div className="flex flex-wrap gap-[12px] items-start">
          {columns.map((column) => {
            const items = (data || []).filter(
              (p) => p.status === column.status
            );
            return (
              <div
                key={column.status}
                className="flex-1 basis-[190px] min-w-0 bg-newBgColor/50 border border-newTableBorder rounded-[12px] p-[12px] flex flex-col gap-[10px]"
              >
                <div className="flex items-center gap-[8px] text-[13px] font-[600]">
                  {t(column.title[0], column.title[1])}
                  <span className="bg-btnSimple rounded-full px-[8px] py-[1px] text-[11px] text-textItemBlur">
                    {items.length}
                  </span>
                </div>
                {items.map((p) => (
                  <ApprovalCard
                    key={p.id}
                    approval={p}
                    selected={p.id === selected}
                    onClick={() => setSelected(p.id)}
                  />
                ))}
              </div>
            );
          })}
        </div>
        {!isLoading && !data?.length && (
          <div className="text-[13px] text-textItemBlur">
            {mine
              ? t(
                  'approvals_nothing_assigned',
                  'Nothing is waiting for your review.'
                )
              : t(
                  'approvals_nothing',
                  'No posts were sent for approval yet. Tick "Send for approval before posting" in Upload & Schedule.'
                )}
          </div>
        )}
        <div className="text-[12px] text-textItemBlur leading-[1.6]">
          {t(
            'approvals_rules',
            "Rules: only approved posts get published. If a post isn't approved by its time, it's held and you get a notification. Editing an approved post sends it back to review."
          )}
        </div>
      </div>
      {!!approval && (
        <div className="bg-newBgColorInner w-[380px] mobile:w-full shrink-0 p-[20px] mobile:p-[12px] overflow-y-auto">
          <ReviewPanel approval={approval} onChange={() => mutate()} />
        </div>
      )}
    </div>
  );
};
