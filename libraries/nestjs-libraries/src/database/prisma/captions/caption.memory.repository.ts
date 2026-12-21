import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';

// What the writer remembers about a workspace: brand profile, past posts as
// examples, and the rules the learning job finds in the user's edits
@Injectable()
export class CaptionMemoryRepository {
  constructor(
    private _brand: PrismaRepository<'brandProfile'>,
    private _example: PrismaRepository<'postExample'>,
    private _signal: PrismaRepository<'captionSignal'>,
    private _rule: PrismaRepository<'aiRule'>,
    private _draft: PrismaRepository<'captionDraft'>,
    private _post: PrismaRepository<'post'>
  ) {}

  async getBrandProfile(org: string) {
    const row = await this._brand.model.brandProfile.findUnique({
      where: { organizationId: org },
      select: { profile: true, updatedAt: true },
    });
    return row;
  }

  saveBrandProfile(org: string, profile: Prisma.InputJsonValue) {
    return this._brand.model.brandProfile.upsert({
      where: { organizationId: org },
      create: { organizationId: org, profile },
      update: { profile },
      select: { profile: true, updatedAt: true },
    });
  }

  // the most recent examples on a platform; the service ranks them
  getExamples(org: string, provider: string) {
    return this._example.model.postExample.findMany({
      where: { organizationId: org, provider, disabled: false },
      select: {
        finalText: true,
        niche: true,
        metrics7d: true,
        publishedAt: true,
      },
      orderBy: { publishedAt: 'desc' },
      take: 50,
    });
  }

  // Published posts written with Upload & Schedule that are not examples yet
  async publishedWithoutExample(org: string) {
    const drafts = await this._draft.model.captionDraft.findMany({
      where: { postId: { not: null }, generation: { organizationId: org } },
      select: {
        postId: true,
        integrationId: true,
        provider: true,
        generation: { select: { niche: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    if (!drafts.length) {
      return [];
    }
    const ids = drafts.map((p) => p.postId!);
    const [posts, existing] = await Promise.all([
      this._post.model.post.findMany({
        where: {
          id: { in: ids },
          organizationId: org,
          state: 'PUBLISHED',
          deletedAt: null,
        },
        select: {
          id: true,
          content: true,
          publishedAt: true,
          publishDate: true,
        },
      }),
      this._example.model.postExample.findMany({
        where: { postId: { in: ids } },
        select: { postId: true },
      }),
    ]);
    const known = new Set(existing.map((p) => p.postId));
    return posts
      .filter((p) => !known.has(p.id))
      .map((post) => {
        const draft = drafts.find((p) => p.postId === post.id)!;
        return {
          postId: post.id,
          content: post.content,
          publishedAt: post.publishedAt || post.publishDate,
          integrationId: draft.integrationId,
          provider: draft.provider,
          niche: draft.generation.niche,
        };
      });
  }

  createExample(
    org: string,
    values: {
      postId: string;
      integrationId: string;
      provider: string;
      niche: string | null;
      finalText: string;
      publishedAt: Date;
    }
  ) {
    return this._example.model.postExample.upsert({
      where: { postId: values.postId },
      create: { organizationId: org, ...values },
      update: {},
      select: { id: true },
    });
  }

  async setExampleMetrics(postId: string, metrics: Prisma.InputJsonValue) {
    await this._example.model.postExample.updateMany({
      where: { postId },
      data: { metrics7d: metrics },
    });
  }

  // Workspaces with edits the learning job has not looked at yet
  async organizationsToLearn() {
    const rows = await this._signal.model.captionSignal.findMany({
      where: { processed: false },
      select: { organizationId: true },
      distinct: ['organizationId'],
      take: 500,
    });
    return rows.map((p) => p.organizationId);
  }

  getUnprocessedSignals(org: string, take: number) {
    return this._signal.model.captionSignal.findMany({
      where: { organizationId: org, processed: false },
      select: {
        id: true,
        kind: true,
        before: true,
        after: true,
        instruction: true,
        draft: {
          select: { provider: true, generation: { select: { niche: true } } },
        },
      },
      orderBy: { createdAt: 'asc' },
      take,
    });
  }

  async markProcessed(ids: string[]) {
    if (!ids.length) {
      return;
    }
    await this._signal.model.captionSignal.updateMany({
      where: { id: { in: ids } },
      data: { processed: true },
    });
  }

  // Rules that could match a new one: same platform (or all) and field
  getRulesInScope(org: string, provider: string | null, field: string | null) {
    return this._rule.model.aiRule.findMany({
      where: {
        organizationId: org,
        deletedAt: null,
        status: { in: ['active', 'suggested'] },
        provider,
        field,
      },
      select: {
        id: true,
        text: true,
        source: true,
        status: true,
        confidence: true,
      },
      take: 30,
    });
  }

  addLearnedRule(
    org: string,
    values: {
      text: string;
      provider: string | null;
      field: string | null;
      niche: string | null;
    }
  ) {
    return this._rule.model.aiRule.create({
      data: {
        organizationId: org,
        ...values,
        source: 'learned',
        status: 'suggested',
        evidence: 1,
        confidence: 0.6,
      },
      select: { id: true },
    });
  }

  async strengthenRule(org: string, id: string, text?: string) {
    const rule = await this._rule.model.aiRule.findFirst({
      where: { id, organizationId: org, deletedAt: null },
      select: { evidence: true, confidence: true, status: true, source: true },
    });
    if (!rule) {
      return false;
    }
    await this._rule.model.aiRule.update({
      where: { id },
      data: {
        evidence: rule.evidence + 1,
        confidence: Math.min(1, rule.confidence + 0.15),
        // a learned rule seen in 3 posts applies without waiting for Accept
        ...(rule.source === 'learned' &&
        rule.status === 'suggested' &&
        rule.evidence + 1 >= 3
          ? { status: 'active' }
          : {}),
        ...(text ? { text } : {}),
      },
    });
    return true;
  }

  // A learned rule the user undid: less sure of it, off when it keeps happening
  async weakenRule(org: string, id: string, supersededById: string) {
    const rule = await this._rule.model.aiRule.findFirst({
      where: { id, organizationId: org, deletedAt: null, source: 'learned' },
      select: { confidence: true },
    });
    if (!rule) {
      return;
    }
    const confidence = Math.max(0, rule.confidence - 0.4);
    await this._rule.model.aiRule.update({
      where: { id },
      data: {
        confidence,
        ...(confidence < 0.5 ? { status: 'off', supersededById } : {}),
      },
    });
  }

  async updateRule(
    org: string,
    id: string,
    values: { text: string; provider: string | null; field: string | null }
  ) {
    const { count } = await this._rule.model.aiRule.updateMany({
      where: { id, organizationId: org, deletedAt: null },
      data: values,
    });
    return count > 0;
  }

  // How much users changed the AI's text, per platform and week
  getEditDistances(org: string, since: Date) {
    return this._signal.model.captionSignal.findMany({
      where: {
        organizationId: org,
        kind: 'final',
        distance: { not: null },
        createdAt: { gte: since },
      },
      select: {
        distance: true,
        createdAt: true,
        draft: { select: { provider: true } },
      },
    });
  }

  // Insights → AI caption memory
  listExamples(org: string) {
    return this._example.model.postExample.findMany({
      where: { organizationId: org },
      select: {
        id: true,
        postId: true,
        provider: true,
        niche: true,
        finalText: true,
        disabled: true,
        publishedAt: true,
      },
      orderBy: { publishedAt: 'desc' },
      take: 300,
    });
  }

  async setExampleEnabled(org: string, id: string, enabled: boolean) {
    const { count } = await this._example.model.postExample.updateMany({
      where: { id, organizationId: org },
      data: { disabled: !enabled },
    });
    return count > 0;
  }

  // the niche each post was written for (Upload & Schedule brief)
  async nichesForPosts(org: string, postIds: string[]) {
    const drafts = await this._draft.model.captionDraft.findMany({
      where: { postId: { in: postIds }, generation: { organizationId: org } },
      select: { postId: true, generation: { select: { niche: true } } },
    });
    return new Map(
      drafts.map((p) => [p.postId!, (p.generation.niche || '').trim() || null])
    );
  }

  getInsightRules(org: string) {
    return this._rule.model.aiRule.findMany({
      where: { organizationId: org, deletedAt: null, insightKey: { not: null } },
      select: { id: true, insightKey: true, status: true },
    });
  }

  // a finding switched on in Insights becomes (or turns back on) a rule
  async setInsightRule(
    org: string,
    values: { insightKey: string; provider: string; text: string },
    on: boolean
  ) {
    const existing = await this._rule.model.aiRule.findFirst({
      where: { organizationId: org, insightKey: values.insightKey, deletedAt: null },
      select: { id: true },
    });
    if (existing) {
      await this._rule.model.aiRule.update({
        where: { id: existing.id },
        data: { status: on ? 'active' : 'off', ...(on ? { text: values.text } : {}) },
      });
      return;
    }
    if (!on) {
      return;
    }
    await this._rule.model.aiRule.create({
      data: {
        organizationId: org,
        text: values.text,
        provider: values.provider,
        source: 'insight',
        status: 'active',
        insightKey: values.insightKey,
      },
    });
  }
}
