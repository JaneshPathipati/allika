import { BadRequestException, Injectable } from '@nestjs/common';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { PostMetricsRepository } from '@gitroom/nestjs-libraries/database/prisma/post-metrics/post.metrics.repository';
import { PostMetricsService } from '@gitroom/nestjs-libraries/database/prisma/post-metrics/post.metrics.service';
import { CaptionMemoryService } from '@gitroom/nestjs-libraries/database/prisma/captions/caption.memory.service';
import { IntegrationManager } from '@gitroom/nestjs-libraries/integrations/integration.manager';

dayjs.extend(utc);
dayjs.extend(timezone);

// A platform's findings become advice the AI can use from this many posts
export const INSIGHTS_THRESHOLD = 15;
// Below this a platform shows no finding at all (too few to say anything)
const EARLY_SIGNAL = 5;
// a group in a comparison needs this many posts
const MIN_GROUP = 3;
// a difference smaller than this is noise, not a finding
const MIN_LIFT = 0.2;
// a rate from fewer views says nothing (1 view and 1 like is 100%)
const MIN_VIEWS_FOR_RATE = 10;
const DAYS = 180;
const MAX_POSTS = 3000;

// day parts of the heatmap, by local hour
export const DAY_PARTS = [
  { id: 'morning', from: 6, to: 11 },
  { id: 'noon', from: 11, to: 14 },
  { id: 'afternoon', from: 14, to: 17 },
  { id: 'evening', from: 17, to: 21 },
  { id: 'night', from: 21, to: 30 }, // 21:00 to 06:00
] as const;

type Row = {
  postId: string;
  provider: string;
  niche: string | null;
  text: string;
  publishedAt: Date;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  rate: number | null;
};

export type Finding = {
  key: string;
  provider: string;
  kind: 'question' | 'hashtags' | 'length';
  // numbers the page puts into its sentence
  params: Record<string, any>;
  posts: number;
  ready: boolean;
  usedByAi: boolean;
};

const average = (values: number[]) =>
  values.length ? values.reduce((all, p) => all + p, 0) / values.length : null;

const plainText = (html: string) =>
  html
    .replace(/<\/p>\s*<p>/g, '\n')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .trim();

const firstLine = (text: string) =>
  text
    .split('\n')
    .map((p) => p.trim())
    .find(Boolean) || '';

const hashtagsOf = (text: string) => [
  ...new Set(
    [...text.matchAll(/#([\p{L}\p{N}_]+)/gu)].map((p) => p[1].toLowerCase())
  ),
];

const LENGTHS = [
  {
    bucket: 'short',
    max: 100,
    rule: 'Keep the post text under 100 characters.',
  },
  {
    bucket: 'medium',
    max: 300,
    rule: 'Keep the post text between 100 and 300 characters.',
  },
  {
    bucket: 'long',
    max: Infinity,
    rule: 'Write post texts of more than 300 characters.',
  },
] as const;

const lengthOf = (text: string) =>
  LENGTHS.find((p) => Array.from(text).length < p.max)!.bucket;

@Injectable()
export class InsightsService {
  constructor(
    private _repository: PostMetricsRepository,
    private _metrics: PostMetricsService,
    private _memory: CaptionMemoryService,
    private _integrationManager: IntegrationManager
  ) {}

  async overview(org: string, niche?: string) {
    const all = await this.rows(org);
    const niches = [
      ...new Set(all.map((p) => p.niche).filter((p): p is string => !!p)),
    ].sort();
    const rows = niche ? all.filter((p) => p.niche === niche) : all;
    const byProvider = this.group(rows);
    const rules = await this._memory.getInsightRules(org);
    const active = new Set(
      rules.filter((p) => p.status === 'active').map((p) => p.insightKey)
    );

    const platforms = Object.entries(byProvider)
      .map(([provider, list]) => ({
        provider,
        name: this.platformName(provider),
        posts: list.length,
        ready: list.length >= INSIGHTS_THRESHOLD,
        needed: Math.max(0, INSIGHTS_THRESHOLD - list.length),
      }))
      .sort((a, b) => b.posts - a.posts);

    const findings = Object.entries(byProvider).flatMap(([provider, list]) =>
      list.length < EARLY_SIGNAL
        ? []
        : this.findings(provider, list).map((p) => ({
            ...p,
            ready: list.length >= INSIGHTS_THRESHOLD,
            usedByAi: active.has(p.key),
          }))
    );

    return {
      threshold: INSIGHTS_THRESHOLD,
      niches,
      niche: niche || null,
      totalPosts: rows.length,
      platforms,
      findings: findings.map(({ rule, ...p }) => p),
    };
  }

  // "AI uses this when writing captions": a finding becomes a rule
  async setFinding(org: string, key: string, on: boolean) {
    const [provider] = key.split(':');
    const list = this.group(await this.rows(org))[provider] || [];
    const finding = this.findings(provider, list).find((p) => p.key === key);
    if (on && (!finding || list.length < INSIGHTS_THRESHOLD)) {
      throw new BadRequestException(
        'This finding needs 15 posts before the AI uses it'
      );
    }
    await this._memory.setInsightRule(
      org,
      { insightKey: key, provider, text: finding?.rule || '' },
      on
    );
    return { saved: true };
  }

  // Best time to post: days × parts of the day in the viewer's timezone,
  // darker = more views on average
  async heatmap(org: string, tz: string, niche?: string) {
    this.checkTimezone(tz);
    const rows = (await this.rows(org)).filter(
      (p) => p.views !== null && (!niche || p.niche === niche)
    );
    return Object.entries(this.group(rows))
      .filter(([, list]) => list.length >= MIN_GROUP)
      .map(([provider, list]) => {
        const cells = this.cells(list, tz);
        const max = Math.max(...cells.map((p) => p.averageViews || 0), 1);
        return {
          provider,
          name: this.platformName(provider),
          posts: list.length,
          ready: list.length >= INSIGHTS_THRESHOLD,
          cells: cells.map((p) => ({
            weekday: p.weekday,
            part: p.part,
            posts: p.posts,
            averageViews: p.averageViews,
            score: p.averageViews === null ? null : p.averageViews / max,
          })),
          strongest: this.strongest(cells, average(list.map((p) => p.views!))),
        };
      });
  }

  // For the calendar's suggested slots (Phase 7): a platform's best cells
  // with a typical local hour, once it has enough posts
  async bestSlots(org: string, provider: string, tz: string) {
    this.checkTimezone(tz);
    const list = (await this.rows(org)).filter(
      (p) => p.provider === provider && p.views !== null
    );
    if (list.length < INSIGHTS_THRESHOLD) {
      return [];
    }
    return this.strongest(
      this.cells(list, tz),
      average(list.map((p) => p.views!))
    );
  }

  // AI caption memory: past captions given to the writer as examples,
  // best results first
  async memory(org: string) {
    const examples = await this._memory.listExamples(org);
    if (!examples.length) {
      return [];
    }
    const snapshots = await this._repository.getSnapshots(
      examples.map((p) => p.postId)
    );
    return examples
      .map((example) => {
        const latest = snapshots.find(
          (p) => p.postId === example.postId && p.ageBucket === 'latest'
        );
        return {
          id: example.id,
          provider: example.provider,
          platform: this.platformName(example.provider),
          text: Array.from(example.finalText).slice(0, 160).join(''),
          views: latest?.views ?? null,
          engagementRate:
            latest && (latest.views || 0) >= MIN_VIEWS_FOR_RATE
              ? this._metrics.engagementRate(latest)
              : null,
          enabled: !example.disabled,
          publishedAt: example.publishedAt,
        };
      })
      .sort(
        (a, b) =>
          (b.engagementRate ?? -1) - (a.engagementRate ?? -1) ||
          (b.views ?? -1) - (a.views ?? -1) ||
          +new Date(b.publishedAt) - +new Date(a.publishedAt)
      )
      .slice(0, 6);
  }

  setMemory(org: string, id: string, enabled: boolean) {
    return this._memory.setExampleEnabled(org, id, enabled);
  }

  private async rows(org: string): Promise<Row[]> {
    const list = await this._repository.latestWithPosts(
      org,
      dayjs().subtract(DAYS, 'day').toDate(),
      MAX_POSTS
    );
    const niches = await this._memory.nichesForPosts(
      org,
      list.map((p) => p.postId)
    );
    return list
      .filter((p) =>
        [p.views, p.likes, p.comments, p.shares, p.saves].some(
          (v) => v !== null
        )
      )
      .map((p) => ({
        postId: p.postId,
        provider: p.provider,
        niche: niches.get(p.postId) || null,
        text: plainText(p.post.content || ''),
        publishedAt: p.post.publishedAt || p.post.publishDate,
        views: p.views,
        likes: p.likes,
        comments: p.comments,
        shares: p.shares,
        saves: p.saves,
        rate:
          (p.views || 0) >= MIN_VIEWS_FOR_RATE
            ? this._metrics.engagementRate(p)
            : null,
      }));
  }

  private group(rows: Row[]) {
    const groups: Record<string, Row[]> = {};
    for (const row of rows) {
      (groups[row.provider] ||= []).push(row);
    }
    return groups;
  }

  private findings(provider: string, list: Row[]) {
    const found: (Omit<Finding, 'ready' | 'usedByAi'> & { rule: string })[] =
      [];

    // Does a question in the first line bring more comments?
    const withComments = list.filter((p) => p.comments !== null);
    const asks = withComments.filter((p) => firstLine(p.text).includes('?'));
    const others = withComments.filter((p) => !firstLine(p.text).includes('?'));
    if (asks.length >= MIN_GROUP && others.length >= MIN_GROUP) {
      const withQuestion = average(asks.map((p) => p.comments!))!;
      const without = average(others.map((p) => p.comments!))!;
      if (without > 0 && Math.abs(withQuestion / without - 1) >= MIN_LIFT) {
        const ratio = withQuestion / without;
        found.push({
          key: `${provider}:question`,
          provider,
          kind: 'question',
          params: { ratio, withQuestion: asks.length },
          posts: withComments.length,
          rule:
            ratio > 1
              ? 'Open the post text with a question to the audience.'
              : 'Do not open the post text with a question.',
        });
      }
    }

    // Which hashtags come with above-average engagement?
    const platformRate = average(
      list.flatMap((p) => (p.rate === null ? [] : [p.rate]))
    );
    if (platformRate) {
      const byTag = new Map<string, Row[]>();
      for (const row of list) {
        for (const tag of hashtagsOf(row.text)) {
          byTag.set(tag, [...(byTag.get(tag) || []), row]);
        }
      }
      const tags = [...byTag.entries()]
        .map(([tag, rows]) => ({
          tag,
          posts: rows.length,
          rate: average(rows.flatMap((p) => (p.rate === null ? [] : [p.rate]))),
        }))
        .filter((p) => p.posts >= 2 && p.rate !== null)
        .map((p) => ({
          tag: p.tag,
          posts: p.posts,
          lift: p.rate! / platformRate,
        }))
        .sort((a, b) => b.lift - a.lift);
      const strong = tags.filter((p) => p.lift >= 1 + MIN_LIFT).slice(0, 4);
      if (strong.length) {
        found.push({
          key: `${provider}:hashtags`,
          provider,
          kind: 'hashtags',
          params: {
            strong,
            weak: tags.filter((p) => p.lift <= 1 - MIN_LIFT).slice(-2),
          },
          posts: list.length,
          rule: `Prefer these hashtags when they fit the content: ${strong
            .map((p) => `#${p.tag}`)
            .join(' ')}`,
        });
      }
    }

    // Which text length gets the most engagement?
    const rated = list.filter((p) => p.rate !== null);
    const byLength = LENGTHS.map((length) => {
      const rows = rated.filter((p) => lengthOf(p.text) === length.bucket);
      return {
        ...length,
        posts: rows.length,
        rate: average(rows.map((p) => p.rate!)),
      };
    }).filter((p) => p.posts >= MIN_GROUP && p.rate !== null);
    if (byLength.length >= 2) {
      const best = [...byLength].sort((a, b) => b.rate! - a.rate!)[0];
      const rest = rated.filter((p) => lengthOf(p.text) !== best.bucket);
      const restRate = average(rest.map((p) => p.rate!));
      if (restRate && best.rate! / restRate >= 1 + MIN_LIFT) {
        found.push({
          key: `${provider}:length`,
          provider,
          kind: 'length',
          params: {
            bucket: best.bucket,
            ratio: best.rate! / restRate,
            bucketPosts: best.posts,
          },
          posts: rated.length,
          rule: best.rule,
        });
      }
    }

    return found;
  }

  private cells(list: Row[], tz: string) {
    const cells = Array.from({ length: 7 }, (_, weekday) =>
      DAY_PARTS.map((part) => ({
        weekday,
        part: part.id,
        views: [] as number[],
        hours: [] as number[],
      }))
    ).flat();
    for (const row of list) {
      const local = dayjs(row.publishedAt).tz(tz);
      const hour = local.hour();
      // a night post after midnight belongs to the evening before
      const shifted = hour < 6 ? local.subtract(1, 'day') : local;
      const weekday = (shifted.day() + 6) % 7; // Monday = 0
      const part = DAY_PARTS.find((p) => {
        const h = hour < 6 ? hour + 24 : hour;
        return h >= p.from && h < p.to;
      })!;
      const cell = cells.find(
        (p) => p.weekday === weekday && p.part === part.id
      )!;
      cell.views.push(row.views!);
      cell.hours.push(local.hour() + local.minute() / 60);
    }
    return cells.map((p) => ({
      weekday: p.weekday,
      part: p.part,
      posts: p.views.length,
      averageViews: average(p.views),
      hours: p.hours,
    }));
  }

  // the two best cells with at least 2 posts, with their usual hour
  private strongest(
    cells: ReturnType<InsightsService['cells']>,
    platformViews: number | null
  ) {
    return cells
      .filter((p) => p.posts >= 2 && p.averageViews !== null)
      .sort((a, b) => b.averageViews! - a.averageViews!)
      .slice(0, 2)
      .map((p) => {
        const sorted = [...p.hours].sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length / 2)];
        return {
          weekday: p.weekday,
          part: p.part,
          posts: p.posts,
          averageViews: p.averageViews,
          // reach of this slot against the platform's usual reach
          lift: platformViews ? p.averageViews! / platformViews - 1 : null,
          time: (() => {
            const minutes = (Math.round((median * 60) / 15) * 15) % (24 * 60);
            return `${String(Math.floor(minutes / 60)).padStart(
              2,
              '0'
            )}:${String(minutes % 60).padStart(2, '0')}`;
          })(),
        };
      });
  }

  private checkTimezone(tz: string) {
    try {
      dayjs().tz(tz);
    } catch (err) {
      throw new BadRequestException('Unknown timezone');
    }
  }

  private platformName(identifier: string) {
    try {
      return (
        this._integrationManager
          .getSocialIntegration(identifier)
          ?.name?.replace(/\n/g, ' ') || identifier
      );
    } catch (err) {
      return identifier;
    }
  }
}
