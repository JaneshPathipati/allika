'use client';

import React, { FC, useCallback, useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import dayjs from 'dayjs';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';
import { newDayjs } from '@gitroom/frontend/components/layout/set.timezone';
import {
  Brief,
  Draft,
  Media,
  Research,
  Rule,
} from '@gitroom/frontend/components/upload-schedule/upload.types';
import {
  hashtagsInComment,
  isVideo,
  postText,
  toInputValue,
} from '@gitroom/frontend/components/upload-schedule/upload.helpers';
import {
  useAiRules,
  useProviderChoices,
} from '@gitroom/frontend/components/upload-schedule/upload.hooks';
import { Channel } from '@gitroom/frontend/components/upload-schedule/step.brief';

export type Timing = {
  mode: 'same' | 'best';
  same: dayjs.Dayjs;
  // each channel's own time in "best" mode
  best: Record<string, dayjs.Dayjs>;
  needsApproval: boolean;
};

// Writes a draft's change through the AI and logs it
export const useCaptionAi = () => {
  const fetch = useFetch();
  return useCallback(
    async (
      draft: Draft,
      path: 'refine' | 'regenerate',
      body: Record<string, any>
    ): Promise<Draft> => {
      const res = await fetch(`/captions/drafts/${draft.id}/${path}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        throw new Error('caption');
      }
      const updated = await res.json();
      return {
        ...draft,
        ...updated,
        choice: draft.choice,
        postType: draft.postType,
      };
    },
    []
  );
};

export const StepText: FC<{
  media: Media | null;
  brief: Brief;
  drafts: Draft[];
  setDraft: (draft: Draft) => void;
  channels: Channel[];
  timing: Timing;
  setTiming: (timing: Timing) => void;
  onEditBrief: () => void;
  onPreview: () => void;
  onSchedule: () => void;
  scheduling: boolean;
  research?: Research | null;
}> = (props) => {
  const t = useT();
  const toaster = useToaster();
  const fetch = useFetch();
  const callAi = useCaptionAi();
  const { data: rules, mutate: reloadRules } = useAiRules();
  const [instruction, setInstruction] = useState('');
  const [busyAll, setBusyAll] = useState(false);
  const { media, brief, drafts, timing, setTiming } = props;

  const globalRules = useMemo(
    () => (rules || []).filter((p) => !p.provider && p.status === 'active'),
    [rules]
  );

  const turnOff = useCallback(
    async (rule: Rule) => {
      await fetch(`/captions/rules/${rule.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'off' }),
      });
      reloadRules();
    },
    [reloadRules]
  );

  const regenerateAll = useCallback(async () => {
    setBusyAll(true);
    try {
      const updated = await Promise.all(
        drafts.map((draft) =>
          callAi(draft, 'regenerate', {
            instruction: instruction.trim() || undefined,
          })
        )
      );
      updated.forEach(props.setDraft);
    } catch (err) {
      toaster.show(
        t('caption_change_failed', 'Could not change the text, try again'),
        'warning'
      );
    } finally {
      setBusyAll(false);
    }
  }, [drafts, instruction, props.setDraft]);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex flex-col gap-[16px] p-[20px] overflow-auto flex-1">
        <div className="flex items-center gap-[14px] bg-newBgLineColor rounded-[12px] p-[12px]">
          {media &&
            (isVideo(media) ? (
              <video
                src={media.path}
                poster={media.thumbnail}
                preload="metadata"
                muted
                className="w-[36px] h-[56px] rounded-[6px] object-cover bg-newBgColorInner"
              />
            ) : (
              <img
                src={media.path}
                alt=""
                className="w-[36px] h-[56px] rounded-[6px] object-cover"
              />
            ))}
          <div className="flex-1 min-w-0 text-[13px]">
            <div className="font-[600] truncate">
              {media
                ? media.name || media.path.split('/').pop()
                : t('no_media', 'Text only')}
            </div>
            <div className="text-textItemBlur truncate">
              {t('brief', 'Brief')}:{' '}
              {[brief.brief, brief.niche, brief.language, brief.tone]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>
          <button
            onClick={props.onEditBrief}
            className="h-[36px] px-[14px] rounded-[8px] bg-btnSimple text-btnText text-[13px] font-[600]"
          >
            {t('edit_brief', 'Edit brief')}
          </button>
        </div>

        {props.research && <ResearchPanel research={props.research} />}

        <div className="rounded-[12px] border border-ai/40 bg-ai/5 p-[14px] flex flex-col gap-[10px]">
          <div className="text-[14px]">
            <b>{t('instructions_for_all', 'Instructions for all platforms')}</b>{' '}
            <span className="text-textItemBlur text-[12px]">
              {t(
                'instructions_for_all_hint',
                'Tell the AI how you want every text written, then regenerate'
              )}
            </span>
          </div>
          <div className="flex gap-[8px] bg-newBgColorInner border border-newTableBorder rounded-[10px] p-[6px]">
            <input
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              aria-label={t(
                'instructions_for_all',
                'Instructions for all platforms'
              )}
              placeholder={t(
                'instructions_for_all_placeholder',
                'e.g. Keep emojis to 2 per caption'
              )}
              className="flex-1 min-w-0 bg-transparent px-[6px] text-[13px] outline-none"
            />
            <button
              onClick={regenerateAll}
              disabled={busyAll}
              className="h-[34px] px-[14px] rounded-[8px] bg-ai text-white font-[600] text-[12px] disabled:opacity-60"
            >
              {busyAll
                ? t('writing', 'Writing…')
                : t('regenerate_all', 'Regenerate all')}
            </button>
          </div>
          {globalRules.length > 0 && (
            <div className="flex flex-wrap gap-[6px] items-center text-[12px]">
              <span className="text-textItemBlur">
                {t('saved_rules', 'Saved rules')}:
              </span>
              {globalRules.map((rule) => (
                <RuleChip key={rule.id} rule={rule} onRemove={turnOff} />
              ))}
            </div>
          )}
        </div>

        <div
          className={clsx(
            'grid grid-cols-2 mobile:grid-cols-1 gap-[16px]',
            busyAll && 'opacity-60 pointer-events-none'
          )}
        >
          {drafts.map((draft) => (
            <DraftCard
              key={draft.id}
              draft={draft}
              brief={brief}
              channel={props.channels.find((p) => p.id === draft.integrationId)}
              rules={(rules || []).filter(
                (p) => p.provider === draft.provider && p.status === 'active'
              )}
              onRuleRemove={turnOff}
              onRulesChange={() => reloadRules()}
              onChange={props.setDraft}
              callAi={callAi}
            />
          ))}
          <WhenToPost
            drafts={drafts}
            channels={props.channels}
            timing={timing}
            setTiming={setTiming}
          />
        </div>
      </div>
      <div className="flex gap-[12px] items-center border-t border-newTableBorder px-[20px] py-[14px] sticky bottom-0 bg-newBgColorInner z-[1]">
        <button
          onClick={props.onEditBrief}
          className="h-[44px] px-[18px] rounded-[8px] bg-btnSimple text-btnText font-[600]"
        >
          ← {t('back', 'Back')}
        </button>
        <div className="flex-1" />
        <button
          onClick={props.onPreview}
          className="h-[44px] px-[18px] rounded-[8px] bg-btnSimple text-btnText font-[600]"
        >
          {t('preview_all', 'Preview all')} →
        </button>
        <button
          onClick={props.onSchedule}
          disabled={props.scheduling}
          className="h-[44px] px-[22px] rounded-[8px] bg-btnPrimary text-white font-[600] disabled:opacity-60"
        >
          {props.scheduling
            ? t('scheduling', 'Scheduling…')
            : t('schedule', 'Schedule')}
        </button>
      </div>
    </div>
  );
};

// What the research agent found and gave the writer, folded by default
const ResearchPanel: FC<{ research: Research }> = ({ research }) => {
  const t = useT();
  const sources = [
    research.sources.web ? t('research_source_web', 'web search') : '',
    research.sources.youtube ? t('research_source_youtube', 'YouTube') : '',
    research.sources.ownPosts
      ? t('research_source_own', 'your past posts')
      : '',
  ].filter(Boolean);
  return (
    <details className="rounded-[12px] border border-newTableBorder bg-newBgLineColor p-[14px] text-[13px]">
      <summary className="cursor-pointer select-none">
        <b>{t('research_title', 'What the AI researched')}</b>{' '}
        <span className="text-textItemBlur text-[12px]">
          {t('research_from', 'from')} {sources.join(', ')}
        </span>
      </summary>
      <div className="flex flex-col gap-[12px] mt-[12px]">
        {research.hashtags.length > 0 && (
          <div className="flex flex-col gap-[6px]">
            <div className="text-textItemBlur text-[12px]">
              {t('research_hashtags', 'Hashtag ideas, best first')}
            </div>
            <div className="flex flex-wrap gap-[6px]">
              {research.hashtags.map((p) => (
                <span
                  key={p.tag}
                  title={p.reason}
                  className="px-[8px] py-[3px] rounded-[6px] bg-newBgColorInner border border-newTableBorder"
                >
                  #{p.tag}{' '}
                  <span className="text-textItemBlur">
                    {Math.round(p.score * 100)}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
        {research.hooks.length > 0 && (
          <div className="flex flex-col gap-[4px]">
            <div className="text-textItemBlur text-[12px]">
              {t('research_hooks', 'Hooks that work now')}
            </div>
            {research.hooks.map((p) => (
              <div key={p}>· {p}</div>
            ))}
          </div>
        )}
        {research.angles.length > 0 && (
          <div className="flex flex-col gap-[4px]">
            <div className="text-textItemBlur text-[12px]">
              {t('research_angles', 'Timely angles')}
            </div>
            {research.angles.map((p) => (
              <div key={p}>· {p}</div>
            ))}
          </div>
        )}
        {research.warnings.length > 0 && (
          <div className="flex flex-col gap-[4px] text-amber-400">
            <div className="text-[12px]">{t('research_avoid', 'Avoid')}</div>
            {research.warnings.map((p) => (
              <div key={p}>· {p}</div>
            ))}
          </div>
        )}
      </div>
    </details>
  );
};

export const RuleChip: FC<{ rule: Rule; onRemove: (rule: Rule) => void }> = ({
  rule,
  onRemove,
}) => {
  const t = useT();
  return (
    <button
      onClick={() => onRemove(rule)}
      title={t('turn_off_rule', 'Stop using this rule')}
      className="rounded-full bg-ai/15 text-textColor px-[10px] py-[2px]"
    >
      {rule.text} ×
    </button>
  );
};

// How full a field is: green within, amber near the limit, red over it
const countClass = (count: number, limit: number) =>
  count > limit
    ? 'text-red-400'
    : count > limit * 0.9
    ? 'text-orange-300'
    : 'text-green-400';

const DraftCard: FC<{
  draft: Draft;
  brief: Brief;
  channel?: Channel;
  rules: Rule[];
  onRuleRemove: (rule: Rule) => void;
  onRulesChange: () => void;
  onChange: (draft: Draft) => void;
  callAi: ReturnType<typeof useCaptionAi>;
}> = ({
  draft,
  brief,
  channel,
  rules,
  onRuleRemove,
  onRulesChange,
  onChange,
  callAi,
}) => {
  const toaster = useToaster();
  const t = useT();
  const [instruction, setInstruction] = useState('');
  const [saveAsRule, setSaveAsRule] = useState(false);
  const [newTag, setNewTag] = useState('');
  const [busy, setBusy] = useState(false);
  const { limits } = draft;
  const platform = limits.name.split(' (')[0];
  const { data: choices } = useProviderChoices(
    draft.integrationId,
    limits.requiredChoice?.function
  );

  const length = postText(draft, brief.hashtagsInComment).length;
  const maxHashtags = limits.maxHashtags ?? 5;
  const inComment = hashtagsInComment(draft, brief.hashtagsInComment);
  const titleLength = (draft.title || '').length;
  const allFit =
    length <= limits.maxLength &&
    (!limits.titleMaxLength ||
      (titleLength > 0 && titleLength <= limits.titleMaxLength));

  const run = useCallback(
    async (path: 'refine' | 'regenerate') => {
      if (path === 'refine' && instruction.trim().length < 2) {
        return;
      }
      setBusy(true);
      try {
        onChange(
          await callAi(
            draft,
            path,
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
          )
        );
        setInstruction('');
        if (saveAsRule) {
          toaster.show(
            t('rule_saved', 'Saved as a rule for this platform'),
            'success'
          );
          setSaveAsRule(false);
          onRulesChange();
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
    [draft, instruction, saveAsRule, onChange]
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
        <b className="flex-1 text-[14px] truncate">
          {platform} · {channel?.name}
        </b>
        {limits.titleMaxLength ? (
          <span className={allFit ? 'text-green-400' : 'text-orange-300'}>
            {allFit
              ? t('all_fields_fit', 'All fields fit')
              : t('check_fields', 'Check the fields')}
          </span>
        ) : (
          <span className={countClass(length, limits.maxLength)}>
            {length.toLocaleString()} / {limits.maxLength.toLocaleString()}
          </span>
        )}
      </div>

      {!!limits.titleMaxLength && (
        <label className="flex flex-col gap-[4px]">
          <span className="text-textItemBlur text-[12px]">
            {t('title', 'Title')} ·{' '}
            <span className={countClass(titleLength, limits.titleMaxLength)}>
              {titleLength} / {limits.titleMaxLength}
            </span>
          </span>
          <input
            value={draft.title || ''}
            onChange={(e) => onChange({ ...draft, title: e.target.value })}
            className="h-[40px] bg-newBgColorInner border border-newTableBorder rounded-[8px] px-[10px] font-[600] outline-none"
          />
        </label>
      )}

      <label className="flex flex-col gap-[4px]">
        <span className="text-textItemBlur text-[12px]">
          {limits.titleMaxLength
            ? `${t(
                'description',
                'Description'
              )} · ${length.toLocaleString()} / ${limits.maxLength.toLocaleString()}`
            : t('caption_click_to_edit', 'Caption · click to edit directly')}
          {limits.visibleCharacters
            ? ` · ${t(
                'first_chars_show',
                'first {{count}} characters show before "more"',
                {
                  count: limits.visibleCharacters,
                }
              )}`
            : ''}
        </span>
        <textarea
          value={draft.text}
          onChange={(e) => onChange({ ...draft, text: e.target.value })}
          rows={7}
          className="bg-newBgColorInner border border-newTableBorder rounded-[8px] p-[10px] leading-[1.5] outline-none resize-y"
        />
      </label>

      {maxHashtags > 0 && (
        <div className="flex flex-col gap-[6px]">
          <span className="text-textItemBlur text-[12px]">
            {t('hashtags', 'Hashtags')}
            {inComment
              ? ` → ${t('first_comment', 'first comment')}`
              : ''} · {draft.hashtags.length} / {maxHashtags} {t('max', 'max')}{' '}
            · {t('hashtags_hint', 'click × to remove, + to add')}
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
                className="rounded-full bg-btnPrimary/25 text-textColor px-[10px] py-[3px] text-[12px]"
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
                aria-label={t('add_hashtag_label', 'Add a hashtag')}
                placeholder={t('add_hashtag', '+ hashtag')}
                className="w-[110px] h-[26px] bg-transparent border border-dashed border-newTableBorder rounded-full px-[10px] text-[12px] outline-none"
              />
            )}
          </div>
        </div>
      )}

      {!!limits.tagsMaxTotalLength && (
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
            className="h-[40px] bg-newBgColorInner border border-newTableBorder rounded-[8px] px-[10px] outline-none"
          />
        </label>
      )}

      {limits.postTypes && (
        <label className="flex flex-col gap-[4px]">
          <span className="text-textItemBlur text-[12px]">
            {limits.postTypes.label || t('post_type', 'Post type')}
          </span>
          <select
            value={draft.postType || limits.postTypes.options[0]?.value}
            onChange={(e) => onChange({ ...draft, postType: e.target.value })}
            className="h-[40px] bg-newBgColorInner border border-newTableBorder rounded-[8px] px-[10px] outline-none"
          >
            {limits.postTypes.options.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
      )}

      {limits.requiredChoice && (
        <label className="flex flex-col gap-[4px]">
          <span className="text-textItemBlur text-[12px]">
            {limits.requiredChoice.label}
          </span>
          <select
            value={draft.choice || ''}
            onChange={(e) => onChange({ ...draft, choice: e.target.value })}
            className="h-[40px] bg-newBgColorInner border border-newTableBorder rounded-[8px] px-[10px] outline-none"
          >
            <option value="">{t('choose', 'Choose…')}</option>
            {(choices || []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="flex gap-[8px] bg-newBgColorInner border border-newTableBorder rounded-[10px] p-[6px]">
        <input
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && run('refine')}
          aria-label={t('tell_ai_how', 'Tell AI how to change this')}
          placeholder={t(
            'tell_ai_placeholder',
            'Tell AI how to change this, e.g. "start with a question"'
          )}
          className="flex-1 min-w-0 bg-transparent px-[6px] outline-none"
        />
        <button
          onClick={() => run('refine')}
          className="h-[34px] px-[12px] rounded-[8px] bg-ai text-white font-[600] text-[12px]"
        >
          {t('apply', 'Apply')}
        </button>
      </div>
      {rules.length > 0 && (
        <div className="flex flex-wrap gap-[6px] items-center text-[12px]">
          <span className="text-textItemBlur">
            {t('rules_for_platform', 'Rules for {{platform}}', { platform })}:
          </span>
          {rules.map((rule) => (
            <RuleChip key={rule.id} rule={rule} onRemove={onRuleRemove} />
          ))}
        </div>
      )}
      <div className="flex items-center gap-[12px] flex-wrap">
        <label className="flex items-center gap-[8px] text-[12px] flex-1">
          <input
            type="checkbox"
            checked={saveAsRule}
            onChange={(e) => setSaveAsRule(e.target.checked)}
          />
          {t(
            'save_as_rule_for',
            'Save as a rule for future {{platform}} captions',
            {
              platform,
            }
          )}
        </label>
        <button
          onClick={() => run('regenerate')}
          className="h-[32px] px-[12px] rounded-[8px] bg-btnSimple text-btnText text-[12px]"
        >
          {t('regenerate', 'Regenerate')}
        </button>
      </div>
    </article>
  );
};

const WhenToPost: FC<{
  drafts: Draft[];
  channels: Channel[];
  timing: Timing;
  setTiming: (timing: Timing) => void;
}> = ({ drafts, channels, timing, setTiming }) => {
  const t = useT();
  const inputClass =
    'h-[34px] bg-newBgColorInner border border-newTableBorder rounded-[8px] px-[8px] text-[13px] outline-none';
  return (
    <div className="bg-newBgLineColor rounded-[12px] p-[16px] flex flex-col gap-[12px] text-[13px]">
      <b className="text-[14px]">{t('when_to_post', 'When to post')}</b>
      <label className="flex items-center gap-[8px] flex-wrap">
        <input
          type="radio"
          name="when-to-post"
          checked={timing.mode === 'same'}
          onChange={() => setTiming({ ...timing, mode: 'same' })}
        />
        {t('same_time_for_all', 'Same time for all')}
        <DateTimeInput
          value={timing.same}
          onChange={(date) =>
            setTiming({
              ...timing,
              mode: 'same',
              same: date,
            })
          }
          label={t('post_time', 'Post time')}
          className={inputClass}
        />
      </label>
      <label className="flex items-center gap-[8px]">
        <input
          type="radio"
          name="when-to-post"
          checked={timing.mode === 'best'}
          onChange={() => setTiming({ ...timing, mode: 'best' })}
        />
        {t('each_at_best_time', 'Each platform at its best time')}
      </label>
      {timing.mode === 'best' && (
        <div className="flex flex-col gap-[6px] ps-[24px]">
          {drafts.map((draft) => (
            <div key={draft.id} className="flex items-center gap-[8px]">
              <PlatformIcon identifier={draft.provider} size={18} />
              <span className="flex-1 truncate">
                {channels.find((p) => p.id === draft.integrationId)?.name}
              </span>
              <DateTimeInput
                value={timing.best[draft.integrationId] || timing.same}
                onChange={(date) =>
                  setTiming({
                    ...timing,
                    best: {
                      ...timing.best,
                      [draft.integrationId]: date,
                    },
                  })
                }
                label={t('post_time', 'Post time')}
                className={inputClass}
              />
            </div>
          ))}
          <span className="text-[11px] text-textItemBlur">
            {t(
              'best_time_source',
              'Times come from each platform’s usual peak hours until your own results show better ones'
            )}
          </span>
        </div>
      )}
      <label className="flex items-center gap-[8px]">
        <input
          type="checkbox"
          checked={timing.needsApproval}
          onChange={(e) =>
            setTiming({ ...timing, needsApproval: e.target.checked })
          }
        />
        {t('send_for_approval', 'Send for approval before posting')}
      </label>
    </div>
  );
};

// A date and time field that keeps what is being typed and saves only a
// whole date: typing a year digit by digit would otherwise jump to year 2
const DateTimeInput: FC<{
  value: dayjs.Dayjs;
  onChange: (date: dayjs.Dayjs) => void;
  label: string;
  className: string;
}> = ({ value, onChange, label, className }) => {
  const [text, setText] = useState(toInputValue(value));
  useEffect(() => {
    setText(toInputValue(value));
  }, [value.valueOf()]);
  return (
    <input
      type="datetime-local"
      // from now on: later today included, passed times greyed out
      min={toInputValue(newDayjs())}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const date = e.target.value ? newDayjs(e.target.value) : null;
        if (date?.isValid() && date.year() >= 2000 && date.year() <= 2100) {
          onChange(date);
        }
      }}
      aria-label={label}
      className={className}
    />
  );
};
