import { Injectable, Logger } from '@nestjs/common';
import { TemporalService } from 'nestjs-temporal-core';
import { TypedSearchAttributes } from '@temporalio/common';
import { organizationId } from '@gitroom/nestjs-libraries/temporal/temporal.search.attribute';
import { CaptionMemoryRepository } from '@gitroom/nestjs-libraries/database/prisma/captions/caption.memory.repository';
import { ClaudeService } from '@gitroom/nestjs-libraries/claude/claude.service';
import {
  BrandProfileDto,
  UpdateAiRuleDto,
} from '@gitroom/nestjs-libraries/dtos/captions/captions.dto';
import { NotFoundException } from '@nestjs/common';

// How different two texts are, 0 (same) to 1 (all new), by words
export const editDistance = (before: string, after: string) => {
  const a = before.split(/\s+/).filter(Boolean);
  const b = after.split(/\s+/).filter(Boolean);
  if (!a.length && !b.length) {
    return 0;
  }
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    previous = current;
  }
  return previous[b.length] / Math.max(a.length, b.length);
};

const stripHtml = (html: string) =>
  html
    .replace(/<\/p>\s*<p>/g, '\n')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();

// engagement from a 7-day snapshot, when there is one
const engagementOf = (metrics: unknown) => {
  const value = (metrics as Record<string, number> | null)?.engagementRate;
  return typeof value === 'number' ? value : null;
};

@Injectable()
export class CaptionMemoryService {
  private _logger = new Logger(CaptionMemoryService.name);

  constructor(
    private _memoryRepository: CaptionMemoryRepository,
    private _claudeService: ClaudeService,
    private _temporalService: TemporalService
  ) {}

  async getBrandProfile(org: string) {
    const row = await this._memoryRepository.getBrandProfile(org);
    return {
      profile: (row?.profile as Record<string, any>) || {},
      updatedAt: row?.updatedAt || null,
    };
  }

  async saveBrandProfile(org: string, body: BrandProfileDto) {
    const profile = Object.fromEntries(
      Object.entries(body).filter(([, value]) =>
        Array.isArray(value) ? value.length : !!value
      )
    );
    const row = await this._memoryRepository.saveBrandProfile(org, profile);
    return { profile: row.profile, updatedAt: row.updatedAt };
  }

  // 2 or 3 past posts for the writer: same niche first, then the best
  // results after 7 days, then the newest
  async examplesFor(org: string, provider: string, niche?: string | null) {
    const list = await this._memoryRepository.getExamples(org, provider);
    const wanted = (niche || '').trim().toLowerCase();
    return list
      .map((p) => ({
        text: p.finalText,
        sameNiche: !!wanted && (p.niche || '').trim().toLowerCase() === wanted,
        engagement: engagementOf(p.metrics7d),
        time: new Date(p.publishedAt).getTime(),
      }))
      .sort(
        (a, b) =>
          Number(b.sameNiche) - Number(a.sameNiche) ||
          (b.engagement ?? -1) - (a.engagement ?? -1) ||
          b.time - a.time
      )
      .slice(0, 3)
      .map((p) => p.text.slice(0, 1500));
  }

  // Keeps the final text of every published Upload & Schedule post
  async collectExamples(org: string) {
    const list = await this._memoryRepository.publishedWithoutExample(org);
    for (const post of list) {
      await this._memoryRepository.createExample(org, {
        postId: post.postId,
        integrationId: post.integrationId,
        provider: post.provider,
        niche: post.niche,
        finalText: stripHtml(post.content),
        publishedAt: post.publishedAt,
      });
    }
    return list.length;
  }

  // Edit distance per platform: the average for each of the last weeks
  async editDistances(org: string, weeks = 8) {
    const since = new Date(Date.now() - weeks * 7 * 24 * 3600 * 1000);
    const rows = await this._memoryRepository.getEditDistances(org, since);
    const groups: Record<string, Record<string, number[]>> = {};
    for (const row of rows) {
      const date = new Date(row.createdAt);
      const monday = new Date(date);
      monday.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
      const week = monday.toISOString().slice(0, 10);
      const provider = row.draft.provider;
      ((groups[provider] ||= {})[week] ||= []).push(row.distance!);
    }
    return Object.entries(groups).map(([provider, byWeek]) => ({
      provider,
      weeks: Object.entries(byWeek)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([week, values]) => ({
          week,
          posts: values.length,
          average: values.reduce((all, p) => all + p, 0) / values.length,
        })),
    }));
  }

  // Asks the learning workflow to look at new edits (after scheduling)
  async requestLearning(org: string) {
    try {
      await this._temporalService.client
        .getRawClient()
        ?.workflow.signalWithStart('captionLearningWorkflow', {
          workflowId: 'caption_learning_' + org,
          signal: 'learn',
          signalArgs: [],
          taskQueue: 'main',
          workflowIdConflictPolicy: 'USE_EXISTING',
          args: [{ organizationId: org }],
          typedSearchAttributes: new TypedSearchAttributes([
            { key: organizationId, value: org },
          ]),
        });
    } catch (err) {
      this._logger.warn(`Could not start the learning job: ${err}`);
    }
  }

  async updateRule(org: string, id: string, body: UpdateAiRuleDto) {
    const updated = await this._memoryRepository.updateRule(org, id, {
      text: body.text.trim(),
      provider: body.provider || null,
      field: body.field || null,
    });
    if (!updated) {
      throw new NotFoundException('Rule not found');
    }
    return { saved: true };
  }

  // 7-day results of a published post, so the best examples go first
  setExampleMetrics(postId: string, metrics: Record<string, number | null>) {
    return this._memoryRepository.setExampleMetrics(postId, metrics);
  }

  listExamples(org: string) {
    return this._memoryRepository.listExamples(org);
  }

  async setExampleEnabled(org: string, id: string, enabled: boolean) {
    if (!(await this._memoryRepository.setExampleEnabled(org, id, enabled))) {
      throw new NotFoundException('Example not found');
    }
    return { saved: true };
  }

  nichesForPosts(org: string, postIds: string[]) {
    return this._memoryRepository.nichesForPosts(org, postIds);
  }

  getInsightRules(org: string) {
    return this._memoryRepository.getInsightRules(org);
  }

  setInsightRule(
    org: string,
    values: { insightKey: string; provider: string; text: string },
    on: boolean
  ) {
    return this._memoryRepository.setInsightRule(org, values, on);
  }

  organizationsToLearn() {
    return this._memoryRepository.organizationsToLearn();
  }

  // The learning job for one workspace: explain each edit, merge what it
  // says into the rules, then keep published posts as examples
  async learn(org: string) {
    let found = 0;
    for (let round = 0; round < 5; round++) {
      const signals = await this._memoryRepository.getUnprocessedSignals(
        org,
        20
      );
      if (!signals.length) {
        break;
      }
      for (const signal of signals) {
        const useful =
          (signal.kind === 'final' && signal.before !== signal.after) ||
          (signal.kind === 'instruction' && !!signal.instruction);
        if (!useful) {
          continue;
        }
        try {
          found += await this.learnFrom(org, {
            provider: signal.draft.provider,
            niche: signal.draft.generation.niche,
            before: signal.before,
            after: signal.after,
            instruction: signal.instruction,
          });
        } catch (err) {
          this._logger.warn(`Learning from signal ${signal.id} failed: ${err}`);
        }
      }
      await this._memoryRepository.markProcessed(signals.map((p) => p.id));
    }
    const examples = await this.collectExamples(org);
    return { rules: found, examples };
  }

  private async learnFrom(
    org: string,
    signal: {
      provider: string;
      niche: string | null;
      before: string | null;
      after: string | null;
      instruction: string | null;
    }
  ) {
    const explanation = await this._claudeService.explainEdit({
      platform: signal.provider,
      before: signal.before,
      after: signal.after,
      instruction: signal.instruction,
    });

    let count = 0;
    for (const candidate of explanation.rules.slice(0, 3)) {
      const text = candidate.text.trim().slice(0, 500);
      if (text.length < 3) {
        continue;
      }
      const provider = candidate.allPlatforms ? null : signal.provider;
      const field = candidate.field === 'any' ? null : candidate.field;
      const existing = await this._memoryRepository.getRulesInScope(
        org,
        provider,
        field
      );
      const merge = await this._claudeService.mergeRule(
        text,
        existing.map((p) => ({ id: p.id, text: p.text }))
      );
      const match = existing.find((p) => p.id === merge.ruleId);

      if (
        (merge.action === 'strengthen' || merge.action === 'rewrite') &&
        match
      ) {
        // a typed rule keeps the user's own words
        const rewrite =
          merge.action === 'rewrite' && match.source === 'learned'
            ? merge.text.trim().slice(0, 500) || undefined
            : undefined;
        await this._memoryRepository.strengthenRule(org, match.id, rewrite);
      } else {
        const created = await this._memoryRepository.addLearnedRule(org, {
          text: merge.text.trim().slice(0, 500) || text,
          provider,
          field,
          niche: signal.niche,
        });
        if (merge.action === 'retire' && match) {
          await this._memoryRepository.weakenRule(org, match.id, created.id);
        }
      }
      count++;
    }
    return count;
  }
}
