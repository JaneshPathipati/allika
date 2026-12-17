'use client';

import React, { FC, useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import dayjs from 'dayjs';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  CompareDetail,
  CompareRow,
  CompareWindow,
  useCompareDetail,
  useCompareList,
  useCompareSummary,
} from '@gitroom/frontend/components/compare/compare.hooks';

const formatNumber = (value: number | null | undefined) => {
  if (value === null || value === undefined) {
    return '—';
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (value >= 10_000) {
    return `${(value / 1000).toFixed(1)}K`;
  }
  return value.toLocaleString('en-IN');
};

const percent = (value: number | null | undefined, digits = 1) =>
  value === null || value === undefined
    ? '—'
    : `${(value * 100).toFixed(digits)}%`;

// "Instagram (Facebook Business)" → "Instagram" where space is short
const shortName = (name?: string | null) => (name || '').split(' (')[0];

const PlatformIcon: FC<{ provider: string; size?: number }> = ({
  provider,
  size = 22,
}) => (
  <img
    src={`/icons/platforms/${provider}.png`}
    alt=""
    className="rounded-full shrink-0"
    style={{ width: size, height: size }}
  />
);

// Change against the user's usual numbers: green up, red down
const Change: FC<{ value: number | null }> = ({ value }) => {
  if (value === null) {
    return <span className="text-textItemBlur">—</span>;
  }
  const rounded = Math.round(value * 100);
  return (
    <span
      className={clsx(
        rounded > 0
          ? 'text-green-400'
          : rounded < 0
          ? 'text-red-400'
          : 'text-textItemBlur'
      )}
    >
      {rounded > 0 ? '▲' : rounded < 0 ? '▼' : '●'} {Math.abs(rounded)}%
    </span>
  );
};

export const ComparePage: FC = () => {
  const t = useT();
  const [days, setDays] = useState(30);
  const [window, setWindow] = useState<CompareWindow>('7d');
  // ?content=<id> opens one piece of content (links from other pages)
  const linked = useSearchParams().get('content');
  const [selected, setSelected] = useState<string | null>(linked);
  const { data: list, isLoading } = useCompareList(days);

  useEffect(() => {
    if (list?.length && !selected) {
      setSelected(list[0].id);
    }
  }, [list]);

  const windows: { id: CompareWindow; label: string }[] = [
    { id: '1h', label: t('after_1h', 'After 1h') },
    { id: '24h', label: t('after_24h', '24h') },
    { id: '7d', label: t('after_7_days', '7 days') },
  ];

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-newBgColorInner rounded-[12px] p-[20px] mobile:p-[12px] gap-[16px]">
      <div className="flex items-center gap-[12px] flex-wrap">
        <h1 className="text-[22px] font-[600] flex-1">
          {t('compare_platforms', 'Compare platforms')}
        </h1>
        <div
          className="flex bg-newBgLineColor rounded-[8px] p-[3px]"
          role="tablist"
        >
          {windows.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={window === p.id}
              onClick={() => setWindow(p.id)}
              className={clsx(
                'h-[30px] px-[12px] rounded-[6px] text-[13px]',
                window === p.id
                  ? 'bg-btnPrimary text-white font-[600]'
                  : 'text-textItemBlur'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          aria-label={t('time_range', 'Time range')}
          className="h-[36px] bg-newBgLineColor border border-newTableBorder rounded-[8px] px-[10px] text-[13px] outline-none"
        >
          <option value={30}>{t('last_30_days', 'Last 30 days')}</option>
          <option value={7}>{t('last_7_days', 'Last 7 days')}</option>
        </select>
      </div>

      <div className="flex flex-1 min-h-0 gap-[16px] mobile:flex-col">
        <aside className="w-[260px] mobile:w-full shrink-0 flex flex-col gap-[8px] min-h-0">
          <h2 className="text-[14px] font-[600]">
            {t('content_on_many_platforms', 'Content posted to many platforms')}
          </h2>
          <div className="flex flex-col gap-[6px] overflow-y-auto scrollbar scrollbar-thumb-fifth scrollbar-track-newBgColor">
            {isLoading && (
              <div className="text-[13px] text-textItemBlur">
                {t('loading', 'Loading…')}
              </div>
            )}
            {list?.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item.id)}
                className={clsx(
                  'flex gap-[10px] items-center text-start rounded-[10px] p-[8px] hover:bg-boxHover',
                  selected === item.id &&
                    'bg-btnPrimary/20 ring-1 ring-btnPrimary'
                )}
              >
                <div className="w-[36px] h-[48px] rounded-[6px] bg-newBgLineColor overflow-hidden shrink-0">
                  {item.picture && (
                    <img
                      src={item.picture}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0 flex flex-col">
                  <span className="text-[13px] font-[600] truncate">
                    {item.title || t('untitled_post', 'Untitled post')}
                  </span>
                  <span className="text-[12px] text-textItemBlur">
                    {dayjs(item.date).format('D MMM')} ·{' '}
                    {t('platforms_count', '{{count}} platforms', {
                      count: item.platforms,
                    })}
                  </span>
                </div>
              </button>
            ))}
          </div>
          <p className="mt-auto text-[11px] text-textItemBlur">
            {t(
              'compare_link_note',
              'Posts scheduled together from Upload & Schedule are compared as one piece of content.'
            )}
          </p>
        </aside>

        <main className="flex-1 min-w-0 min-h-0 overflow-y-auto flex flex-col gap-[16px] scrollbar scrollbar-thumb-fifth scrollbar-track-newBgColor">
          {!isLoading && !list?.length && !selected ? (
            <EmptyState days={days} />
          ) : selected ? (
            <CompareContent id={selected} window={window} />
          ) : null}
        </main>
      </div>
    </div>
  );
};

const EmptyState: FC<{ days: number }> = ({ days }) => {
  const t = useT();
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-[10px] text-center p-[40px] rounded-[12px] border border-dashed border-newTableBorder">
      <h3 className="text-[16px] font-[600]">
        {t('compare_empty_title', 'Nothing to compare yet')}
      </h3>
      <p className="text-[13px] text-textItemBlur max-w-[420px]">
        {t(
          'compare_empty_text',
          'Compare shows content published to two or more platforms in the last {{days}} days. Schedule one video or image to several channels and its numbers appear here an hour after it goes live.',
          { days: String(days) }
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

const CompareContent: FC<{ id: string; window: CompareWindow }> = ({
  id,
  window,
}) => {
  const t = useT();
  const { data, isLoading } = useCompareDetail(id, window);
  const hasNumbers = !!data?.rows.some(
    (p) => p.metrics.views !== null || p.engagementRate !== null
  );
  const { data: sentences, isLoading: writing } = useCompareSummary(
    id,
    window,
    hasNumbers
  );

  if (isLoading || !data) {
    return (
      <div className="text-[13px] text-textItemBlur">
        {t('loading', 'Loading…')}
      </div>
    );
  }

  return (
    <>
      <Tiles detail={data} />
      <MetricsTable rows={data.rows} />
      <div className="grid grid-cols-2 mobile:grid-cols-1 gap-[16px]">
        <EngagementBars rows={data.rows} />
        <section className="bg-newBgLineColor rounded-[12px] p-[16px] flex flex-col gap-[8px]">
          <h3 className="text-[14px] font-[600]">
            {t('what_this_tells_you', 'What this tells you')}
          </h3>
          {!hasNumbers ? (
            <p className="text-[13px] text-textItemBlur">
              {t(
                'summary_needs_numbers',
                'A summary appears once the platforms report numbers.'
              )}
            </p>
          ) : writing ? (
            <p className="text-[13px] text-textItemBlur">
              {t('writing_summary', 'Reading the numbers…')}
            </p>
          ) : (
            (sentences || []).map((p, i) => (
              <p key={i} className="text-[13px]">
                {p}
              </p>
            ))
          )}
          <Link
            href="/insights"
            className="text-[13px] text-btnPrimary underline"
          >
            {t('see_all_insights', 'See all insights →')}
          </Link>
          <p className="text-[11px] text-textItemBlur mt-auto">
            {t(
              'compare_counting_note',
              'Each platform counts views differently, so compare rates and trends. X numbers refresh once a day because X charges for each read.'
            )}
          </p>
        </section>
      </div>
    </>
  );
};

const Tiles: FC<{ detail: CompareDetail }> = ({ detail }) => {
  const t = useT();
  const { totals } = detail;
  const tiles = [
    {
      label: t('total_views', 'Total views'),
      value: formatNumber(totals.views),
      note:
        totals.viewsVsAverage !== null ? (
          <>
            <Change value={totals.viewsVsAverage} />{' '}
            {t('vs_your_average', 'vs your average')}
          </>
        ) : (
          t('no_average_yet', 'Your average shows after 3 posts')
        ),
    },
    {
      label: t('most_views', 'Most views'),
      value: shortName(totals.mostViews?.platform) || '—',
      note:
        totals.mostViews?.share != null
          ? t('share_of_views', '{{share}} of all views', {
              share: percent(totals.mostViews.share, 0),
            })
          : '',
    },
    {
      label: t('best_engagement_rate', 'Best engagement rate'),
      value: shortName(totals.bestEngagement?.platform) || '—',
      note:
        totals.bestEngagement?.rate != null
          ? t('rate_of_viewers', '{{rate}} of viewers reacted', {
              rate: percent(totals.bestEngagement.rate),
            })
          : '',
    },
    {
      label: t('new_followers', 'New followers'),
      value: totals.newFollowers
        ? `+${formatNumber(totals.newFollowers.total)}`
        : '—',
      note: totals.newFollowers
        ? t('across_platforms', 'across {{count}} platform(s)', {
            count: totals.newFollowers.platforms,
          })
        : t(
            'followers_not_reported',
            'Not reported per post by these platforms'
          ),
    },
  ];
  return (
    <div className="grid grid-cols-4 tablet:grid-cols-2 mobile:grid-cols-1 gap-[12px]">
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className="bg-newBgLineColor rounded-[12px] p-[14px] flex flex-col gap-[4px]"
        >
          <span className="text-[12px] text-textItemBlur">{tile.label}</span>
          <span className="text-[24px] font-[600] truncate">{tile.value}</span>
          <span className="text-[12px] text-textItemBlur">{tile.note}</span>
        </div>
      ))}
    </div>
  );
};

const MetricsTable: FC<{ rows: CompareRow[] }> = ({ rows }) => {
  const t = useT();
  const statusNote = (row: CompareRow) => {
    switch (row.status) {
      case 'latest':
        return t('latest_numbers', 'Latest numbers, {{time}}', {
          time:
            dayjs(row.capturedAt).fromNow?.() ||
            dayjs(row.capturedAt).format('D MMM HH:mm'),
        });
      case 'not_yet':
        return t('not_yet_at_age', 'Not this old yet');
      case 'waiting':
        return t('waiting_for_numbers', 'Waiting for the platform');
      case 'unavailable':
        return t(
          'platform_no_post_numbers',
          'This platform does not report post numbers'
        );
      default:
        return '';
    }
  };
  const columns = [
    t('views', 'Views'),
    t('likes', 'Likes'),
    t('comments', 'Comments'),
    t('shares', 'Shares'),
    t('saves', 'Saves'),
    t('engagement_rate_short', 'Eng. rate'),
    t('vs_your_avg', 'vs your avg'),
  ];
  return (
    <div className="bg-newBgLineColor rounded-[12px] overflow-x-auto">
      <table className="w-full text-[13px] min-w-[640px]">
        <thead>
          <tr className="text-textItemBlur text-[12px]">
            <th className="text-start font-[400] p-[12px]">
              {t('platform', 'Platform')}
            </th>
            {columns.map((p) => (
              <th key={p} className="text-end font-[400] p-[12px]">
                {p}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.postId} className="border-t border-newTableBorder">
              <td className="p-[12px]">
                <div className="flex items-center gap-[10px]">
                  <PlatformIcon provider={row.provider} />
                  <div className="flex flex-col min-w-0">
                    {row.url ? (
                      <a
                        href={row.url}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:underline truncate"
                      >
                        {row.platform}
                      </a>
                    ) : (
                      <span className="truncate">{row.platform}</span>
                    )}
                    <span className="text-[11px] text-textItemBlur truncate">
                      {[row.channel, statusNote(row)]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                </div>
              </td>
              <td className="p-[12px] text-end">
                {formatNumber(row.metrics.views)}
              </td>
              <td className="p-[12px] text-end">
                {formatNumber(row.metrics.likes)}
              </td>
              <td className="p-[12px] text-end">
                {formatNumber(row.metrics.comments)}
              </td>
              <td className="p-[12px] text-end">
                {formatNumber(row.metrics.shares)}
              </td>
              <td className="p-[12px] text-end">
                {formatNumber(row.metrics.saves)}
              </td>
              <td className="p-[12px] text-end">
                {percent(row.engagementRate)}
              </td>
              <td className="p-[12px] text-end">
                <Change value={row.vsAverage} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const EngagementBars: FC<{ rows: CompareRow[] }> = ({ rows }) => {
  const t = useT();
  const bars = useMemo(
    () =>
      rows
        .filter((p) => p.engagementRate !== null)
        .sort((a, b) => (b.engagementRate || 0) - (a.engagementRate || 0)),
    [rows]
  );
  const max = Math.max(...bars.map((p) => p.engagementRate || 0), 0.0001);
  return (
    <section className="bg-newBgLineColor rounded-[12px] p-[16px] flex flex-col gap-[10px]">
      <h3 className="text-[14px] font-[600]">
        {t('engagement_by_platform', 'Engagement rate by platform')}
      </h3>
      {!bars.length && (
        <p className="text-[13px] text-textItemBlur">
          {t('no_engagement_yet', 'No engagement numbers yet.')}
        </p>
      )}
      {bars.map((row) => (
        <div
          key={row.postId}
          className="flex items-center gap-[10px] text-[12px]"
        >
          <span className="w-[80px] truncate">{shortName(row.platform)}</span>
          <div className="flex-1 h-[10px] bg-newBgColorInner rounded-full overflow-hidden">
            <div
              className="h-full bg-btnPrimary rounded-full"
              style={{ width: `${((row.engagementRate || 0) / max) * 100}%` }}
            />
          </div>
          <span className="w-[44px] text-end">
            {percent(row.engagementRate)}
          </span>
        </div>
      ))}
    </section>
  );
};
