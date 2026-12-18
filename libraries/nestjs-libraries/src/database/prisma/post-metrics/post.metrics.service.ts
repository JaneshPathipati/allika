import { Injectable, Logger } from '@nestjs/common';
import dayjs from 'dayjs';
import {
  PostMetricsRepository,
  PostMetricValues,
} from '@gitroom/nestjs-libraries/database/prisma/post-metrics/post.metrics.repository';
import { PostsService } from '@gitroom/nestjs-libraries/database/prisma/posts/posts.service';
import { IntegrationManager } from '@gitroom/nestjs-libraries/integrations/integration.manager';
import { CaptionMemoryService } from '@gitroom/nestjs-libraries/database/prisma/captions/caption.memory.service';
import {
  AnalyticsData,
  PostMetricKey,
} from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';

export const METRIC_KEYS: PostMetricKey[] = [
  'views',
  'likes',
  'comments',
  'shares',
  'saves',
  'follows',
];

export const AGE_BUCKETS = ['1h', '24h', '7d'] as const;
export type AgeBucket = (typeof AGE_BUCKETS)[number];

// The first capture inside each window is kept as that age's numbers
const WINDOWS: { bucket: AgeBucket; from: number; to: number }[] = [
  { bucket: '1h', from: 1, to: 3 },
  { bucket: '24h', from: 24, to: 36 },
  { bucket: '7d', from: 24 * 7, to: 24 * 8 },
];

// how far back the metrics job keeps posts fresh (Compare's "Last 30 days")
export const TRACKED_DAYS = 30;

export type MetricPost = {
  id: string;
  organizationId: string;
  batchId: string | null;
  group: string;
  publishDate: Date;
  publishedAt: Date | null;
  integration: {
    id: string;
    providerIdentifier: string;
    disabled: boolean;
    deletedAt: Date | null;
    refreshNeeded: boolean;
  };
};

export const batchOf = (post: { batchId: string | null; group: string }) =>
  post.batchId || post.group;

@Injectable()
export class PostMetricsService {
  private _logger = new Logger(PostMetricsService.name);

  constructor(
    private _repository: PostMetricsRepository,
    private _postsService: PostsService,
    private _integrationManager: IntegrationManager,
    private _memoryService: CaptionMemoryService
  ) {}

  // (likes + comments + shares + saves) / views; null without views
  engagementRate(metrics: Partial<PostMetricValues>) {
    if (!metrics.views) {
      return null;
    }
    const parts = [
      metrics.likes,
      metrics.comments,
      metrics.shares,
      metrics.saves,
    ];
    const known = parts.filter((p): p is number => typeof p === 'number');
    return known.length
      ? known.reduce((all, p) => all + p, 0) / metrics.views
      : null;
  }

  // The hourly job: every published post of the last 30 days whose numbers
  // are due. Calls are made one after another and capped per run.
  async captureDue(maxCalls = 200) {
    const posts = await this._repository.publishedSince(
      dayjs().subtract(TRACKED_DAYS, 'day').toDate(),
      2000
    );
    return this.capture(posts, maxCalls);
  }

  // Compare page: the posts on screen that have no numbers yet are read
  // once, whatever their age
  async captureMissing(posts: MetricPost[]) {
    const snapshots = await this._repository.getSnapshots(
      posts.map((p) => p.id)
    );
    const known = new Set(snapshots.map((p) => p.postId));
    return this.capture(
      posts.filter((p) => !known.has(p.id)),
      10,
      true
    );
  }

  private async capture(posts: MetricPost[], maxCalls: number, all = false) {
    const callable = posts.filter((post) => this.canCall(post));
    if (!callable.length) {
      return { captured: 0, waiting: 0 };
    }
    const snapshots = all
      ? []
      : await this._repository.getSnapshots(callable.map((p) => p.id));
    const due = all
      ? callable
      : callable.filter((post) =>
          this.isDue(
            post,
            snapshots.filter((p) => p.postId === post.id)
          )
        );

    let captured = 0;
    for (const post of due.slice(0, maxCalls)) {
      try {
        await this.captureOne(post);
        captured++;
      } catch (err) {
        this._logger.warn(`Metrics for post ${post.id} failed: ${err}`);
      }
    }
    return { captured, waiting: Math.max(0, due.length - maxCalls) };
  }

  private async captureOne(post: MetricPost) {
    const provider = post.integration.providerIdentifier;
    const ageHours = this.ageHours(post);
    const days = Math.min(90, Math.max(1, Math.ceil(ageHours / 24) + 1));
    const analytics = await this._postsService.checkPostAnalytics(
      post.organizationId,
      post.id,
      days
    );
    const list = Array.isArray(analytics) ? analytics : [];
    const metrics = this.normalise(provider, list);
    // An empty answer is kept for a provider that charges per read, so the
    // same post is not paid for again every hour
    if (
      !METRIC_KEYS.some((key) => metrics[key] !== null) &&
      !this._integrationManager.getSocialIntegration(provider)
        ?.metricsCheckpointsOnly
    ) {
      return;
    }
    const raw = list.map((p) => ({
      label: p.label,
      total: (p as any).total ?? p.data?.[0]?.total ?? null,
    }));
    const target = {
      organizationId: post.organizationId,
      postId: post.id,
      integrationId: post.integration.id,
      provider,
      batch: batchOf(post),
    };

    await this._repository.saveSnapshot(target, 'latest', metrics, raw);
    const window = WINDOWS.find((p) => ageHours >= p.from && ageHours < p.to);
    if (window) {
      await this._repository.saveSnapshot(target, window.bucket, metrics, raw);
      if (window.bucket === '7d') {
        // the writer ranks its examples by these
        await this._memoryService.setExampleMetrics(post.id, {
          ...metrics,
          engagementRate: this.engagementRate(metrics),
        });
      }
    }
  }

  // The provider says which of its labels hold each common metric
  normalise(provider: string, analytics: AnalyticsData[]): PostMetricValues {
    const labels =
      this._integrationManager.getSocialIntegration(provider)
        ?.postMetricLabels || {};
    const values = {} as PostMetricValues;
    for (const key of METRIC_KEYS) {
      const metric = (labels[key] || [])
        .map((label) => analytics.find((p) => p.label === label))
        .find(Boolean);
      const total = Number((metric as any)?.total ?? metric?.data?.[0]?.total);
      values[key] = metric && Number.isFinite(total) ? Math.round(total) : null;
    }
    return values;
  }

  canCall(post: MetricPost) {
    const { integration } = post;
    if (
      integration.disabled ||
      integration.deletedAt ||
      integration.refreshNeeded
    ) {
      return false;
    }
    try {
      const provider = this._integrationManager.getSocialIntegration(
        integration.providerIdentifier
      );
      return !!provider?.postAnalytics && !!provider?.postMetricLabels;
    } catch (err) {
      return false;
    }
  }

  // Due when an age window is open and not captured yet, or when the latest
  // numbers are stale (young posts change fast). A provider that charges per
  // read is only read at the age windows, plus once for an older post that
  // has no numbers at all.
  private isDue(
    post: MetricPost,
    snapshots: { ageBucket: string; capturedAt: Date }[]
  ) {
    const age = this.ageHours(post);
    const window = WINDOWS.find((p) => age >= p.from && age < p.to);
    if (window && !snapshots.some((p) => p.ageBucket === window.bucket)) {
      return true;
    }
    const latest = snapshots.find((p) => p.ageBucket === 'latest');
    const provider = this._integrationManager.getSocialIntegration(
      post.integration.providerIdentifier
    );
    if (provider?.metricsCheckpointsOnly) {
      return !latest && age >= WINDOWS[WINDOWS.length - 1].to;
    }
    if (!latest) {
      return true;
    }
    const freshHours = age < 48 ? 1 : age < 24 * 8 ? 6 : 24;
    return dayjs().diff(latest.capturedAt, 'hour', true) >= freshHours;
  }

  ageHours(post: { publishedAt: Date | null; publishDate: Date }) {
    return dayjs().diff(post.publishedAt || post.publishDate, 'minute') / 60;
  }
}
