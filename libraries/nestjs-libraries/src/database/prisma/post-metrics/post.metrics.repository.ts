import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { PostMetricKey } from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';

export type PostMetricValues = Record<PostMetricKey, number | null>;

const metricSelect = {
  postId: true,
  integrationId: true,
  provider: true,
  batch: true,
  ageBucket: true,
  capturedAt: true,
  views: true,
  likes: true,
  comments: true,
  shares: true,
  saves: true,
  follows: true,
} as const;

// the channel fields the metrics job needs, never its token
const integrationSelect = {
  id: true,
  name: true,
  picture: true,
  providerIdentifier: true,
  disabled: true,
  deletedAt: true,
  refreshNeeded: true,
} as const;

@Injectable()
export class PostMetricsRepository {
  constructor(
    private _post: PrismaRepository<'post'>,
    private _snapshot: PrismaRepository<'postMetricSnapshot'>
  ) {}

  // Published root posts of every workspace since a date, newest first
  publishedSince(since: Date, take: number, org?: string) {
    return this._post.model.post.findMany({
      where: {
        ...(org ? { organizationId: org } : {}),
        state: 'PUBLISHED',
        deletedAt: null,
        parentPostId: null,
        releaseId: { not: null },
        OR: [
          { publishedAt: { gte: since } },
          { publishedAt: null, publishDate: { gte: since } },
        ],
      },
      select: {
        id: true,
        organizationId: true,
        batchId: true,
        group: true,
        content: true,
        image: true,
        publishDate: true,
        publishedAt: true,
        integration: { select: integrationSelect },
      },
      orderBy: { publishDate: 'desc' },
      take,
    });
  }

  // The posts made together for several channels
  batchPosts(org: string, batch: string) {
    return this._post.model.post.findMany({
      where: {
        organizationId: org,
        state: 'PUBLISHED',
        deletedAt: null,
        parentPostId: null,
        OR: [{ batchId: batch }, { batchId: null, group: batch }],
      },
      select: {
        id: true,
        organizationId: true,
        batchId: true,
        group: true,
        content: true,
        image: true,
        publishDate: true,
        publishedAt: true,
        releaseURL: true,
        integration: { select: integrationSelect },
      },
      orderBy: { publishDate: 'asc' },
    });
  }

  getSnapshots(postIds: string[]) {
    return this._snapshot.model.postMetricSnapshot.findMany({
      where: { postId: { in: postIds } },
      select: metricSelect,
    });
  }

  // Every snapshot of one age in a workspace since a date: "your average"
  snapshotsSince(org: string, ageBucket: string, since: Date) {
    return this._snapshot.model.postMetricSnapshot.findMany({
      where: { organizationId: org, ageBucket, capturedAt: { gte: since } },
      select: metricSelect,
    });
  }

  // "latest" is overwritten each time; an age bucket keeps its first capture
  saveSnapshot(
    target: {
      organizationId: string;
      postId: string;
      integrationId: string;
      provider: string;
      batch: string;
    },
    ageBucket: string,
    metrics: PostMetricValues,
    raw: Prisma.InputJsonValue
  ) {
    const data = { ...metrics, raw, capturedAt: new Date() };
    return this._snapshot.model.postMetricSnapshot.upsert({
      where: { postId_ageBucket: { postId: target.postId, ageBucket } },
      create: { ...target, ageBucket, ...data },
      update: ageBucket === 'latest' ? data : {},
      select: { id: true },
    });
  }

  // Insights: every post's latest numbers, with what it said and when
  async latestWithPosts(org: string, since: Date, take: number) {
    const snapshots = await this._snapshot.model.postMetricSnapshot.findMany({
      where: { organizationId: org, ageBucket: 'latest' },
      select: metricSelect,
      orderBy: { capturedAt: 'desc' },
      take,
    });
    if (!snapshots.length) {
      return [];
    }
    const posts = await this._post.model.post.findMany({
      where: {
        id: { in: snapshots.map((p) => p.postId) },
        organizationId: org,
        deletedAt: null,
        OR: [
          { publishedAt: { gte: since } },
          { publishedAt: null, publishDate: { gte: since } },
        ],
      },
      select: { id: true, content: true, publishDate: true, publishedAt: true },
    });
    const byId = new Map(posts.map((p) => [p.id, p]));
    return snapshots
      .filter((p) => byId.has(p.postId))
      .map((p) => ({ ...p, post: byId.get(p.postId)! }));
  }
}
