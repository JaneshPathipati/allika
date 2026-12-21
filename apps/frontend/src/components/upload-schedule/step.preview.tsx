'use client';

import React, { FC, useCallback, useMemo, useState } from 'react';
import clsx from 'clsx';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';
import {
  Brief,
  Draft,
  Media,
  MediaInfo,
} from '@gitroom/frontend/components/upload-schedule/upload.types';
import {
  hashtagLine,
  hashtagsInComment,
  isVideo,
  postText,
} from '@gitroom/frontend/components/upload-schedule/upload.helpers';
import { Channel } from '@gitroom/frontend/components/upload-schedule/step.brief';
import { useCaptionAi } from '@gitroom/frontend/components/upload-schedule/step.text';
import { feedPreviewFor } from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.previews';
import {
  BrowserFrame,
  PhoneFrame,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.parts';
import {
  FeedCheck,
  FeedPost,
  FeedView,
} from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.types';

type Device = 'laptop' | 'phone' | 'side';

type PreviewProps = {
  media: Media | null;
  info: MediaInfo;
  brief: Brief;
  drafts: Draft[];
  setDraft: (draft: Draft) => void;
  channels: Channel[];
  onBack: () => void;
  onSchedule: () => void;
  scheduling: boolean;
};

// The post as the channel will show it, for its provider's preview
const toFeedPost = (
  draft: Draft,
  brief: Brief,
  media: Media | null,
  info: MediaInfo,
  channel: Channel | undefined,
  dark: boolean
): FeedPost => ({
  text: postText(draft, brief.hashtagsInComment),
  title: draft.title || undefined,
  hashtags: draft.hashtags,
  firstComment: hashtagsInComment(draft, brief.hashtagsInComment)
    ? hashtagLine(draft)
    : undefined,
  media: media
    ? {
        path: media.path,
        thumbnail: media.thumbnail,
        video: isVideo(media),
        width: info.width,
        height: info.height,
        seconds: info.seconds,
      }
    : null,
  account: { name: channel?.name || '', picture: channel?.picture },
  dark,
  limits: draft.limits,
});

const CheckLine: FC<{ check: FeedCheck }> = ({ check }) => (
  <div
    className={clsx(
      'rounded-[6px] border px-[8px] py-[5px] text-[11px]',
      check.ok
        ? 'border-green-500/30 bg-green-500/10 text-green-400'
        : 'border-orange-400/30 bg-orange-400/10 text-orange-300'
    )}
  >
    {check.ok ? '' : '! '}
    {check.text}
  </div>
);

// The first problem, or "Looks good" when there is none
const Summary: FC<{ checks: FeedCheck[] }> = ({ checks }) => {
  const t = useT();
  const problem = checks.find((p) => !p.ok);
  return (
    <CheckLine
      check={
        problem ||
        checks[0] || { ok: true, text: t('looks_good', 'Looks good') }
      }
    />
  );
};

const Toggle: FC<{
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: any) => void;
}> = ({ options, value, onChange }) => (
  <div className="flex rounded-[8px] bg-newBgLineColor p-[3px] text-[12px]">
    {options.map((p) => (
      <button
        key={p.value}
        onClick={() => onChange(p.value)}
        aria-pressed={p.value === value}
        className={clsx(
          'h-[28px] px-[12px] rounded-[6px]',
          p.value === value
            ? 'bg-btnPrimary text-white font-[600]'
            : 'text-textItemBlur'
        )}
      >
        {p.label}
      </button>
    ))}
  </div>
);

const FullScreenButton: FC<{ onClick: () => void }> = ({ onClick }) => {
  const t = useT();
  return (
    <button
      onClick={onClick}
      className="h-[26px] px-[8px] rounded-[6px] bg-btnSimple text-btnText text-[11px]"
    >
      ⤢ {t('full_screen', 'Full screen')}
    </button>
  );
};

// Step 3: every channel's post as its platform shows it, on the web and on
// phones, with checks; one channel full screen to fix its text
export const StepPreview: FC<PreviewProps> = (props) => {
  const t = useT();
  const { media, info, brief, drafts, channels } = props;
  const [device, setDevice] = useState<Device>('laptop');
  const [dark, setDark] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);

  const items = useMemo(
    () =>
      drafts.map((draft) => {
        const preview = feedPreviewFor(draft.provider);
        const post = toFeedPost(
          draft,
          brief,
          media,
          info,
          channels.find((p) => p.id === draft.integrationId),
          dark
        );
        return { draft, preview, post };
      }),
    [drafts, brief, media, info, channels, dark]
  );

  if (focus) {
    return (
      <FocusView
        {...props}
        dark={dark}
        draftId={focus}
        setDraftId={setFocus}
        onClose={() => setFocus(null)}
      />
    );
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex gap-[10px] justify-end px-[20px] pt-[14px]">
        <Toggle
          value={device}
          onChange={setDevice}
          options={[
            { value: 'laptop', label: t('laptop', 'Laptop') },
            { value: 'phone', label: t('phone', 'Phone') },
            { value: 'side', label: t('side_by_side', 'Side by side') },
          ]}
        />
        <Toggle
          value={dark ? 'dark' : 'light'}
          onChange={(value) => setDark(value === 'dark')}
          options={[
            { value: 'light', label: t('light_feed', 'Light feed') },
            { value: 'dark', label: t('dark_feed', 'Dark feed') },
          ]}
        />
      </div>
      <div
        className={clsx(
          'grid gap-[18px] p-[20px] overflow-auto flex-1 content-start',
          device === 'laptop' &&
            'grid-cols-3 tablet:grid-cols-2 mobile:grid-cols-1',
          device === 'phone' &&
            'grid-cols-[repeat(auto-fill,minmax(210px,1fr))]',
          device === 'side' && 'grid-cols-2 mobile:grid-cols-1'
        )}
      >
        {items.map(({ draft, preview, post }) => {
          const view: FeedView = device === 'phone' ? 'phone' : 'web';
          const checks =
            device === 'side'
              ? [
                  ...preview.checks(post, 'web', t),
                  ...preview.checks(post, 'phone', t),
                ]
              : preview.checks(post, view, t);
          return (
            <div key={draft.id} className="flex flex-col gap-[8px] min-w-0">
              <div className="flex items-center gap-[8px]">
                <PlatformIcon identifier={draft.provider} size={18} />
                <b className="flex-1 text-[13px] truncate">
                  {device === 'side'
                    ? channels.find((p) => p.id === draft.integrationId)?.name
                    : preview.label(view, post, t)}
                </b>
                <FullScreenButton onClick={() => setFocus(draft.id)} />
              </div>
              <button
                onClick={() => setFocus(draft.id)}
                title={t('edit_this_text', 'Edit this text')}
                className="text-start"
              >
                {device === 'laptop' && (
                  <BrowserFrame dark={dark}>
                    <preview.Web post={post} />
                  </BrowserFrame>
                )}
                {device === 'phone' && (
                  <PhoneFrame dark={dark}>
                    <preview.Phone post={post} />
                  </PhoneFrame>
                )}
                {device === 'side' && (
                  <div className="flex gap-[10px] items-start">
                    <div className="flex-1 min-w-0 flex flex-col gap-[4px]">
                      <span className="text-[11px] text-textItemBlur">
                        {t('web', 'Web')}
                      </span>
                      <BrowserFrame dark={dark}>
                        <preview.Web post={post} />
                      </BrowserFrame>
                    </div>
                    <div className="flex flex-col gap-[4px]">
                      <span className="text-[11px] text-textItemBlur">
                        {t('phone', 'Phone')}
                      </span>
                      <PhoneFrame dark={dark}>
                        <preview.Phone post={post} />
                      </PhoneFrame>
                    </div>
                  </div>
                )}
              </button>
              {device === 'side' ? (
                <Summary checks={checks} />
              ) : (
                checks
                  .filter((p, i) => !p.ok || i === 0)
                  .map((check) => <CheckLine key={check.text} check={check} />)
              )}
            </div>
          );
        })}
        {device === 'laptop' && <ChecksPanel items={items} />}
      </div>
      <div className="flex gap-[12px] items-center border-t border-newTableBorder px-[20px] py-[14px] sticky bottom-0 bg-newBgColorInner z-[1]">
        <button
          onClick={props.onBack}
          className="h-[44px] px-[18px] rounded-[8px] bg-btnSimple text-btnText font-[600]"
        >
          ← {t('edit_text', 'Edit text')}
        </button>
        <span className="flex-1 text-center text-[12px] text-textItemBlur">
          {device !== 'laptop'
            ? t(
                'phone_frames_approximate',
                'Phone frames are approximate: the real app can differ slightly by device'
              )
            : ''}
        </span>
        <button
          onClick={props.onSchedule}
          disabled={props.scheduling}
          className="h-[44px] px-[22px] rounded-[8px] bg-btnPrimary text-white font-[600] disabled:opacity-60"
        >
          {props.scheduling
            ? t('scheduling', 'Scheduling…')
            : device === 'side'
            ? t('schedule', 'Schedule')
            : t('add_to_calendar', 'Add to calendar')}
        </button>
      </div>
    </div>
  );
};

const ChecksPanel: FC<{
  items: {
    draft: Draft;
    preview: ReturnType<typeof feedPreviewFor>;
    post: FeedPost;
  }[];
}> = ({ items }) => {
  const t = useT();
  const problems = items.flatMap(({ preview, post }) =>
    [...preview.checks(post, 'web', t), ...preview.checks(post, 'phone', t)]
      .filter((p) => !p.ok)
      .map((p) => ({
        ...p,
        channel: preview.label('web', post, t).split(' · ')[0],
      }))
  );
  const unique = problems.filter(
    (p, i) =>
      problems.findIndex(
        (o) => o.text === p.text && o.channel === p.channel
      ) === i
  );
  const allFit = items.every(
    ({ post }) => post.text.length <= post.limits.maxLength
  );
  return (
    <div className="bg-newBgLineColor rounded-[12px] p-[14px] flex flex-col gap-[6px] text-[12px] self-start">
      <b className="text-[14px]">
        {t('checks_before_scheduling', 'Checks before scheduling')}
      </b>
      {allFit && (
        <span className="text-green-400">
          ✓ {t('all_captions_within_limits', 'All captions within limits')}
        </span>
      )}
      {unique.map((p) => (
        <span key={p.channel + p.text} className="text-orange-300">
          ! {p.channel}: {p.text}
        </span>
      ))}
      {!unique.length && (
        <span className="text-green-400">
          ✓ {t('no_problems_found', 'No problems found')}
        </span>
      )}
      <span className="text-textItemBlur text-[11px]">
        {t(
          'click_preview_to_edit',
          'Click any preview to edit that platform’s text.'
        )}
      </span>
    </div>
  );
};

// One channel, large, with its text to edit on the right
const FocusView: FC<
  PreviewProps & {
    dark: boolean;
    draftId: string;
    setDraftId: (id: string) => void;
    onClose: () => void;
  }
> = (props) => {
  const t = useT();
  const toaster = useToaster();
  const callAi = useCaptionAi();
  const { drafts, draftId, brief, media, info, channels, dark } = props;
  const [view, setView] = useState<FeedView>('phone');
  const [instruction, setInstruction] = useState('');
  const [busy, setBusy] = useState(false);
  const draft = drafts.find((p) => p.id === draftId) || drafts[0];
  const preview = feedPreviewFor(draft.provider);
  const post = toFeedPost(
    draft,
    brief,
    media,
    info,
    channels.find((p) => p.id === draft.integrationId),
    dark
  );
  const checks = preview.checks(post, view, t);

  const apply = useCallback(async () => {
    if (instruction.trim().length < 2) {
      return;
    }
    setBusy(true);
    try {
      props.setDraft(
        await callAi(draft, 'refine', {
          title: draft.title || '',
          text: draft.text,
          hashtags: draft.hashtags,
          tags: draft.tags,
          instruction,
          saveAsRule: false,
        })
      );
      setInstruction('');
    } catch (err) {
      toaster.show(
        t('caption_change_failed', 'Could not change the text, try again'),
        'warning'
      );
    } finally {
      setBusy(false);
    }
  }, [draft, instruction]);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex items-center gap-[12px] px-[20px] pt-[14px]">
        <button
          onClick={props.onClose}
          className="h-[32px] px-[12px] rounded-[8px] bg-btnSimple text-btnText text-[12px] font-[600]"
        >
          ← {t('all_platforms', 'All platforms')}
        </button>
        <b className="flex-1 text-[16px]">
          {preview.label(view, post, t)} ·{' '}
          {view === 'phone' ? t('phone', 'Phone') : t('web', 'Web')}
        </b>
        <Toggle
          value={view}
          onChange={setView}
          options={[
            { value: 'phone', label: t('phone', 'Phone') },
            { value: 'web', label: t('web', 'Web') },
          ]}
        />
      </div>
      <div className="flex gap-[8px] flex-wrap px-[20px] py-[12px] border-b border-newTableBorder">
        {drafts.map((p) => (
          <button
            key={p.id}
            onClick={() => props.setDraftId(p.id)}
            aria-pressed={p.id === draft.id}
            className={clsx(
              'h-[32px] px-[10px] rounded-[8px] flex items-center gap-[6px] text-[12px]',
              p.id === draft.id
                ? 'bg-btnPrimary text-white'
                : 'bg-btnSimple text-btnText'
            )}
          >
            <PlatformIcon identifier={p.provider} size={16} />
            {channels.find((c) => c.id === p.integrationId)?.name}
          </button>
        ))}
      </div>
      <div className="flex flex-1 min-h-0 mobile:flex-col">
        <div className="flex-1 flex items-center justify-center p-[20px] overflow-auto">
          {view === 'phone' ? (
            <div className="scale-[1.3] origin-center my-[60px]">
              <PhoneFrame dark={dark}>
                <preview.Phone post={post} />
              </PhoneFrame>
            </div>
          ) : (
            <div className="w-full max-w-[560px]">
              <BrowserFrame dark={dark}>
                <preview.Web post={post} />
              </BrowserFrame>
            </div>
          )}
        </div>
        <div className="w-[340px] mobile:w-full border-s border-newTableBorder p-[16px] flex flex-col gap-[10px] overflow-auto">
          <b className="text-[14px]">
            {t('fix_it_right_here', 'Fix it right here')}
          </b>
          {!!draft.limits.titleMaxLength && (
            <input
              value={draft.title || ''}
              onChange={(e) =>
                props.setDraft({ ...draft, title: e.target.value })
              }
              aria-label={t('title', 'Title')}
              className="h-[38px] bg-newBgLineColor border border-newTableBorder rounded-[8px] px-[10px] text-[13px] font-[600] outline-none"
            />
          )}
          <textarea
            value={draft.text}
            onChange={(e) => props.setDraft({ ...draft, text: e.target.value })}
            rows={9}
            aria-label={t('caption', 'Caption')}
            className={clsx(
              'bg-newBgLineColor border border-newTableBorder rounded-[8px] p-[10px] text-[13px] leading-[1.5] outline-none resize-y',
              busy && 'opacity-60'
            )}
          />
          <div className="flex gap-[8px] bg-newBgLineColor border border-newTableBorder rounded-[10px] p-[6px]">
            <input
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && apply()}
              aria-label={t('tell_ai_how', 'Tell AI how to change this')}
              placeholder={t(
                'tell_ai_how_short',
                'Tell AI how to change this…'
              )}
              className="flex-1 min-w-0 bg-transparent px-[6px] text-[13px] outline-none"
            />
            <button
              onClick={apply}
              disabled={busy}
              className="h-[32px] px-[12px] rounded-[8px] bg-ai text-white font-[600] text-[12px] disabled:opacity-60"
            >
              {busy ? t('writing', 'Writing…') : t('apply', 'Apply')}
            </button>
          </div>
          <b className="text-[13px] mt-[6px]">{t('checks', 'Checks')}</b>
          {checks.map((check) => (
            <CheckLine key={check.text} check={check} />
          ))}
        </div>
      </div>
    </div>
  );
};
