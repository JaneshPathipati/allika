'use client';

import React, { FC, useCallback, useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';
import { useRouter, useSearchParams } from 'next/navigation';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { makeId } from '@gitroom/nestjs-libraries/services/make.is';
import { useIntegrationList } from '@gitroom/frontend/components/launches/helpers/use.integration.list';
import {
  fromUtc,
  newDayjs,
} from '@gitroom/frontend/components/layout/set.timezone';
import {
  Brief,
  ContentCard,
  Draft,
  Media,
} from '@gitroom/frontend/components/upload-schedule/upload.types';
import {
  hashtagLine,
  hashtagsInComment,
  isVideo,
  nextPostingTime,
  postText,
  toHtml,
} from '@gitroom/frontend/components/upload-schedule/upload.helpers';
import {
  useCaptionLimits,
  useMediaInfo,
} from '@gitroom/frontend/components/upload-schedule/upload.hooks';
import {
  Channel,
  StepBrief,
} from '@gitroom/frontend/components/upload-schedule/step.brief';
import {
  StepText,
  Timing,
} from '@gitroom/frontend/components/upload-schedule/step.text';
import { StepPreview } from '@gitroom/frontend/components/upload-schedule/step.preview';

dayjs.extend(isoWeek);

type Step = 1 | 2 | 3 | 4;

const mediaValue = (media: Media | null) =>
  media
    ? [
        {
          id: media.id,
          path: media.path,
          ...(media.thumbnail ? { thumbnail: media.thumbnail } : {}),
          ...(media.alt ? { alt: media.alt } : {}),
          ...(media.thumbnailTimestamp !== undefined &&
          media.thumbnailTimestamp !== null
            ? { thumbnailTimestamp: media.thumbnailTimestamp }
            : {}),
        },
      ]
    : [];

const apiDate = (date: dayjs.Dayjs) => date.utc().format('YYYY-MM-DDTHH:mm:ss');

// Upload & Schedule as a page: upload & brief → AI text → preview → schedule
export const UploadSchedulePage: FC = () => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: integrations, isLoading } = useIntegrationList();
  const { data: limits } = useCaptionLimits();

  const channels: Channel[] = useMemo(
    () =>
      (integrations || [])
        .filter(
          (p: any) => !p.disabled && !p.inBetweenSteps && !p.refreshNeeded
        )
        .map((p: any) => ({
          id: p.id,
          name: p.name,
          picture: p.picture,
          identifier: p.identifier,
        })),
    [integrations]
  );

  const [step, setStep] = useState<Step>(1);
  const [media, setMedia] = useState<Media | null>(null);
  const info = useMediaInfo(media);
  const [brief, setBrief] = useState<Brief>({
    brief: '',
    script: '',
    niche: '',
    audience: '',
    tone: 'Friendly',
    language: 'English',
    callToAction: '',
    mustInclude: '',
    hashtagsInComment: true,
  });
  const [selected, setSelected] = useState<string[]>([]);
  const [generationId, setGenerationId] = useState<string | null>(null);
  const [card, setCard] = useState<ContentCard | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [scheduling, setScheduling] = useState(false);

  // a calendar slot passes its time; otherwise the next free slot
  const slotFromUrl = searchParams.get('date');
  const [timing, setTiming] = useState<Timing>({
    mode: 'same',
    same: slotFromUrl
      ? fromUtc(slotFromUrl)
      : newDayjs().add(1, 'hour').startOf('hour'),
    best: {},
    needsApproval: false,
  });

  useEffect(() => {
    if (slotFromUrl) {
      return;
    }
    fetch('/posts/find-slot')
      .then((res) => res.json())
      .then(
        (data) =>
          data?.date && setTiming((p) => ({ ...p, same: fromUtc(data.date) }))
      )
      .catch(() => undefined);
  }, []);

  // each channel's next usual peak time, for "each platform at its best time"
  useEffect(() => {
    if (!drafts.length) {
      return;
    }
    setTiming((p) => ({
      ...p,
      best: Object.fromEntries(
        drafts.map((draft) => [
          draft.integrationId,
          p.best[draft.integrationId] ||
            nextPostingTime(draft.limits.postingTimes, p.same),
        ])
      ),
    }));
  }, [drafts.map((p) => p.integrationId).join()]);

  const toggleChannel = useCallback((id: string) => {
    setSelected((list) =>
      list.includes(id) ? list.filter((p) => p !== id) : [...list, id]
    );
  }, []);

  const setDraft = useCallback((draft: Draft) => {
    setDrafts((list) => list.map((p) => (p.id === draft.id ? draft : p)));
  }, []);

  const goToCalendar = useCallback(
    (date: dayjs.Dayjs) => {
      const week = date.startOf('isoWeek');
      router.push(
        `/launches?display=week&startDate=${week.format(
          'YYYY-MM-DD'
        )}&endDate=${week.endOf('isoWeek').format('YYYY-MM-DD')}`
      );
    },
    [router]
  );

  const generate = useCallback(async () => {
    if (brief.brief.trim().length < 3) {
      toaster.show(
        t('caption_brief_needed', 'Tell the AI what this post is about'),
        'warning'
      );
      return;
    }
    if (!selected.length) {
      toaster.show(
        t('caption_channels_needed', 'Select at least one channel'),
        'warning'
      );
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/captions/generate', {
        method: 'POST',
        body: JSON.stringify({
          mediaId: media?.id,
          brief: brief.brief,
          script:
            media && isVideo(media) && brief.script.trim()
              ? brief.script.trim()
              : undefined,
          niche: brief.niche || undefined,
          audience: brief.audience || undefined,
          tone:
            brief.tone === 'Use my brand voice'
              ? 'the creator’s own brand voice'
              : brief.tone || undefined,
          language: brief.language || undefined,
          callToAction: brief.callToAction || undefined,
          mustInclude: brief.mustInclude || undefined,
          hashtagsInComment: brief.hashtagsInComment,
          integrations: selected,
        }),
      });
      if (!res.ok) {
        throw new Error('generate');
      }
      const data = await res.json();
      setGenerationId(data.id);
      setCard(data.contentCard || null);
      setDrafts(data.drafts);
      setStep(2);
    } catch (err) {
      toaster.show(
        t(
          'caption_generate_failed',
          'Could not write the text, please try again'
        ),
        'warning'
      );
    } finally {
      setLoading(false);
    }
  }, [brief, selected, media]);

  // "Save as Draft" before any text exists: a draft post per channel with
  // the brief as its text, to finish later from the calendar
  const saveDraft = useCallback(async () => {
    if (!selected.length || !limits) {
      return;
    }
    setSavingDraft(true);
    try {
      const group = makeId(10);
      const res = await fetch('/posts', {
        method: 'POST',
        body: JSON.stringify({
          type: 'draft',
          shortLink: false,
          tags: [],
          date: apiDate(timing.same),
          posts: selected.map((id) => ({
            integration: { id },
            group,
            settings: {
              __type: limits[id]?.identifier,
              ...(limits[id]?.defaultSettings || {}),
            },
            value: [
              { content: toHtml(brief.brief || ''), image: mediaValue(media) },
            ],
          })),
        }),
      });
      if (!res.ok) {
        throw new Error('draft');
      }
      toaster.show(
        t('draft_saved', 'Saved as a draft in the calendar'),
        'success'
      );
      goToCalendar(timing.same);
    } catch (err) {
      toaster.show(t('draft_not_saved', 'Could not save the draft'), 'warning');
    } finally {
      setSavingDraft(false);
    }
  }, [selected, limits, brief, media, timing.same]);

  const schedule = useCallback(async () => {
    const missing = drafts.find((p) => p.limits.requiredChoice && !p.choice);
    if (missing) {
      toaster.show(
        t('choose_setting_for', 'Choose a {{setting}} for {{channel}}', {
          setting: missing.limits.requiredChoice!.label.toLowerCase(),
          channel: channels.find((p) => p.id === missing.integrationId)?.name,
        }),
        'warning'
      );
      setStep(2);
      return;
    }
    const tooLong = drafts.find(
      (p) => postText(p, brief.hashtagsInComment).length > p.limits.maxLength
    );
    if (tooLong) {
      toaster.show(
        t('text_too_long_for', 'The text for {{channel}} is over its limit', {
          channel: channels.find((p) => p.id === tooLong.integrationId)?.name,
        }),
        'warning'
      );
      setStep(2);
      return;
    }

    const dateOf = (draft: Draft) =>
      timing.mode === 'best'
        ? timing.best[draft.integrationId] || timing.same
        : timing.same;
    // any time later today is fine; one that has already passed is not
    if (drafts.some((draft) => dateOf(draft).isBefore(newDayjs()))) {
      toaster.show(
        t('post_time_passed', 'That time has already passed: pick a later time'),
        'warning'
      );
      setStep(2);
      return;
    }

    setScheduling(true);
    setStep(4);
    const group = makeId(10);

    const posts = drafts.map((draft) => {
      const settings: Record<string, any> = {
        __type: draft.limits.identifier,
        ...(draft.limits.defaultSettings || {}),
      };
      if (draft.limits.titleSettingsKey && draft.title) {
        settings[draft.limits.titleSettingsKey] = draft.title;
      }
      const tags = draft.tags.map((p) => p.trim()).filter(Boolean);
      if (draft.limits.tagsSettingsKey && tags.length) {
        settings[draft.limits.tagsSettingsKey] = tags.map((p) => ({
          value: p,
          label: p,
        }));
      }
      if (draft.limits.requiredChoice && draft.choice) {
        settings[draft.limits.requiredChoice.key] = draft.choice;
      }
      if (draft.limits.postTypes && draft.postType) {
        settings[draft.limits.postTypes.key] = draft.postType;
      }
      const inComment = hashtagsInComment(draft, brief.hashtagsInComment);
      return {
        integration: { id: draft.integrationId },
        group,
        ...(timing.mode === 'best' ? { date: apiDate(dateOf(draft)) } : {}),
        settings,
        value: [
          {
            content: toHtml(postText(draft, brief.hashtagsInComment)),
            image: mediaValue(media),
          },
          ...(inComment
            ? [{ content: toHtml(hashtagLine(draft)), image: [] }]
            : []),
        ],
      };
    });

    try {
      const earliest = drafts
        .map(dateOf)
        .sort((a, b) => a.valueOf() - b.valueOf())[0];
      const res = await fetch('/posts', {
        method: 'POST',
        body: JSON.stringify({
          // waiting for approval: saved as drafts, nothing is published
          // until a reviewer approves (Approvals)
          type: timing.needsApproval ? 'draft' : 'schedule',
          shortLink: false,
          tags: [],
          date: apiDate(earliest),
          posts,
        }),
      });
      if (!res.ok) {
        const message = await res.text().catch(() => '');
        throw new Error(message);
      }
      const created: { postId: string; integration: string }[] = await res
        .json()
        .catch(() => []);

      if (timing.needsApproval) {
        // any of the saved posts names the content (they share a batch)
        const sent = created[0]?.postId
          ? await fetch('/approvals', {
              method: 'POST',
              body: JSON.stringify({ postId: created[0].postId }),
            })
          : null;
        if (!sent?.ok) {
          throw new Error(
            t(
              'approval_not_sent',
              'Saved as drafts, but could not send them for approval'
            )
          );
        }
      }

      // what the user scheduled, kept beside the AI's drafts for learning
      await Promise.all(
        drafts.map((draft) =>
          fetch(`/captions/drafts/${draft.id}/final`, {
            method: 'POST',
            body: JSON.stringify({
              title: draft.title || '',
              text: draft.text,
              hashtags: draft.hashtags,
              tags: draft.tags,
            }),
          }).catch(() => undefined)
        )
      );
      if (generationId) {
        await fetch(`/captions/generations/${generationId}/scheduled`, {
          method: 'POST',
          body: JSON.stringify({
            postingMode: timing.mode,
            needsApproval: timing.needsApproval,
            posts: drafts
              .map((draft) => ({
                draftId: draft.id,
                postId: created.find(
                  (p) => p.integration === draft.integrationId
                )?.postId,
              }))
              .filter((p) => p.postId),
          }),
        }).catch(() => undefined);
      }

      toaster.show(
        timing.needsApproval
          ? t(
              'sent_n_posts_for_approval',
              'Sent {{count}} posts for approval',
              { count: drafts.length }
            )
          : t('scheduled_n_posts', 'Scheduled {{count}} posts', {
              count: drafts.length,
            }),
        'success'
      );
      goToCalendar(earliest);
    } catch (err: any) {
      toaster.show(
        t('schedule_failed', 'Could not schedule: {{reason}}', {
          reason:
            (err?.message || '').slice(0, 200) || t('try_again', 'try again'),
        }),
        'warning'
      );
      setStep(2);
    } finally {
      setScheduling(false);
    }
  }, [drafts, timing, media, brief, generationId, channels]);

  const steps: { step: Step; label: string; enabled: boolean }[] = [
    { step: 1, label: t('upload_and_brief', 'Upload & brief'), enabled: true },
    { step: 2, label: t('ai_text', 'AI text'), enabled: drafts.length > 0 },
    { step: 3, label: t('preview', 'Preview'), enabled: drafts.length > 0 },
    { step: 4, label: t('schedule', 'Schedule'), enabled: false },
  ];

  // fills the window (the layout around it is 105px) so only the step body scrolls
  return (
    <div className="flex flex-col flex-1 min-w-0 bg-newBgColorInner h-[calc(100vh-105px)] min-h-[480px] mobile:h-auto">
      <div className="flex items-center gap-[12px] px-[20px] py-[14px] border-b border-newTableBorder">
        {/* the layout header already says Upload & Schedule */}
        <h2 className="flex-1 text-[18px] font-[600]">
          {step === 3
            ? t('preview_on_every_platform', 'Preview on every platform')
            : ''}
        </h2>
        <ol className="flex flex-wrap gap-[6px] text-[12px]">
          {steps.map((p) => (
            <li key={p.step}>
              <button
                disabled={!p.enabled || p.step === step}
                onClick={() => setStep(p.step)}
                aria-current={p.step === step ? 'step' : undefined}
                className={clsx(
                  'rounded-full px-[12px] py-[5px]',
                  p.step === step
                    ? 'bg-btnPrimary text-white font-[600]'
                    : 'bg-btnSimple text-textItemBlur',
                  p.enabled && p.step !== step && 'hover:text-textColor'
                )}
              >
                {p.step} {p.label}
                {p.step < step ? ' ✓' : ''}
              </button>
            </li>
          ))}
        </ol>
      </div>

      {!isLoading && !channels.length ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-[12px] p-[40px] text-center">
          <b className="text-[16px]">
            {t('no_channels_yet', 'No channels connected yet')}
          </b>
          <span className="text-textItemBlur text-[14px]">
            {t(
              'connect_channel_first',
              'Connect a channel in the calendar first, then come back to upload.'
            )}
          </span>
          <button
            onClick={() => router.push('/launches')}
            className="h-[40px] px-[18px] rounded-[8px] bg-btnPrimary text-white font-[600]"
          >
            {t('go_to_calendar', 'Go to the calendar')}
          </button>
        </div>
      ) : step === 1 ? (
        <StepBrief
          media={media}
          setMedia={(value) => {
            setMedia(value);
            setCard(null);
          }}
          info={info}
          card={card}
          brief={brief}
          setBrief={setBrief}
          channels={channels}
          selected={selected}
          toggleChannel={toggleChannel}
          limits={limits || {}}
          loading={loading}
          savingDraft={savingDraft}
          onGenerate={generate}
          onSaveDraft={saveDraft}
        />
      ) : step === 2 || step === 4 ? (
        <StepText
          media={media}
          brief={brief}
          drafts={drafts}
          setDraft={setDraft}
          channels={channels}
          timing={timing}
          setTiming={setTiming}
          research={card?.research || null}
          onEditBrief={() => setStep(1)}
          onPreview={() => setStep(3)}
          onSchedule={schedule}
          scheduling={scheduling}
        />
      ) : (
        <StepPreview
          media={media}
          info={info}
          setDraft={setDraft}
          brief={brief}
          drafts={drafts}
          channels={channels}
          onBack={() => setStep(2)}
          onSchedule={schedule}
          scheduling={scheduling}
        />
      )}
    </div>
  );
};
