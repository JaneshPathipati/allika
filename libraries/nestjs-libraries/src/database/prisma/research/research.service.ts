import { Injectable } from '@nestjs/common';
import dayjs from 'dayjs';
import { createHash } from 'crypto';
import {
  ClaudeService,
  ContentCard,
} from '@gitroom/nestjs-libraries/claude/claude.service';
import { ResearchRepository } from '@gitroom/nestjs-libraries/database/prisma/research/research.repository';
import { CaptionMemoryService } from '@gitroom/nestjs-libraries/database/prisma/captions/caption.memory.service';
import { ioRedis } from '@gitroom/nestjs-libraries/redis/redis.service';

// Allika's users are in India; research looks at what works there
const REGION = { country: 'IN', timezone: 'Asia/Kolkata' };
const FRESH_HOURS = 12;
// Claude's web search is paid per search: a few per post
const WEB_SEARCHES = 4;
const WEB_TIMEOUT_MS = 60_000;
// YouTube search costs 100 quota units a call: two queries per post
const YOUTUBE_QUERIES = 2;
const YOUTUBE_TIMEOUT_MS = 8_000;
const MAX_HASHTAGS = 15;

export type ResearchResult = {
  hashtags: { tag: string; score: number; reason: string }[];
  hooks: string[];
  angles: string[];
  warnings: string[];
  sources: { web: boolean; youtube: boolean; ownPosts: number };
};

type YoutubeVideo = { title: string; tags: string[]; views: number };

const hashtagsOf = (text: string) => [
  ...new Set(
    [...text.matchAll(/#([\p{L}\p{N}_]+)/gu)].map((p) => p[1].toLowerCase())
  ),
];

const clamp = (value: number) => Math.max(0, Math.min(1, value));

@Injectable()
export class ResearchService {
  constructor(
    private _repository: ResearchRepository,
    private _claudeService: ClaudeService,
    private _memoryService: CaptionMemoryService
  ) {}

  // What the writer should know about this topic right now: up to 15 scored
  // hashtags, hooks, timely angles and warnings. Best-effort: null when the
  // sources fail, and the writer goes on without it.
  async research(
    org: string,
    card: ContentCard,
    niche: string | undefined,
    providers: string[]
  ): Promise<ResearchResult | null> {
    const queries = this.plan(card, niche);
    const key = `research:${createHash('sha256')
      .update(
        JSON.stringify([
          org,
          niche || '',
          card.topic,
          card.keyPoints,
          providers.sort(),
        ])
      )
      .digest('hex')}`;
    const hot = await ioRedis.get(key).catch((): null => null);
    if (hot) {
      return JSON.parse(hot);
    }

    const [web, youtube, own] = await Promise.all([
      this.web(queries).catch((err) => {
        console.log('Research: web search failed', err?.message);
        return '';
      }),
      this.youtube(queries.slice(0, YOUTUBE_QUERIES)).catch((err) => {
        console.log('Research: YouTube search failed', err?.message);
        return [] as YoutubeVideo[];
      }),
      this.ownHashtags(org, providers, niche),
    ]);

    if (!web && !youtube.length && !own.length) {
      return null;
    }

    const brief = await this._claudeService.researchBrief({
      card,
      niche,
      web,
      youtube,
      ownHashtags: own.map((p) => ({ tag: p.tag, uses: p.uses, lift: p.lift })),
    });

    const result = this.score(brief, web, youtube, own);
    await ioRedis
      .set(key, JSON.stringify(result), 'EX', FRESH_HOURS * 3600)
      .catch((): null => null);
    return result;
  }

  // The brief as the writer reads it
  forWriter(research: ResearchResult | null | undefined) {
    if (!research) {
      return null;
    }
    return [
      research.hashtags.length
        ? `Hashtags, best first: ${research.hashtags
            .map((p) => `#${p.tag} (${p.reason})`)
            .join('; ')}`
        : '',
      research.hooks.length
        ? `Hooks that work: ${research.hooks.join(' | ')}`
        : '',
      research.angles.length
        ? `Timely angles: ${research.angles.join(' | ')}`
        : '',
      research.warnings.length ? `Avoid: ${research.warnings.join(' | ')}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  // 5 to 10 search queries from the content card, niche and region
  plan(card: ContentCard, niche?: string) {
    const month = dayjs().format('MMMM YYYY');
    const topic = card.topic.trim();
    const list = [
      `${topic} India`,
      `${topic} hashtags Instagram`,
      niche
        ? `${niche} content trends India ${month}`
        : `${topic} trends ${month}`,
      `festivals and events in India ${month}`,
      ...card.keyPoints.slice(0, 3).map((p) => `${p} ${niche || topic}`),
      ...card.productsShown.slice(0, 2).map((p) => `${p} reviews India`),
    ];
    return [...new Set(list.map((p) => p.replace(/\s+/g, ' ').trim()))]
      .filter((p) => p.length > 3)
      .slice(0, 10);
  }

  private async web(queries: string[]) {
    const query = queries.join(' | ').toLowerCase();
    const cached = await this._repository.getCached(
      'web',
      query,
      REGION.country
    );
    if (typeof cached === 'string') {
      return cached;
    }
    const text = await Promise.race([
      this._claudeService.webResearch({
        queries,
        country: REGION.country,
        timezone: REGION.timezone,
        maxSearches: WEB_SEARCHES,
      }),
      new Promise<string>((resolve) =>
        setTimeout(() => resolve(''), WEB_TIMEOUT_MS)
      ),
    ]);
    if (text) {
      await this._repository.saveCached(
        'web',
        query,
        REGION.country,
        text,
        dayjs().add(FRESH_HOURS, 'hour').toDate()
      );
    }
    return text;
  }

  // Top videos of the last 30 days: titles, tags and views. Needs
  // YOUTUBE_API_KEY (a YouTube Data API key); skipped without one.
  private async youtube(queries: string[]): Promise<YoutubeVideo[]> {
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) {
      return [];
    }
    const lists = await Promise.all(
      queries.map(async (q) => {
        const query = q.toLowerCase();
        const cached = await this._repository.getCached(
          'youtube',
          query,
          REGION.country
        );
        if (Array.isArray(cached)) {
          return cached as YoutubeVideo[];
        }
        const search = new URLSearchParams({
          part: 'snippet',
          type: 'video',
          q,
          regionCode: REGION.country,
          order: 'viewCount',
          maxResults: '8',
          publishedAfter: dayjs().subtract(30, 'day').toISOString(),
          key: apiKey,
        });
        const found = await (
          await fetch(
            `https://www.googleapis.com/youtube/v3/search?${search}`,
            {
              signal: AbortSignal.timeout(YOUTUBE_TIMEOUT_MS),
            }
          )
        ).json();
        const ids = (found.items || [])
          .map((p: any) => p.id?.videoId)
          .filter(Boolean);
        if (!ids.length) {
          return [];
        }
        const details = await (
          await fetch(
            `https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams(
              {
                part: 'snippet,statistics',
                id: ids.join(','),
                key: apiKey,
              }
            )}`,
            { signal: AbortSignal.timeout(YOUTUBE_TIMEOUT_MS) }
          )
        ).json();
        const videos: YoutubeVideo[] = (details.items || []).map((p: any) => ({
          title: p.snippet?.title || '',
          tags: (p.snippet?.tags || []).slice(0, 15),
          views: Number(p.statistics?.viewCount || 0),
        }));
        await this._repository.saveCached(
          'youtube',
          query,
          REGION.country,
          videos,
          dayjs().add(FRESH_HOURS, 'hour').toDate()
        );
        return videos;
      })
    );
    return lists.flat();
  }

  // The workspace's own hashtags on these platforms with their lift over
  // its average engagement rate, same niche first
  private async ownHashtags(org: string, providers: string[], niche?: string) {
    await this.refreshStats(org).catch((err) =>
      console.log('Research: hashtag stats failed', err?.message)
    );
    const rows = (
      await Promise.all(providers.map((p) => this._repository.getStats(org, p)))
    ).flat();
    const wanted = (niche || '').trim().toLowerCase();
    const byTag = new Map<string, { uses: number; rates: number[] }>();
    for (const row of rows) {
      if (wanted && row.niche && row.niche !== wanted) {
        continue;
      }
      const entry = byTag.get(row.hashtag) || { uses: 0, rates: [] };
      entry.uses += row.uses;
      if (row.averageEngagementRate !== null) {
        entry.rates.push(row.averageEngagementRate);
      }
      byTag.set(row.hashtag, entry);
    }
    const all = [...byTag.values()].flatMap((p) => p.rates);
    const average = all.length
      ? all.reduce((a, b) => a + b, 0) / all.length
      : 0;
    return [...byTag.entries()]
      .map(([tag, p]) => {
        const rate = p.rates.length
          ? p.rates.reduce((a, b) => a + b, 0) / p.rates.length
          : null;
        return {
          tag,
          uses: p.uses,
          lift: rate !== null && average > 0 ? rate / average - 1 : null,
        };
      })
      .sort((a, b) => b.uses - a.uses)
      .slice(0, 40);
  }

  // HashtagStat is rebuilt from the 7-day numbers at most every 12 hours
  async refreshStats(org: string) {
    const last = await this._repository.lastStatUpdate(org);
    if (last && dayjs().diff(last.updatedAt, 'hour') < FRESH_HOURS) {
      return;
    }
    await this._repository.deleteExpired();
    const results = await this._repository.weekResults(org);
    if (!results.length) {
      return;
    }
    const niches = await this._memoryService.nichesForPosts(
      org,
      results.map((p) => p.postId)
    );
    const stats = new Map<
      string,
      {
        hashtag: string;
        platform: string;
        niche: string;
        rates: number[];
        uses: number;
        lastUsed: Date;
      }
    >();
    for (const row of results) {
      const views = row.views || 0;
      const rate =
        views >= 10
          ? ((row.likes || 0) +
              (row.comments || 0) +
              (row.shares || 0) +
              (row.saves || 0)) /
            views
          : null;
      const niche = (niches.get(row.postId) || '').toLowerCase();
      for (const hashtag of hashtagsOf(row.post.content || '')) {
        const key = `${hashtag}|${row.provider}|${niche}`;
        const entry = stats.get(key) || {
          hashtag,
          platform: row.provider,
          niche,
          rates: [],
          uses: 0,
          lastUsed: row.post.publishDate,
        };
        entry.uses++;
        if (rate !== null) {
          entry.rates.push(rate);
        }
        if (row.post.publishDate > entry.lastUsed) {
          entry.lastUsed = row.post.publishDate;
        }
        stats.set(key, entry);
      }
    }
    await this._repository.replaceStats(
      org,
      [...stats.values()].map(({ rates, ...p }) => ({
        ...p,
        averageEngagementRate: rates.length
          ? rates.reduce((a, b) => a + b, 0) / rates.length
          : null,
      }))
    );
  }

  // relevance, recent activity, size and the user's own results
  private score(
    brief: Awaited<ReturnType<ClaudeService['researchBrief']>>,
    web: string,
    youtube: YoutubeVideo[],
    own: { tag: string; uses: number; lift: number | null }[]
  ): ResearchResult {
    const seen = (
      web +
      ' ' +
      youtube.map((p) => `${p.title} ${p.tags.join(' ')}`).join(' ')
    )
      .toLowerCase()
      .replace(/[\s_]+/g, '');
    const hasSources = !!web || youtube.length > 0;
    const ownByTag = new Map(own.map((p) => [p.tag, p]));
    const avoid = brief.warnings.join(' ').toLowerCase();
    const size = { niche: 1, medium: 0.8, broad: 0.3 } as const;

    const hashtags = brief.hashtags
      .map((p) => ({ ...p, tag: p.tag.replace(/^#+/, '').replace(/\s+/g, '') }))
      .filter((p) => p.tag && !avoid.includes(`#${p.tag.toLowerCase()}`))
      .map((p) => {
        const tag = p.tag.toLowerCase();
        const activity = hasSources ? (seen.includes(tag) ? 1 : 0.4) : 0.5;
        const mine = ownByTag.get(tag);
        const ownScore = mine?.lift != null ? clamp(0.5 + mine.lift) : 0.5;
        const score =
          0.45 * clamp(p.relevance) +
          0.2 * activity +
          0.15 * size[p.breadth] +
          0.2 * ownScore;
        const reason =
          mine?.lift != null
            ? `${p.reason}; your posts with it: ${
                mine.lift >= 0 ? '+' : ''
              }${Math.round(mine.lift * 100)}% engagement`
            : p.reason;
        return { tag: p.tag, score: Math.round(score * 100) / 100, reason };
      })
      .filter(
        (p, i, list) =>
          list.findIndex((q) => q.tag.toLowerCase() === p.tag.toLowerCase()) ===
          i
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_HASHTAGS);

    return {
      hashtags,
      hooks: brief.hooks.slice(0, 5),
      angles: brief.angles.slice(0, 4),
      warnings: brief.warnings,
      sources: {
        web: !!web,
        youtube: youtube.length > 0,
        ownPosts: own.length,
      },
    };
  }
}
