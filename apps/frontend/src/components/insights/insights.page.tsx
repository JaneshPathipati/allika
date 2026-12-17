'use client';

import React, { FC, useCallback, useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';
import { PlatformAnalytics } from '@gitroom/frontend/components/platform-analytics/platform.analytics';
import {
  InsightFinding,
  PlatformHeatmap,
  useCaptionMemory,
  useHeatmap,
  useInsights,
} from '@gitroom/frontend/components/insights/insights.hooks';

const shortName = (name?: string | null) => (name || '').split(' (')[0];

const formatNumber = (value: number | null | undefined) => {
  if (value === null || value === undefined) {
    return '—';
  }
  if (value >= 10_000) {
    return `${(value / 1000).toFixed(1)}K`;
  }
  return Math.round(value).toLocaleString('en-IN');
};

// small on/off switch; locked when the finding has too few posts
const Switch: FC<{
  on: boolean;
  disabled?: boolean;
  label: string;
  onChange: (on: boolean) => void;
}> = ({ on, disabled, label, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!on)}
    className={clsx(
      'relative w-[32px] h-[18px] rounded-full shrink-0 transition-colors disabled:opacity-50',
      on ? 'bg-btnPrimary' : 'bg-newTableBorder'
    )}
  >
    <span
      className={clsx(
        'absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white transition-all',
        on ? 'start-[16px]' : 'start-[2px]'
      )}
    />
  </button>
);

export const InsightsPage: FC = () => {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const tab = params.get('tab') === 'channels' ? 'channels' : 'insights';

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-newBgColorInner rounded-[12px] p-[20px] mobile:p-[12px] gap-[14px]">
      <div
        className="flex gap-[6px] border-b border-newTableBorder"
        role="tablist"
      >
        {[
          { id: 'insights', label: t('insights', 'Insights') },
          { id: 'channels', label: t('channels', 'Channels') },
        ].map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={tab === p.id}
            onClick={() =>
              router.replace(
                p.id === 'channels' ? '/insights?tab=channels' : '/insights'
              )
            }
            className={clsx(
              'px-[14px] py-[8px] text-[14px] -mb-px border-b-2',
              tab === p.id
                ? 'border-btnPrimary font-[600]'
                : 'border-transparent text-textItemBlur'
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      {tab === 'channels' ? (
        <div className="flex flex-1 min-h-0">
          <PlatformAnalytics />
        </div>
      ) : (
        <InsightsContent />
      )}
    </div>
  );
};

const InsightsContent: FC = () => {
  const t = useT();
  const [niche, setNiche] = useState('');
  const tz = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
    } catch (err) {
      return 'Asia/Kolkata';
    }
  }, []);
  const { data, isLoading, mutate } = useInsights(niche);

  if (isLoading || !data) {
    return (
      <div className="text-[13px] text-textItemBlur">
        {t('loading', 'Loading…')}
      </div>
    );
  }

  const waiting = data.platforms.filter((p) => !p.ready);

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-[14px]">
      <div className="flex items-center gap-[12px] flex-wrap">
        <div className="flex-1 min-w-0">
          <h1 className="text-[22px] font-[600]">
            {t('insights', 'Insights')}
          </h1>
          <p className="text-[13px] text-textItemBlur">
            {t(
              'insights_intro',
              'What works for you, learned from your own posts.'
            )}
          </p>
        </div>
        {data.niches.length > 0 && (
          <select
            value={niche}
            onChange={(e) => setNiche(e.target.value)}
            aria-label={t('niche', 'Niche')}
            className="h-[36px] bg-newBgLineColor border border-newTableBorder rounded-[8px] px-[10px] text-[13px] outline-none"
          >
            <option value="">{t('all_niches', 'All niches')}</option>
            {data.niches.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex items-center gap-[14px] flex-wrap text-[13px] bg-newBgLineColor rounded-[10px] px-[14px] py-[10px]">
        <span className="font-[600]">
          {t('learning_from_posts', 'Learning from {{count}} posts', {
            count: data.totalPosts,
          })}
        </span>
        {data.platforms.map((p) => (
          <span
            key={p.provider}
            className="flex items-center gap-[6px] text-textItemBlur"
          >
            <PlatformIcon identifier={p.provider} size={16} />
            {shortName(p.name)} {p.posts}
            {p.ready && <span className="text-green-400">✓</span>}
          </span>
        ))}
        <span className="text-[12px] text-amber-400">
          {t(
            'advice_threshold',
            'Advice shows once a platform has {{threshold}}+ posts.',
            {
              threshold: String(data.threshold),
            }
          )}{' '}
          {waiting
            .slice(0, 2)
            .map((p) =>
              t('platform_needs_more', '{{platform}} needs {{needed}} more.', {
                platform: shortName(p.name),
                needed: String(p.needed),
              })
            )
            .join(' ')}
        </span>
      </div>

      {!data.totalPosts ? (
        <EmptyInsights />
      ) : (
        <div className="grid grid-cols-2 tablet:grid-cols-1 gap-[16px] flex-1 min-h-0 overflow-y-auto scrollbar scrollbar-thumb-fifth scrollbar-track-newBgColor">
          <section className="flex flex-col gap-[10px]">
            <h2 className="text-[16px] font-[600]">
              {t('whats_working', "What's working")}
            </h2>
            {!data.findings.length && (
              <p className="text-[13px] text-textItemBlur bg-newBgLineColor rounded-[10px] p-[14px]">
                {t(
                  'no_findings_yet',
                  'No clear patterns yet. Findings appear when a platform has at least 5 posts with numbers and one kind of post clearly does better than another.'
                )}
              </p>
            )}
            {data.findings.map((finding) => (
              <FindingCard
                key={finding.key}
                finding={finding}
                onChange={() => mutate()}
              />
            ))}
          </section>
          <section className="flex flex-col gap-[16px]">
            <BestTimes niche={niche} tz={tz} />
            <CaptionMemory />
          </section>
        </div>
      )}
    </div>
  );
};

const EmptyInsights: FC = () => {
  const t = useT();
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-[10px] text-center p-[40px] rounded-[12px] border border-dashed border-newTableBorder">
      <h3 className="text-[16px] font-[600]">
        {t('insights_empty_title', 'No results to learn from yet')}
      </h3>
      <p className="text-[13px] text-textItemBlur max-w-[440px]">
        {t(
          'insights_empty_text',
          'Insights reads the numbers of your published posts. Once your posts go live and the platforms report views and reactions, what works for you shows here: patterns, the best times to post and your best captions.'
        )}
      </p>
      <Link
        href="/upload"
        className="h-[36px] px-[16px] rounded-[8px] bg-btnPrimary text-white text-[13px] font-[600] flex items-center"
      >
        {t('upload_and_schedule', 'Upload & Schedule')}
      </Link>
    </div>
  );
};

const FindingCard: FC<{ finding: InsightFinding; onChange: () => void }> = ({
  finding,
  onChange,
}) => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const { params } = finding;
  const ratio = (value: number) => value.toFixed(1);

  const toggle = useCallback(
    async (on: boolean) => {
      const res = await fetch(
        `/insights/findings/${encodeURIComponent(finding.key)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ enabled: on }),
        }
      );
      if (!res.ok) {
        toaster.show(
          t('finding_not_saved', 'Could not change this'),
          'warning'
        );
      }
      onChange();
    },
    [finding.key, onChange]
  );

  let title = '';
  let basis: React.ReactNode = null;
  if (finding.kind === 'question') {
    title =
      params.ratio >= 1
        ? t(
            'finding_question_more',
            'A question in the first line gets {{ratio}}× more comments',
            {
              ratio: ratio(params.ratio),
            }
          )
        : t(
            'finding_question_fewer',
            'Posts that open with a question get {{percent}}% fewer comments',
            {
              percent: String(Math.round((1 - params.ratio) * 100)),
            }
          );
    basis = t(
      'finding_question_basis',
      'Based on {{posts}} posts, {{asked}} started with a question.',
      {
        posts: String(finding.posts),
        asked: String(params.withQuestion),
      }
    );
  } else if (finding.kind === 'hashtags') {
    title = t('finding_hashtags', 'Hashtags that bring more engagement');
    basis = (
      <div className="flex flex-wrap gap-[6px]">
        {params.strong.map((p: any) => (
          <span
            key={p.tag}
            className="rounded-full bg-btnPrimary/20 px-[8px] py-[2px] text-[12px]"
          >
            #{p.tag} {ratio(p.lift)}×
          </span>
        ))}
        {params.weak.map((p: any) => (
          <span
            key={p.tag}
            className="rounded-full bg-newBgColorInner px-[8px] py-[2px] text-[12px] text-textItemBlur"
          >
            #{p.tag} {ratio(p.lift)}× {t('below_average', '(below average)')}
          </span>
        ))}
      </div>
    );
  } else {
    const lengths: Record<string, string> = {
      short: t('length_short', 'under 100 characters'),
      medium: t('length_medium', 'of 100 to 300 characters'),
      long: t('length_long', 'over 300 characters'),
    };
    title = t(
      'finding_length',
      'Posts {{length}} get {{ratio}}× more engagement',
      {
        length: lengths[params.bucket],
        ratio: ratio(params.ratio),
      }
    );
    basis = t(
      'finding_length_basis',
      'Based on {{posts}} posts, {{matching}} of them this length.',
      {
        posts: String(finding.posts),
        matching: String(params.bucketPosts),
      }
    );
  }

  return (
    <div className="bg-newBgLineColor rounded-[12px] p-[14px] flex flex-col gap-[8px]">
      <span className="flex items-center gap-[6px] text-[12px] text-textItemBlur">
        <PlatformIcon identifier={finding.provider} size={16} />
        {finding.ready ? null : (
          <span className="text-amber-400">
            {t('early_signal', 'Early signal: only {{posts}} posts so far', {
              posts: String(finding.posts),
            })}
          </span>
        )}
      </span>
      <h3 className="text-[14px] font-[600]">{title}</h3>
      <div className="text-[12px] text-textItemBlur">{basis}</div>
      <label className="flex items-center gap-[8px] text-[12px]">
        <Switch
          on={finding.usedByAi}
          disabled={!finding.ready}
          label={t('ai_uses_this', 'AI uses this when writing captions')}
          onChange={toggle}
        />
        {finding.ready
          ? t('ai_uses_this', 'AI uses this when writing captions')
          : t('not_used_yet', 'Not used by AI yet (needs 15 posts)')}
      </label>
    </div>
  );
};

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const PARTS = ['morning', 'noon', 'afternoon', 'evening', 'night'];

const BestTimes: FC<{ niche: string; tz: string }> = ({ niche, tz }) => {
  const t = useT();
  const { data, isLoading } = useHeatmap(niche, tz);
  const [provider, setProvider] = useState('');
  useEffect(() => {
    if (data?.length && !data.some((p) => p.provider === provider)) {
      setProvider(data[0].provider);
    }
  }, [data]);
  const map: PlatformHeatmap | undefined = data?.find(
    (p) => p.provider === provider
  );
  const dayName = (i: number) => t(`day_${DAYS[i].toLowerCase()}`, DAYS[i]);
  const partName = (part: string) =>
    t(`part_${part}`, part[0].toUpperCase() + part.slice(1));

  return (
    <div className="bg-newBgLineColor rounded-[12px] p-[16px] flex flex-col gap-[10px]">
      <div className="flex items-center gap-[10px]">
        <h2 className="text-[16px] font-[600] flex-1">
          {t('best_time_to_post', 'Best time to post')}
        </h2>
        {!!data?.length && (
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            aria-label={t('platform', 'Platform')}
            className="h-[30px] bg-newBgColorInner border border-newTableBorder rounded-[6px] px-[8px] text-[12px] outline-none"
          >
            {data.map((p) => (
              <option key={p.provider} value={p.provider}>
                {shortName(p.name)}
              </option>
            ))}
          </select>
        )}
      </div>
      {isLoading ? (
        <p className="text-[13px] text-textItemBlur">
          {t('loading', 'Loading…')}
        </p>
      ) : !map ? (
        <p className="text-[13px] text-textItemBlur">
          {t(
            'heatmap_empty',
            'A platform needs 3 posts with views before its best times show.'
          )}
        </p>
      ) : (
        <>
          <div
            className="grid gap-[4px] text-[11px]"
            style={{ gridTemplateColumns: '70px repeat(7, 1fr)' }}
          >
            <span />
            {DAYS.map((_, i) => (
              <span key={i} className="text-center text-textItemBlur">
                {dayName(i)}
              </span>
            ))}
            {PARTS.map((part) => (
              <React.Fragment key={part}>
                <span className="text-textItemBlur self-center">
                  {partName(part)}
                </span>
                {DAYS.map((_, weekday) => {
                  const cell = map.cells.find(
                    (p) => p.weekday === weekday && p.part === part
                  );
                  return (
                    <div
                      key={weekday}
                      title={
                        cell?.posts
                          ? t(
                              'heatmap_cell',
                              '{{day}} {{part}}: {{posts}} posts, {{views}} views on average',
                              {
                                day: dayName(weekday),
                                part: partName(part),
                                posts: String(cell.posts),
                                views: formatNumber(cell.averageViews),
                              }
                            )
                          : t('heatmap_cell_empty', 'No posts at this time yet')
                      }
                      className={clsx(
                        'h-[22px] rounded-[4px]',
                        cell?.posts ? 'bg-btnPrimary' : 'bg-newBgColorInner'
                      )}
                      style={
                        cell?.posts
                          ? { opacity: 0.2 + 0.8 * (cell.score || 0) }
                          : undefined
                      }
                    />
                  );
                })}
              </React.Fragment>
            ))}
          </div>
          <p className="text-[12px] text-textItemBlur">
            {t(
              'heatmap_legend',
              'Darker = more views on average. Times in'
            )}{' '}
            {tz}.{' '}
            {map.strongest.length
              ? map.ready
                ? t(
                    'strongest_slots',
                    'Your strongest slots: {{slots}}. These feed the calendar’s suggested slots.',
                    {
                      slots: map.strongest
                        .map(
                          (p) =>
                            `${dayName(p.weekday)} ${partName(
                              p.part
                            ).toLowerCase()} (~${p.time})`
                        )
                        .join(', '),
                    }
                  )
                : t(
                    'strongest_slots_early',
                    'Early signal: {{slots}} look strongest so far. Suggested slots start at 15 posts.',
                    {
                      slots: map.strongest
                        .map(
                          (p) =>
                            `${dayName(p.weekday)} ${partName(
                              p.part
                            ).toLowerCase()}`
                        )
                        .join(', '),
                    }
                  )
              : ''}
          </p>
        </>
      )}
    </div>
  );
};

const CaptionMemory: FC = () => {
  const t = useT();
  const fetch = useFetch();
  const { data, mutate, isLoading } = useCaptionMemory();
  const toggle = useCallback(
    async (id: string, enabled: boolean) => {
      await fetch(`/insights/memory/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ enabled }),
      });
      mutate();
    },
    [mutate]
  );
  return (
    <div className="bg-newBgLineColor rounded-[12px] p-[16px] flex flex-col gap-[10px]">
      <div>
        <h2 className="text-[16px] font-[600]">
          {t('ai_caption_memory', 'AI caption memory')}
        </h2>
        <p className="text-[12px] text-textItemBlur">
          {t(
            'ai_caption_memory_intro',
            'Your top captions are shown to the AI as examples of your style.'
          )}
        </p>
      </div>
      {!isLoading && !data?.length && (
        <p className="text-[13px] text-textItemBlur">
          {t(
            'memory_empty',
            'Captions you publish with Upload & Schedule are kept here as examples once they go live.'
          )}
        </p>
      )}
      {data?.map((caption, i) => (
        <div
          key={caption.id}
          className="flex items-center gap-[10px] bg-newBgColorInner rounded-[8px] p-[10px]"
        >
          <span className="text-[13px] text-green-400 w-[14px]">{i + 1}</span>
          <div className="flex-1 min-w-0 flex flex-col">
            <span className="text-[13px] truncate">“{caption.text}”</span>
            <span className="text-[11px] text-textItemBlur">
              {shortName(caption.platform)}
              {caption.engagementRate !== null
                ? ` · ${t('engagement_value', '{{rate}} engagement', {
                    rate: `${(caption.engagementRate * 100).toFixed(1)}%`,
                  })}`
                : caption.views !== null
                ? ` · ${t('views_value', '{{views}} views', {
                    views: formatNumber(caption.views),
                  })}`
                : ` · ${t('no_numbers_yet', 'no numbers yet')}`}
            </span>
          </div>
          <Switch
            on={caption.enabled}
            label={t('use_as_example', 'Use as an example')}
            onChange={(on) => toggle(caption.id, on)}
          />
        </div>
      ))}
    </div>
  );
};
