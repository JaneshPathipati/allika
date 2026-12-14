'use client';

import React, { FC, useCallback, useMemo, useState } from 'react';
import clsx from 'clsx';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useModals } from '@gitroom/frontend/components/layout/new-modal';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  CalendarContext,
  Integrations,
  useCalendar,
} from '@gitroom/frontend/components/launches/calendar.context';
import { showMediaBox } from '@gitroom/frontend/components/media/media.component';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';
import { AddEditModal } from '@gitroom/frontend/components/new-launch/add.edit.modal';
import { fromUtc } from '@gitroom/frontend/components/layout/set.timezone';
import dayjs from 'dayjs';

type Media = {
  id: string;
  path: string;
  thumbnail?: string;
  type?: string;
  name?: string;
};

type Limits = {
  name: string;
  maxLength: number;
  maxHashtags?: number;
  visibleCharacters?: number;
  titleMaxLength?: number;
  titleSettingsKey?: string;
  tagsMaxTotalLength?: number;
  tagsSettingsKey?: string;
};

type Draft = {
  id: string;
  integrationId: string;
  provider: string;
  title: string | null;
  text: string;
  hashtags: string[];
  tags: string[];
  limits: Limits;
};

type Brief = {
  brief: string;
  niche: string;
  tone: string;
  language: string;
  callToAction: string;
};

const TONES = ['Friendly', 'Professional', 'Funny', 'Bold', 'Inspiring'];

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The text as it will be posted: hashtags on their own line at the end
const postText = (draft: Draft) => {
  const tags = draft.hashtags.map((p) => `#${p}`).join(' ');
  return draft.text + (tags ? `\n\n${tags}` : '');
};

// The editor works in HTML paragraphs
const toEditorHtml = (text: string) =>
  text
    .split('\n')
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('');

const isVideo = (media: Media) =>
  media.type === 'video' || /\.(mp4|mov|webm|m4v)$/i.test(media.path);

// Opens Upload & Schedule; a date (a calendar slot) skips the free-slot lookup.
// The modal renders outside the calendar, so it gets the caller's calendar
export const useOpenUploadSchedule = () => {
  const modal = useModals();
  const t = useT();
  const calendar = useCalendar();

  return useCallback(
    (date?: dayjs.Dayjs) => {
      modal.openModal({
        id: 'upload-schedule',
        title: t('upload_and_schedule', 'Upload & Schedule'),
        closeOnClickOutside: false,
        closeOnEscape: false,
        askClose: true,
        fullScreen: true,
        size: '80%',
        classNames: {
          modal: 'w-[100%] max-w-[1200px] text-textColor',
        },
        children: (
          <CalendarContext.Provider value={calendar}>
            <UploadSchedule date={date} />
          </CalendarContext.Provider>
        ),
      });
    },
    [modal, t, calendar]
  );
};

export const UploadScheduleButton: FC = () => {
  const t = useT();
  const openUploadSchedule = useOpenUploadSchedule();

  return (
    <button
      onClick={() => openUploadSchedule()}
      className="text-white flex-1 pt-[12px] pb-[14px] ps-[16px] pe-[20px] group-[.sidebar]:p-0 min-h-[44px] max-h-[44px] rounded-md bg-btnPrimary flex justify-center items-center gap-[8px] outline-none"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
      </svg>
      <span className="group-[.sidebar]:hidden">
        {t('upload_and_schedule', 'Upload & Schedule')}
      </span>
    </button>
  );
};

export const UploadSchedule: FC<{ date?: dayjs.Dayjs }> = (props) => {
  const fetch = useFetch();
  const modal = useModals();
  const toaster = useToaster();
  const t = useT();
  const { integrations, reloadCalendarView } = useCalendar();

  const channels = useMemo(
    () => integrations.filter((p) => !p.disabled && !p.inBetweenSteps),
    [integrations]
  );

  const [media, setMedia] = useState<Media | null>(null);
  const [brief, setBrief] = useState<Brief>({
    brief: '',
    niche: '',
    tone: 'Friendly',
    language: '',
    callToAction: '',
  });
  const [selected, setSelected] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(false);

  const pickMedia = useCallback(() => {
    showMediaBox((value: any) => {
      setMedia(value);
    });
  }, []);

  const toggleChannel = useCallback((id: string) => {
    setSelected((list) =>
      list.includes(id) ? list.filter((p) => p !== id) : [...list, id]
    );
  }, []);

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
      const response = await fetch('/captions/generate', {
        method: 'POST',
        body: JSON.stringify({
          mediaId: media?.id,
          brief: brief.brief,
          niche: brief.niche || undefined,
          tone: brief.tone || undefined,
          language: brief.language || undefined,
          callToAction: brief.callToAction || undefined,
          integrations: selected,
        }),
      });
      if (!response.ok) {
        throw new Error();
      }
      const data: { drafts: Draft[] } = await response.json();
      setDrafts(data.drafts);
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

  const updateDraft = useCallback((draft: Draft) => {
    setDrafts((list) => list.map((p) => (p.id === draft.id ? draft : p)));
  }, []);

  const schedule = useCallback(async () => {
    // what the user changed by hand, kept for learning their preferences
    drafts.forEach((draft) => {
      fetch(`/captions/drafts/${draft.id}/final`, {
        method: 'POST',
        body: JSON.stringify({
          title: draft.title || '',
          text: draft.text,
          hashtags: draft.hashtags,
          tags: draft.tags,
        }),
      }).catch(() => undefined);
    });

    const date =
      props.date ||
      fromUtc((await (await fetch('/posts/find-slot')).json()).date);
    const mediaValue = media
      ? [{ id: media.id, path: media.path, thumbnail: media.thumbnail }]
      : [];

    const channelValues = drafts.map((draft) => {
      const settings: Record<string, any> = {};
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
      return {
        integrationId: draft.integrationId,
        content: toEditorHtml(postText(draft)),
        media: mediaValue,
        settings,
      };
    });

    modal.closeAll();
    modal.openModal({
      id: 'add-edit-modal',
      closeOnClickOutside: false,
      removeLayout: true,
      closeOnEscape: false,
      withCloseButton: false,
      askClose: true,
      fullScreen: true,
      classNames: {
        modal: 'w-[100%] max-w-[1400px] text-textColor',
      },
      children: (
        <AddEditModal
          allIntegrations={integrations.map((p) => ({ ...p }))}
          channelValues={channelValues}
          reopenModal={() => undefined}
          mutate={reloadCalendarView}
          integrations={integrations}
          date={date}
        />
      ),
      size: '80%',
      title: ``,
    });
  }, [drafts, media, integrations, props.date]);

  if (drafts.length) {
    return (
      <div className="flex flex-col gap-[16px] text-textColor">
        <Steps step={2} />
        <div className="grid grid-cols-2 mobile:grid-cols-1 gap-[16px]">
          {drafts.map((draft) => (
            <DraftCard
              key={draft.id}
              draft={draft}
              channel={channels.find((p) => p.id === draft.integrationId)}
              onChange={updateDraft}
              onAiChange={updateDraft}
            />
          ))}
        </div>
        <div className="flex gap-[12px] justify-end border-t border-newBorder pt-[16px]">
          <button
            onClick={() => setDrafts([])}
            className="h-[44px] px-[18px] rounded-[8px] bg-btnSimple text-btnText font-[600]"
          >
            {t('back', 'Back')}
          </button>
          <button
            onClick={schedule}
            className="h-[44px] px-[22px] rounded-[8px] bg-btnPrimary text-white font-[600]"
          >
            {t('preview_and_schedule', 'Preview & Schedule')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[20px] text-textColor">
      <Steps step={1} />
      <div className="flex gap-[24px] mobile:flex-col">
        <div className="flex-1 flex flex-col gap-[12px]">
          <h3 className="text-[16px] font-[600]">
            {t('your_ready_made_content', 'Your ready-made content')}
          </h3>
          <button
            onClick={pickMedia}
            className="border border-dashed border-newSep rounded-[12px] p-[16px] min-h-[220px] flex items-center justify-center gap-[16px] hover:bg-boxHover"
          >
            {media ? (
              <div className="flex gap-[16px] items-center w-full">
                {isVideo(media) ? (
                  <video
                    src={media.path}
                    poster={media.thumbnail}
                    className="w-[120px] h-[200px] object-cover rounded-[10px] bg-newBgLineColor"
                    muted
                  />
                ) : (
                  <img
                    src={media.path}
                    alt=""
                    className="w-[120px] h-[200px] object-cover rounded-[10px]"
                  />
                )}
                <div className="flex flex-col gap-[6px] text-start text-[13px]">
                  <span className="font-[600] text-[15px] break-all">
                    {media.name || media.path.split('/').pop()}
                  </span>
                  <span className="text-textItemBlur">
                    {t('click_to_change', 'Click to change')}
                  </span>
                </div>
              </div>
            ) : (
              <span className="text-textItemBlur text-[14px]">
                {t(
                  'upload_or_pick_media',
                  'Upload a video, reel or image, or pick one from your media library'
                )}
              </span>
            )}
          </button>
        </div>
        <div className="flex-[1.3] flex flex-col gap-[14px]">
          <h3 className="text-[16px] font-[600]">
            {t('tell_the_ai_about_it', 'Tell the AI about it')}
          </h3>
          <Field
            label={t('what_is_this_post_about', 'What is this post about?')}
          >
            <textarea
              value={brief.brief}
              onChange={(e) => setBrief({ ...brief, brief: e.target.value })}
              rows={3}
              placeholder={t(
                'brief_placeholder',
                'e.g. 3 budget skincare tips for oily skin, part 1 of a series'
              )}
              className="w-full bg-newBgLineColor border border-newBorder rounded-[8px] p-[10px] text-[14px] outline-none resize-none"
            />
          </Field>
          <div className="grid grid-cols-2 gap-[12px]">
            <Field label={t('niche', 'Niche')}>
              <input
                value={brief.niche}
                onChange={(e) => setBrief({ ...brief, niche: e.target.value })}
                placeholder="Beauty & skincare"
                className="w-full h-[40px] bg-newBgLineColor border border-newBorder rounded-[8px] px-[10px] text-[14px] outline-none"
              />
            </Field>
            <Field label={t('language', 'Language')}>
              <input
                value={brief.language}
                onChange={(e) =>
                  setBrief({ ...brief, language: e.target.value })
                }
                placeholder="Hinglish"
                className="w-full h-[40px] bg-newBgLineColor border border-newBorder rounded-[8px] px-[10px] text-[14px] outline-none"
              />
            </Field>
          </div>
          <Field label={t('call_to_action', 'Call to action')}>
            <input
              value={brief.callToAction}
              onChange={(e) =>
                setBrief({ ...brief, callToAction: e.target.value })
              }
              placeholder="Follow for part 2"
              className="w-full h-[40px] bg-newBgLineColor border border-newBorder rounded-[8px] px-[10px] text-[14px] outline-none"
            />
          </Field>
          <Field label={t('tone', 'Tone')}>
            <div className="flex flex-wrap gap-[8px]">
              {TONES.map((tone) => (
                <button
                  key={tone}
                  onClick={() => setBrief({ ...brief, tone })}
                  className={clsx(
                    'h-[34px] px-[14px] rounded-full text-[13px]',
                    brief.tone === tone
                      ? 'bg-btnPrimary text-white'
                      : 'bg-btnSimple text-btnText'
                  )}
                >
                  {tone}
                </button>
              ))}
            </div>
          </Field>
          <Field label={t('post_to', 'Post to')}>
            <div className="flex flex-wrap gap-[10px]">
              {channels.map((channel) => (
                <button
                  key={channel.id}
                  onClick={() => toggleChannel(channel.id)}
                  title={channel.name}
                  aria-pressed={selected.includes(channel.id)}
                  className={clsx(
                    'relative w-[44px] h-[44px] rounded-full',
                    selected.includes(channel.id)
                      ? 'outline outline-2 outline-offset-2 outline-btnPrimary'
                      : 'opacity-50'
                  )}
                >
                  <img
                    src={channel.picture || '/no-picture.jpg'}
                    alt={channel.name}
                    className="w-[44px] h-[44px] rounded-full"
                  />
                  <span className="absolute -bottom-[2px] -end-[2px]">
                    <PlatformIcon identifier={channel.identifier} size={18} />
                  </span>
                </button>
              ))}
            </div>
          </Field>
        </div>
      </div>
      <div className="flex gap-[12px] items-center justify-end border-t border-newBorder pt-[16px]">
        <span className="flex-1 text-[13px] text-textItemBlur">
          {t(
            'caption_uses',
            'The AI uses your brief, what is said in the video and each platform’s limits'
          )}
        </span>
        <button
          onClick={generate}
          disabled={loading}
          className="h-[44px] px-[22px] rounded-[8px] bg-ai text-white font-[600] disabled:opacity-60"
        >
          {loading
            ? t('writing', 'Writing…')
            : t('generate_for_channels', 'Generate for {{count}} channels', {
                count: selected.length,
              })}
        </button>
      </div>
    </div>
  );
};

const Steps: FC<{ step: 1 | 2 }> = ({ step }) => {
  const t = useT();
  const steps = [
    t('upload_and_brief', 'Upload & brief'),
    t('ai_text', 'AI text'),
    t('preview_and_schedule', 'Preview & Schedule'),
  ];
  return (
    <ol className="flex flex-wrap gap-[6px] text-[13px]">
      {steps.map((label, index) => (
        <li
          key={label}
          className={clsx(
            'rounded-full px-[14px] py-[6px]',
            index + 1 === step
              ? 'bg-btnPrimary text-white font-[600]'
              : 'bg-btnSimple text-textItemBlur'
          )}
        >
          {index + 1} {label}
        </li>
      ))}
    </ol>
  );
};

const Field: FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <label className="flex flex-col gap-[6px]">
    <span className="text-[13px] font-[600]">{label}</span>
    {children}
  </label>
);

const DraftCard: FC<{
  draft: Draft;
  channel?: Integrations;
  onChange: (draft: Draft) => void;
  onAiChange: (draft: Draft) => void;
}> = ({ draft, channel, onChange, onAiChange }) => {
  const fetch = useFetch();
  const toaster = useToaster();
  const t = useT();
  const [instruction, setInstruction] = useState('');
  const [saveAsRule, setSaveAsRule] = useState(false);
  const [newTag, setNewTag] = useState('');
  const [busy, setBusy] = useState(false);

  const length = postText(draft).length;
  const tooLong = length > draft.limits.maxLength;
  const maxHashtags = draft.limits.maxHashtags ?? 5;

  const callAi = useCallback(
    async (path: 'refine' | 'regenerate') => {
      if (path === 'refine' && instruction.trim().length < 2) {
        return;
      }
      setBusy(true);
      try {
        const response = await fetch(`/captions/drafts/${draft.id}/${path}`, {
          method: 'POST',
          body: JSON.stringify(
            path === 'refine'
              ? {
                  title: draft.title || '',
                  text: draft.text,
                  hashtags: draft.hashtags,
                  tags: draft.tags,
                  instruction,
                  saveAsRule,
                }
              : {}
          ),
        });
        if (!response.ok) {
          throw new Error();
        }
        onAiChange(await response.json());
        setInstruction('');
        if (saveAsRule) {
          toaster.show(
            t('rule_saved', 'Saved as a rule for this platform'),
            'success'
          );
          setSaveAsRule(false);
        }
      } catch (err) {
        toaster.show(
          t('caption_change_failed', 'Could not change the text, try again'),
          'warning'
        );
      } finally {
        setBusy(false);
      }
    },
    [draft, instruction, saveAsRule]
  );

  const addHashtag = useCallback(() => {
    const tag = newTag.replace(/^#+/, '').replace(/\s+/g, '');
    if (tag && !draft.hashtags.includes(tag)) {
      onChange({ ...draft, hashtags: [...draft.hashtags, tag] });
    }
    setNewTag('');
  }, [newTag, draft]);

  return (
    <article
      className={clsx(
        'bg-newBgLineColor rounded-[12px] p-[16px] flex flex-col gap-[10px] text-[13px]',
        busy && 'opacity-60 pointer-events-none'
      )}
    >
      <div className="flex items-center gap-[10px]">
        <PlatformIcon identifier={draft.provider} size={28} />
        <b className="flex-1 text-[14px]">{channel?.name || draft.provider}</b>
        <span className={clsx(tooLong ? 'text-red-400' : 'text-textItemBlur')}>
          {length} / {draft.limits.maxLength}
        </span>
      </div>

      {!!draft.limits.titleMaxLength && (
        <label className="flex flex-col gap-[4px]">
          <span className="text-textItemBlur text-[12px]">
            {t('title', 'Title')} · {(draft.title || '').length} /{' '}
            {draft.limits.titleMaxLength}
          </span>
          <input
            value={draft.title || ''}
            onChange={(e) => onChange({ ...draft, title: e.target.value })}
            className="h-[40px] bg-newBgColorInner border border-newBorder rounded-[8px] px-[10px] font-[600] outline-none"
          />
        </label>
      )}

      <label className="flex flex-col gap-[4px]">
        <span className="text-textItemBlur text-[12px]">
          {t('text_edit_directly', 'Text · edit directly')}
          {draft.limits.visibleCharacters
            ? ` · ${t(
                'first_chars_show',
                'first {{count}} characters show before "more"',
                { count: draft.limits.visibleCharacters }
              )}`
            : ''}
        </span>
        <textarea
          value={draft.text}
          onChange={(e) => onChange({ ...draft, text: e.target.value })}
          rows={7}
          className="bg-newBgColorInner border border-newBorder rounded-[8px] p-[10px] leading-[1.5] outline-none resize-y"
        />
      </label>

      <div className="flex flex-col gap-[6px]">
        <span className="text-textItemBlur text-[12px]">
          {t('hashtags', 'Hashtags')} · {draft.hashtags.length} / {maxHashtags}
        </span>
        <div className="flex flex-wrap gap-[6px] items-center">
          {draft.hashtags.map((tag) => (
            <button
              key={tag}
              onClick={() =>
                onChange({
                  ...draft,
                  hashtags: draft.hashtags.filter((p) => p !== tag),
                })
              }
              aria-label={`${t('remove', 'Remove')} #${tag}`}
              className="rounded-full bg-btnPrimary/20 text-textColor px-[10px] py-[3px] text-[12px]"
            >
              #{tag} ×
            </button>
          ))}
          {draft.hashtags.length < maxHashtags && (
            <input
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addHashtag()}
              onBlur={addHashtag}
              placeholder={t('add_hashtag', '+ hashtag')}
              className="w-[110px] h-[26px] bg-transparent border border-dashed border-newSep rounded-full px-[10px] text-[12px] outline-none"
            />
          )}
        </div>
      </div>

      {!!draft.limits.tagsMaxTotalLength && (
        <label className="flex flex-col gap-[4px]">
          <span className="text-textItemBlur text-[12px]">
            {t('tags_comma', 'Tags · separate with commas')}
          </span>
          <input
            value={draft.tags.join(', ')}
            onChange={(e) =>
              onChange({
                ...draft,
                tags: e.target.value.split(',').map((p) => p.trimStart()),
              })
            }
            className="h-[40px] bg-newBgColorInner border border-newBorder rounded-[8px] px-[10px] outline-none"
          />
        </label>
      )}

      <div className="flex gap-[8px] bg-newBgColorInner border border-ai/50 rounded-[10px] p-[6px]">
        <input
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && callAi('refine')}
          aria-label={t('tell_ai_how', 'Tell AI how to change this')}
          placeholder={t(
            'tell_ai_placeholder',
            'Tell AI how to change this, e.g. "start with a question"'
          )}
          className="flex-1 min-w-0 bg-transparent px-[6px] outline-none"
        />
        <button
          onClick={() => callAi('refine')}
          className="h-[34px] px-[12px] rounded-[8px] bg-ai text-white font-[600] text-[12px]"
        >
          {t('apply', 'Apply')}
        </button>
      </div>
      <div className="flex items-center gap-[12px] flex-wrap">
        <label className="flex items-center gap-[8px] text-[12px] flex-1">
          <input
            type="checkbox"
            checked={saveAsRule}
            onChange={(e) => setSaveAsRule(e.target.checked)}
          />
          {t(
            'save_as_rule_for_platform',
            'Save the instruction as a rule for future posts on this platform'
          )}
        </label>
        <button
          onClick={() => callAi('regenerate')}
          className="h-[32px] px-[12px] rounded-[8px] bg-btnSimple text-btnText text-[12px]"
        >
          {t('regenerate', 'Regenerate')}
        </button>
      </div>
    </article>
  );
};
