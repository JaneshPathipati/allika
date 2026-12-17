'use client';

import React, { FC, useCallback, useMemo, useState } from 'react';
import clsx from 'clsx';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  useAiRules,
  useCaptionLimits,
} from '@gitroom/frontend/components/upload-schedule/upload.hooks';
import { Rule } from '@gitroom/frontend/components/upload-schedule/upload.types';

const FIELDS = ['text', 'title', 'hashtags', 'tags'];
const inputClass =
  'h-[36px] bg-newBgLineColor border border-newTableBorder rounded-[8px] px-[10px] text-[13px] outline-none focus:border-btnPrimary';

// Settings → AI rules: every rule the writer follows, where it came from,
// and the ones the AI suggests from the user's edits
export const AiRulesComponent: FC = () => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const { data: rules, mutate, isLoading } = useAiRules();
  const { data: limits } = useCaptionLimits();
  const [learning, setLearning] = useState(false);

  // provider identifier → platform name, from the connected channels
  const platforms = useMemo(() => {
    const map: Record<string, string> = {};
    Object.values(limits || {}).forEach((p) => {
      map[p.identifier] = p.name.split(' (')[0];
    });
    return map;
  }, [limits]);

  const call = useCallback(
    async (path: string, method: string, body?: object) => {
      const res = await fetch(path, {
        method,
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      if (!res.ok) {
        toaster.show(
          t('rule_not_saved', 'Could not save the change'),
          'warning'
        );
      }
      await mutate();
    },
    [mutate]
  );

  const learnNow = useCallback(async () => {
    setLearning(true);
    await fetch('/captions/learn', { method: 'POST' });
    toaster.show(
      t(
        'learning_started',
        'Looking at your recent edits. New suggestions appear here in a minute.'
      ),
      'success'
    );
    setTimeout(() => {
      mutate();
      setLearning(false);
    }, 20000);
  }, [mutate]);

  const suggested = (rules || []).filter((p) => p.status === 'suggested');
  const inUse = (rules || []).filter((p) => p.status !== 'suggested');

  return (
    <div className="flex flex-col gap-[20px]">
      <div className="flex items-start gap-[12px]">
        <div className="flex-1">
          <h3 className="text-[18px] font-[600]">
            {t('ai_rules', 'AI rules')}
          </h3>
          <p className="text-[13px] text-textItemBlur">
            {t(
              'ai_rules_intro',
              'The AI follows these when it writes. Rules you type apply at once; rules it learns from your edits wait for you to accept them.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={learnNow}
          disabled={learning}
          className="h-[36px] px-[14px] rounded-[8px] bg-btnSimple text-btnText text-[13px] font-[600] disabled:opacity-60"
        >
          {learning
            ? t('learning', 'Learning…')
            : t('learn_from_edits', 'Learn from my edits now')}
        </button>
      </div>

      <AddRule
        platforms={platforms}
        onAdd={(body) => call('/captions/rules', 'POST', body)}
      />

      {suggested.length > 0 && (
        <section className="flex flex-col gap-[8px]">
          <h4 className="text-[15px] font-[600]">
            {t('suggested_by_ai', 'Suggested from your edits')}
          </h4>
          {suggested
            .sort((a, b) => (b.evidence || 0) - (a.evidence || 0))
            .map((rule) => (
              <div
                key={rule.id}
                className="flex items-center gap-[12px] rounded-[10px] border border-ai/40 bg-ai/5 p-[12px]"
              >
                <div className="flex-1 min-w-0 flex flex-col gap-[4px]">
                  <span className="text-[14px]">{rule.text}</span>
                  <RuleMeta rule={rule} platforms={platforms} />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    call(`/captions/rules/${rule.id}/status`, 'PUT', {
                      status: 'active',
                    })
                  }
                  className="h-[32px] px-[12px] rounded-[8px] bg-btnPrimary text-white text-[12px] font-[600]"
                >
                  {t('accept', 'Accept')}
                </button>
                <button
                  type="button"
                  onClick={() => call(`/captions/rules/${rule.id}`, 'DELETE')}
                  className="h-[32px] px-[12px] rounded-[8px] bg-btnSimple text-btnText text-[12px]"
                >
                  {t('dismiss', 'Dismiss')}
                </button>
              </div>
            ))}
        </section>
      )}

      <section className="flex flex-col gap-[8px]">
        <h4 className="text-[15px] font-[600]">{t('rules', 'Rules')}</h4>
        {!isLoading && !inUse.length && (
          <p className="text-[13px] text-textItemBlur">
            {t(
              'no_rules_yet',
              'No rules yet. Add one above, or tick "Save as a rule" when you tell the AI how to change a text.'
            )}
          </p>
        )}
        {inUse.map((rule) => (
          <RuleRow
            key={rule.id}
            rule={rule}
            platforms={platforms}
            onToggle={() =>
              call(`/captions/rules/${rule.id}/status`, 'PUT', {
                status: rule.status === 'active' ? 'off' : 'active',
              })
            }
            onSave={(body) => call(`/captions/rules/${rule.id}`, 'PUT', body)}
            onDelete={() => call(`/captions/rules/${rule.id}`, 'DELETE')}
          />
        ))}
      </section>
    </div>
  );
};

const RuleMeta: FC<{ rule: Rule; platforms: Record<string, string> }> = ({
  rule,
  platforms,
}) => {
  const t = useT();
  const evidence = rule.evidence || 1;
  return (
    <div className="flex flex-wrap gap-[6px] text-[11px] text-textItemBlur">
      <Chip>
        {rule.source === 'learned'
          ? t('learned', 'Learned')
          : rule.source === 'insight'
          ? t('from_insights', 'From Insights')
          : t('typed', 'Typed')}
      </Chip>
      <Chip>
        {rule.provider
          ? platforms[rule.provider] || rule.provider
          : t('all_platforms', 'All platforms')}
      </Chip>
      <Chip>{rule.field || t('any_field', 'Any field')}</Chip>
      {rule.source === 'learned' && (
        <Chip highlight={evidence >= 3}>
          {evidence >= 3
            ? t('seen_in_3_posts', 'Seen in {{count}} posts', {
                count: evidence,
              })
            : t('seen_in_posts', 'Seen in {{count}} post(s)', {
                count: evidence,
              })}
        </Chip>
      )}
      {rule.niche && <Chip>{rule.niche}</Chip>}
    </div>
  );
};

const Chip: FC<{ children: React.ReactNode; highlight?: boolean }> = ({
  children,
  highlight,
}) => (
  <span
    className={clsx(
      'rounded-full px-[8px] py-[1px]',
      highlight ? 'bg-green-500/15 text-green-400' : 'bg-newBgLineColor'
    )}
  >
    {children}
  </span>
);

const ScopeSelects: FC<{
  platforms: Record<string, string>;
  provider: string;
  field: string;
  setProvider: (value: string) => void;
  setField: (value: string) => void;
}> = ({ platforms, provider, field, setProvider, setField }) => {
  const t = useT();
  return (
    <>
      <select
        value={provider}
        onChange={(e) => setProvider(e.target.value)}
        aria-label={t('platform', 'Platform')}
        className={inputClass}
      >
        <option value="">{t('all_platforms', 'All platforms')}</option>
        {Object.entries(platforms).map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      <select
        value={field}
        onChange={(e) => setField(e.target.value)}
        aria-label={t('field', 'Field')}
        className={inputClass}
      >
        <option value="">{t('any_field', 'Any field')}</option>
        {FIELDS.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>
    </>
  );
};

const AddRule: FC<{
  platforms: Record<string, string>;
  onAdd: (body: {
    text: string;
    provider?: string;
    field?: string;
  }) => Promise<void>;
}> = ({ platforms, onAdd }) => {
  const t = useT();
  const [text, setText] = useState('');
  const [provider, setProvider] = useState('');
  const [field, setField] = useState('');
  const add = useCallback(async () => {
    if (text.trim().length < 2) {
      return;
    }
    await onAdd({
      text: text.trim(),
      ...(provider ? { provider } : {}),
      ...(field ? { field } : {}),
    });
    setText('');
  }, [text, provider, field, onAdd]);
  return (
    <div className="flex gap-[8px] flex-wrap items-center bg-newBgLineColor rounded-[10px] p-[10px]">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add();
          }
        }}
        aria-label={t('new_rule', 'New rule')}
        placeholder={t(
          'new_rule_placeholder',
          'e.g. End YouTube descriptions with "Subscribe for part 2"'
        )}
        className={clsx(inputClass, 'flex-1 min-w-[240px] bg-newBgColorInner')}
      />
      <ScopeSelects
        platforms={platforms}
        provider={provider}
        field={field}
        setProvider={setProvider}
        setField={setField}
      />
      <button
        type="button"
        onClick={add}
        className="h-[36px] px-[14px] rounded-[8px] bg-btnPrimary text-white text-[13px] font-[600]"
      >
        {t('add_rule', 'Add rule')}
      </button>
    </div>
  );
};

const RuleRow: FC<{
  rule: Rule;
  platforms: Record<string, string>;
  onToggle: () => void;
  onSave: (body: {
    text: string;
    provider?: string;
    field?: string;
  }) => Promise<void>;
  onDelete: () => void;
}> = ({ rule, platforms, onToggle, onSave, onDelete }) => {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(rule.text);
  const [provider, setProvider] = useState(rule.provider || '');
  const [field, setField] = useState(rule.field || '');
  const on = rule.status === 'active';

  return (
    <div
      className={clsx(
        'flex items-center gap-[12px] rounded-[10px] bg-newBgLineColor p-[12px]',
        !on && 'opacity-60'
      )}
    >
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={on ? t('turn_off', 'Turn off') : t('turn_on', 'Turn on')}
        onClick={onToggle}
        className={clsx(
          'relative w-[36px] h-[20px] rounded-full shrink-0 transition-colors',
          on ? 'bg-btnPrimary' : 'bg-newTableBorder'
        )}
      >
        <span
          className={clsx(
            'absolute top-[2px] w-[16px] h-[16px] rounded-full bg-white transition-all',
            on ? 'start-[18px]' : 'start-[2px]'
          )}
        />
      </button>
      {editing ? (
        <div className="flex-1 flex flex-wrap gap-[8px]">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label={t('rule_text', 'Rule text')}
            className={clsx(inputClass, 'flex-1 min-w-[200px]')}
          />
          <ScopeSelects
            platforms={platforms}
            provider={provider}
            field={field}
            setProvider={setProvider}
            setField={setField}
          />
        </div>
      ) : (
        <div className="flex-1 min-w-0 flex flex-col gap-[4px]">
          <span className="text-[14px]">{rule.text}</span>
          <RuleMeta rule={rule} platforms={platforms} />
        </div>
      )}
      {editing ? (
        <>
          <button
            type="button"
            onClick={async () => {
              if (text.trim().length < 2) {
                return;
              }
              await onSave({
                text: text.trim(),
                ...(provider ? { provider } : {}),
                ...(field ? { field } : {}),
              });
              setEditing(false);
            }}
            className="h-[32px] px-[12px] rounded-[8px] bg-btnPrimary text-white text-[12px] font-[600]"
          >
            {t('save', 'Save')}
          </button>
          <button
            type="button"
            onClick={() => {
              setText(rule.text);
              setEditing(false);
            }}
            className="h-[32px] px-[12px] rounded-[8px] bg-btnSimple text-btnText text-[12px]"
          >
            {t('cancel', 'Cancel')}
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="h-[32px] px-[12px] rounded-[8px] bg-btnSimple text-btnText text-[12px]"
          >
            {t('edit', 'Edit')}
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="h-[32px] px-[12px] rounded-[8px] bg-btnSimple text-red-400 text-[12px]"
          >
            {t('delete', 'Delete')}
          </button>
        </>
      )}
    </div>
  );
};
