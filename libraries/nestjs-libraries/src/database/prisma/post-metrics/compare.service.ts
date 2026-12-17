import { Injectable, NotFoundException } from '@nestjs/common';
import dayjs from 'dayjs';
import { createHash } from 'crypto';
import { ioRedis } from '@gitroom/nestjs-libraries/redis/redis.service';
import { PostMetricsRepository } from '@gitroom/nestjs-libraries/database/prisma/post-metrics/post.metrics.repository';
import {
  AgeBucket,
  batchOf,
  METRIC_KEYS,
  PostMetricsService,
} from '@gitroom/nestjs-libraries/database/prisma/post-metrics/post.metrics.service';
import { IntegrationManager } from '@gitroom/nestjs-libraries/integrations/integration.manager';
import { ClaudeService } from '@gitroom/nestjs-libraries/claude/claude.service';

const WINDOW_HOURS: Record<AgeBucket, number> = {
  '1h': 1,
  '24h': 24,
  '7d': 168,
};
// "your average" needs this many earlier posts on the channel
const MIN_HISTORY = 3;
const HISTORY_DAYS = 90;

const firstLine = (html: string) =>
  html
    .replace(/<\/p>|<br\s*\/?>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .split('\n')
    .map((p) => p.trim())
    .find(Boolean)
    ?.slice(0, 80) || '';

const firstImage = (image: string | null) => {
  try {
    const list = JSON.parse(image || '[]');
    const item = Array.isArray(list) ? list[0] : null;
    return item?.thumbnail || item?.path || null;
  } catch (err) {
    return null;
  }
};

const average = (values: number[]) =>
  values.length ? values.reduce((all, p) => all + p, 0) / values.length : null;

@Injectable()
export class CompareService {
  constructor(
    private _repository: PostMetricsRepository,
    private _metrics: PostMetricsService,
    private _integrationManager: IntegrationManager,
    private _claude: ClaudeService
  ) {}

  // Content posted to 2+ channels in the last days, newest first
  async list(org: string, days: number) {
    const posts = await this._repository.publishedSince(
      dayjs().subtract(days, 'day').toDate(),
      1000,
      org
    );
    const batches = new Map<string, typeof posts>();
    for (const post of posts) {
      const key = batchOf(post);
      batches.set(key, [...(batches.get(key) || []), post]);
    }
    return [...batches.entries()]
      .filter(
        ([, list]) => new Set(list.map((p) => p.integration.id)).size >= 2
      )
      .map(([id, list]) => {
        const first = [...list].sort(
          (a, b) => +new Date(a.publishDate) - +new Date(b.publishDate)
        )[0];
        return {
          id,
          title: firstLine(first.content),
          picture: list.map((p) => firstImage(p.image)).find(Boolean) || null,
          date: first.publishedAt || first.publishDate,
          platforms: new Set(list.map((p) => p.integration.id)).size,
          providers: [
            ...new Set(list.map((p) => p.integration.providerIdentifier)),
          ],
        };
      });
  }

  async detail(org: string, batch: string, window: AgeBucket) {
    const posts = await this._repository.batchPosts(org, batch);
    if (!posts.length) {
      throw new NotFoundException('Content not found');
    }
    // the first time content is opened, read the platforms once
    await this._metrics.captureMissing(posts);

    const snapshots = await this._repository.getSnapshots(
      posts.map((p) => p.id)
    );
    const history = await this._repository.snapshotsSince(
      org,
      window,
      dayjs().subtract(HISTORY_DAYS, 'day').toDate()
    );

    const rows = posts.map((post) => {
      const own = snapshots.filter((p) => p.postId === post.id);
      const atAge = own.find((p) => p.ageBucket === window);
      const latest = own.find((p) => p.ageBucket === 'latest');
      const ageHours = this._metrics.ageHours(post);
      const snapshot =
        atAge || (ageHours >= WINDOW_HOURS[window] ? latest : undefined);
      const status = atAge
        ? 'window'
        : snapshot
        ? 'latest'
        : !this._metrics.canCall(post)
        ? 'unavailable'
        : ageHours < WINDOW_HOURS[window]
        ? 'not_yet'
        : 'waiting';

      const metrics = Object.fromEntries(
        METRIC_KEYS.map((key) => [key, snapshot ? snapshot[key] : null])
      ) as Record<(typeof METRIC_KEYS)[number], number | null>;
      const engagementRate = this._metrics.engagementRate(metrics);

      // the channel's usual numbers at this age, without this content
      const earlier = history.filter(
        (p) => p.integrationId === post.integration.id && p.batch !== batch
      );
      const usualRate =
        earlier.length >= MIN_HISTORY
          ? average(
              earlier
                .map((p) => this._metrics.engagementRate(p))
                .filter((p): p is number => p !== null)
            )
          : null;
      const usualViews =
        earlier.length >= MIN_HISTORY
          ? average(
              earlier.map((p) => p.views).filter((p): p is number => p !== null)
            )
          : null;

      return {
        postId: post.id,
        integrationId: post.integration.id,
        channel: post.integration.name,
        picture: post.integration.picture,
        provider: post.integration.providerIdentifier,
        platform: this.platformName(post.integration.providerIdentifier),
        url: post.releaseURL,
        publishedAt: post.publishedAt || post.publishDate,
        status,
        capturedAt: snapshot?.capturedAt || null,
        metrics,
        engagementRate,
        vsAverage:
          engagementRate !== null && usualRate
            ? engagementRate / usualRate - 1
            : null,
        usualViews,
      };
    });

    const withViews = rows.filter((p) => p.metrics.views !== null);
    const totalViews = withViews.length
      ? withViews.reduce((all, p) => all + (p.metrics.views || 0), 0)
      : null;
    const usualTotal =
      withViews.length && withViews.every((p) => p.usualViews)
        ? withViews.reduce((all, p) => all + (p.usualViews || 0), 0)
        : null;
    const mostViews = [...withViews].sort(
      (a, b) => (b.metrics.views || 0) - (a.metrics.views || 0)
    )[0];
    const bestRate = rows
      .filter((p) => p.engagementRate !== null)
      .sort((a, b) => (b.engagementRate || 0) - (a.engagementRate || 0))[0];
    const followers = rows.filter((p) => p.metrics.follows !== null);
    const first = posts[0];

    return {
      id: batch,
      title: firstLine(first.content),
      date: first.publishedAt || first.publishDate,
      window,
      totals: {
        views: totalViews,
        viewsVsAverage:
          totalViews !== null && usualTotal
            ? totalViews / usualTotal - 1
            : null,
        mostViews: mostViews
          ? {
              platform: mostViews.platform,
              share: totalViews
                ? (mostViews.metrics.views || 0) / totalViews
                : null,
            }
          : null,
        bestEngagement: bestRate
          ? { platform: bestRate.platform, rate: bestRate.engagementRate }
          : null,
        newFollowers: followers.length
          ? {
              total: followers.reduce(
                (all, p) => all + (p.metrics.follows || 0),
                0
              ),
              platforms: followers.length,
            }
          : null,
      },
      rows: rows.map(({ usualViews, ...row }) => row),
    };
  }

  // "What this tells you": written once per set of numbers, then cached
  async summary(org: string, batch: string, window: AgeBucket) {
    const detail = await this.detail(org, batch, window);
    const table = {
      window,
      platforms: detail.rows
        .filter((p) => p.metrics.views !== null || p.engagementRate !== null)
        .map((p) => ({
          platform: p.platform,
          // the numbers' real age: a missed window falls back to the latest
          numbersFrom:
            p.status === 'window'
              ? `${window} after publishing`
              : `latest reading (the ${window} reading was not taken)`,
          views: p.metrics.views,
          likes: p.metrics.likes,
          comments: p.metrics.comments,
          shares: p.metrics.shares,
          saves: p.metrics.saves,
          engagementRate: p.engagementRate,
          vsYourAverage: p.vsAverage,
        })),
    };
    if (!table.platforms.length) {
      return { sentences: [] };
    }
    const key = `compare-summary:${org}:${createHash('sha1')
      .update(JSON.stringify(table))
      .digest('hex')}`;
    const cached = await ioRedis.get(key);
    if (cached) {
      return { sentences: JSON.parse(cached) as string[] };
    }
    const sentences = await this._claude.summarizeComparison(table);
    await ioRedis.set(key, JSON.stringify(sentences), 'EX', 7 * 24 * 3600);
    return { sentences };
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
