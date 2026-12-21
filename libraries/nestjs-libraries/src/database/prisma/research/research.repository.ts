import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';

@Injectable()
export class ResearchRepository {
  constructor(
    private _cache: PrismaRepository<'researchCache'>,
    private _stat: PrismaRepository<'hashtagStat'>,
    private _snapshot: PrismaRepository<'postMetricSnapshot'>,
    private _post: PrismaRepository<'post'>
  ) {}

  // a source's answer, only while it is fresh
  async getCached(source: string, query: string, region: string) {
    const row = await this._cache.model.researchCache.findUnique({
      where: { source_query_region: { source, query, region } },
      select: { result: true, expiresAt: true },
    });
    return row && row.expiresAt > new Date() ? row.result : null;
  }

  saveCached(
    source: string,
    query: string,
    region: string,
    result: unknown,
    expiresAt: Date
  ) {
    const data = { result: result as Prisma.InputJsonValue, expiresAt };
    return this._cache.model.researchCache.upsert({
      where: { source_query_region: { source, query, region } },
      create: { source, query, region, ...data },
      update: data,
      select: { id: true },
    });
  }

  deleteExpired() {
    return this._cache.model.researchCache.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
  }

  lastStatUpdate(org: string) {
    return this._stat.model.hashtagStat.findFirst({
      where: { organizationId: org },
      orderBy: { updatedAt: 'desc' },
      select: { updatedAt: true },
    });
  }

  getStats(org: string, platform: string) {
    return this._stat.model.hashtagStat.findMany({
      where: { organizationId: org, platform },
      select: {
        hashtag: true,
        niche: true,
        uses: true,
        averageEngagementRate: true,
      },
    });
  }

  async replaceStats(
    org: string,
    stats: {
      hashtag: string;
      platform: string;
      niche: string;
      uses: number;
      averageEngagementRate: number | null;
      lastUsed: Date;
    }[]
  ) {
    // a rebuild from the posts' numbers: stale rows go, current ones come in
    await this._stat.model.hashtagStat.deleteMany({
      where: { organizationId: org },
    });
    if (stats.length) {
      await this._stat.model.hashtagStat.createMany({
        data: stats.map((p) => ({ ...p, organizationId: org })),
        skipDuplicates: true,
      });
    }
  }

  // published posts with their 7-day numbers, for the hashtag stats
  async weekResults(org: string) {
    const snapshots = await this._snapshot.model.postMetricSnapshot.findMany({
      where: { organizationId: org, ageBucket: '7d' },
      select: {
        postId: true,
        provider: true,
        views: true,
        likes: true,
        comments: true,
        shares: true,
        saves: true,
        capturedAt: true,
      },
      orderBy: { capturedAt: 'desc' },
      take: 1000,
    });
    if (!snapshots.length) {
      return [];
    }
    const posts = await this._post.model.post.findMany({
      where: {
        id: { in: snapshots.map((p) => p.postId) },
        organizationId: org,
        deletedAt: null,
      },
      select: { id: true, content: true, publishDate: true },
    });
    const byId = new Map(posts.map((p) => [p.id, p]));
    return snapshots
      .filter((p) => byId.has(p.postId))
      .map((p) => ({ ...p, post: byId.get(p.postId)! }));
  }
}
