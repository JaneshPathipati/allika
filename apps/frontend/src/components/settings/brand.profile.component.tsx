'use client';

import React, { FC, useCallback, useEffect, useState } from 'react';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  BrandProfile,
  useBrandProfile,
} from '@gitroom/frontend/components/settings/settings.hooks';

const LIST_FIELDS = ['languages', 'bannedWords', 'links', 'handles'] as const;
type ListField = (typeof LIST_FIELDS)[number];

const inputClass =
  'w-full bg-newBgLineColor border border-newTableBorder rounded-[8px] px-[12px] py-[8px] text-[14px] outline-none focus:border-btnPrimary';

// one entry per line (or comma) in the box, an array in the profile
const toList = (value: string) =>
  value
    .split(/\n|,/)
    .map((p) => p.trim())
    .filter(Boolean);

// Settings → Brand profile: what the AI writer always knows
export const BrandProfileComponent: FC = () => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const { data, mutate, isLoading } = useBrandProfile();
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data) {
      return;
    }
    const profile = data.profile || {};
    setValues({
      products: profile.products || '',
      audience: profile.audience || '',
      ...Object.fromEntries(
        LIST_FIELDS.map((key) => [key, (profile[key] || []).join('\n')])
      ),
    });
  }, [data]);

  const save = useCallback(async () => {
    setSaving(true);
    const body: BrandProfile = {
      products: values.products?.trim() || '',
      audience: values.audience?.trim() || '',
      ...Object.fromEntries(
        LIST_FIELDS.map((key) => [key, toList(values[key] || '')])
      ),
    };
    const res = await fetch('/captions/brand-profile', {
      method: 'PUT',
      body: JSON.stringify(body),
    });
    setSaving(false);
    if (!res.ok) {
      toaster.show(
        t('brand_not_saved', 'Could not save the brand profile'),
        'warning'
      );
      return;
    }
    toaster.show(t('brand_saved', 'Brand profile saved'), 'success');
    mutate();
  }, [values]);

  const set = (key: string) => (e: React.ChangeEvent<HTMLTextAreaElement>) =>
    setValues((p) => ({ ...p, [key]: e.target.value }));

  const fields: { key: string; label: string; hint: string; rows: number }[] = [
    {
      key: 'products',
      label: t('brand_products', 'Products and services'),
      hint: t(
        'brand_products_hint',
        'What you sell or make, with names written the way you write them.'
      ),
      rows: 3,
    },
    {
      key: 'audience',
      label: t('brand_audience', 'Audience'),
      hint: t('brand_audience_hint', 'Who your posts are for.'),
      rows: 2,
    },
    {
      key: 'languages',
      label: t('brand_languages', 'Languages'),
      hint: t('brand_languages_hint', 'One per line, e.g. English, Hinglish.'),
      rows: 2,
    },
    {
      key: 'bannedWords',
      label: t('brand_banned', 'Words never to use'),
      hint: t('brand_banned_hint', 'One per line or separated by commas.'),
      rows: 2,
    },
    {
      key: 'links',
      label: t('brand_links', 'Links'),
      hint: t(
        'brand_links_hint',
        'Website, shop or booking links the AI may add. One per line.'
      ),
      rows: 2,
    },
    {
      key: 'handles',
      label: t('brand_handles', 'Handles'),
      hint: t(
        'brand_handles_hint',
        'Your own or partner handles, e.g. @allika. One per line.'
      ),
      rows: 2,
    },
  ];

  return (
    <div className="flex flex-col gap-[16px]">
      <div>
        <h3 className="text-[18px] font-[600]">
          {t('brand_profile', 'Brand profile')}
        </h3>
        <p className="text-[13px] text-textItemBlur">
          {t(
            'brand_profile_intro',
            'The AI reads this every time it writes, for every channel. Leave out anything you do not need.'
          )}
        </p>
      </div>
      {fields.map((field) => (
        <label key={field.key} className="flex flex-col gap-[6px]">
          <span className="text-[14px] font-[600]">{field.label}</span>
          <span className="text-[12px] text-textItemBlur">{field.hint}</span>
          <textarea
            rows={field.rows}
            disabled={isLoading}
            value={values[field.key] || ''}
            onChange={set(field.key)}
            className={inputClass}
          />
        </label>
      ))}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={save}
          disabled={saving || isLoading}
          className="h-[40px] px-[20px] rounded-[8px] bg-btnPrimary text-white text-[14px] font-[600] disabled:opacity-60"
        >
          {saving ? t('saving', 'Saving…') : t('save', 'Save')}
        </button>
      </div>
    </div>
  );
};
