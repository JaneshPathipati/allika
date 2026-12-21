import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import {
  AiRuleDto,
  GenerateCaptionsDto,
} from '@gitroom/nestjs-libraries/dtos/captions/captions.dto';
import {
  Caption,
  ContentCard,
} from '@gitroom/nestjs-libraries/claude/claude.service';

const draftSelect = {
  id: true,
  integrationId: true,
  provider: true,
  title: true,
  text: true,
  hashtags: true,
  tags: true,
} as const;

@Injectable()
export class CaptionRepository {
  constructor(
    private _generation: PrismaRepository<'captionGeneration'>,
    private _draft: PrismaRepository<'captionDraft'>,
    private _signal: PrismaRepository<'captionSignal'>,
    private _rule: PrismaRepository<'aiRule'>,
    private _media: PrismaRepository<'media'>,
    private _integration: PrismaRepository<'integration'>
  ) {}

  getMedia(org: string, id: string) {
    return this._media.model.media.findFirst({
      where: { id, organizationId: org, deletedAt: null },
      select: { id: true, path: true, thumbnail: true, type: true },
    });
  }

  // Only what the caption writer needs: never the tokens
  // every active channel of the organization when no ids are given
  getIntegrations(org: string, ids?: string[]) {
    return this._integration.model.integration.findMany({
      where: {
        ...(ids ? { id: { in: ids } } : {}),
        organizationId: org,
        deletedAt: null,
        disabled: false,
      },
      select: {
        id: true,
        name: true,
        providerIdentifier: true,
        additionalSettings: true,
      },
    });
  }

  getActiveRules(org: string) {
    return this._rule.model.aiRule.findMany({
      where: { organizationId: org, status: 'active', deletedAt: null },
      select: {
        id: true,
        text: true,
        provider: true,
        field: true,
        source: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  createGeneration(
    org: string,
    body: GenerateCaptionsDto,
    contentCard: ContentCard & { transcript: string },
    drafts: (Caption & { integrationId: string; provider: string })[]
  ) {
    return this._generation.model.captionGeneration.create({
      data: {
        organizationId: org,
        mediaId: body.mediaId || null,
        brief: body.brief,
        niche: body.niche || null,
        tone: body.tone || null,
        language: body.language || null,
        callToAction: body.callToAction || null,
        audience: body.audience || null,
        mustInclude: body.mustInclude || null,
        hashtagsInComment: !!body.hashtagsInComment,
        contentCard: contentCard as unknown as Prisma.InputJsonValue,
        drafts: {
          create: drafts.map((p) => ({
            integrationId: p.integrationId,
            provider: p.provider,
            title: p.title || null,
            text: p.text,
            hashtags: p.hashtags,
            tags: p.tags,
          })),
        },
      },
      select: { id: true, drafts: { select: draftSelect } },
    });
  }

  getDraft(org: string, id: string) {
    return this._draft.model.captionDraft.findFirst({
      where: { id, generation: { organizationId: org, deletedAt: null } },
      select: {
        ...draftSelect,
        generation: {
          select: {
            brief: true,
            niche: true,
            tone: true,
            language: true,
            callToAction: true,
            audience: true,
            mustInclude: true,
            contentCard: true,
          },
        },
      },
    });
  }

  // what the generation was scheduled as: its post group, timing and
  // whether the posts wait for approval
  // Links each draft to the post it was scheduled as, so results can be
  // traced back to the text the AI wrote
  async markScheduled(
    org: string,
    id: string,
    values: {
      postingMode: string;
      needsApproval: boolean;
      posts: { draftId: string; postId: string }[];
    }
  ) {
    const { count } = await this._generation.model.captionGeneration.updateMany(
      {
        where: { id, organizationId: org, deletedAt: null },
        data: {
          postingMode: values.postingMode,
          needsApproval: values.needsApproval,
        },
      }
    );
    if (!count) {
      return false;
    }
    for (const post of values.posts) {
      await this._draft.model.captionDraft.updateMany({
        where: { id: post.draftId, generationId: id },
        data: { postId: post.postId },
      });
    }
    return true;
  }

  updateDraft(id: string, caption: Caption) {
    return this._draft.model.captionDraft.update({
      where: { id },
      data: {
        title: caption.title || null,
        text: caption.text,
        hashtags: caption.hashtags,
        tags: caption.tags,
      },
      select: draftSelect,
    });
  }

  addSignal(
    org: string,
    draftId: string,
    kind: 'edit' | 'instruction' | 'regenerate' | 'final',
    values: {
      before?: string;
      after?: string;
      instruction?: string;
      distance?: number;
    }
  ) {
    return this._signal.model.captionSignal.create({
      data: {
        organizationId: org,
        draftId,
        kind,
        before: values.before ?? null,
        after: values.after ?? null,
        instruction: values.instruction ?? null,
        distance: values.distance ?? null,
      },
      select: { id: true },
    });
  }

  getRules(org: string) {
    return this._rule.model.aiRule.findMany({
      where: { organizationId: org, deletedAt: null },
      select: {
        id: true,
        text: true,
        provider: true,
        field: true,
        source: true,
        status: true,
        evidence: true,
        confidence: true,
        niche: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  createRule(org: string, body: AiRuleDto) {
    return this._rule.model.aiRule.create({
      data: {
        organizationId: org,
        text: body.text,
        provider: body.provider || null,
        field: body.field || null,
        source: 'typed',
        status: 'active',
      },
      select: { id: true },
    });
  }

  async setRuleStatus(org: string, id: string, status: string) {
    await this._rule.model.aiRule.updateMany({
      where: { id, organizationId: org, deletedAt: null },
      data: { status },
    });
  }

  async deleteRule(org: string, id: string) {
    await this._rule.model.aiRule.updateMany({
      where: { id, organizationId: org, deletedAt: null },
      data: { deletedAt: new Date() },
    });
  }
}
