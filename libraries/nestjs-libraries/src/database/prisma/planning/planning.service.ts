import { Injectable } from '@nestjs/common';
import dayjs from 'dayjs';
import { PlanningRepository } from '@gitroom/nestjs-libraries/database/prisma/planning/planning.repository';
import { InsightsService } from '@gitroom/nestjs-libraries/database/prisma/post-metrics/insights.service';
import {
  PlanningRangeDto,
  PostingGoalDto,
} from '@gitroom/nestjs-libraries/dtos/planning/planning.dto';

// a channel with nothing posted or scheduled for this many days is a gap
const GAP_DAYS = 5;
// this many posts on one channel within the window is crowded
const CROWDED_POSTS = 3;
const CROWDED_HOURS = 2;

@Injectable()
export class PlanningService {
  constructor(
    private _planningRepository: PlanningRepository,
    private _insightsService: InsightsService
  ) {}

  // Suggested slots for the calendar: each connected platform's strongest
  // times from its own results, once it has enough published posts
  async bestSlots(orgId: string, tz: string) {
    const integrations = await this._planningRepository.getActiveIntegrations(
      orgId
    );
    const providers = [
      ...new Set(integrations.map((p) => p.providerIdentifier)),
    ];
    const slots = await Promise.all(
      providers.map(async (provider) => [
        provider,
        await this._insightsService.bestSlots(orgId, provider, tz),
      ])
    );
    return Object.fromEntries(
      slots.filter(([, list]) => (list as any[]).length)
    );
  }

  // each goal with how many posts its channel has in the given week
  async getGoals(orgId: string, range: PlanningRangeDto) {
    const [goals, counts] = await Promise.all([
      this._planningRepository.getGoals(orgId),
      this._planningRepository.countPostsByIntegration(
        orgId,
        new Date(range.startDate),
        new Date(range.endDate)
      ),
    ]);

    const done = new Map(counts.map((c) => [c.integrationId, c._count._all]));
    return goals.map((goal) => ({
      id: goal.id,
      perWeek: goal.perWeek,
      done: done.get(goal.integration.id) || 0,
      integration: goal.integration,
    }));
  }

  async saveGoal(orgId: string, body: PostingGoalDto) {
    const integrations = await this._planningRepository.getActiveIntegrations(
      orgId
    );
    if (!integrations.some((i) => i.id === body.integrationId)) {
      return null;
    }
    return this._planningRepository.upsertGoal(
      orgId,
      body.integrationId,
      body.perWeek
    );
  }

  async deleteGoal(orgId: string, id: string) {
    await this._planningRepository.deleteGoal(orgId, id);
  }

  // channels left quiet for a while, and channels with posts bunched together
  // in the period the calendar shows
  async getWarnings(orgId: string, range: PlanningRangeDto) {
    const [integrations, lastPosts, times] = await Promise.all([
      this._planningRepository.getActiveIntegrations(orgId),
      this._planningRepository.lastPostByIntegration(orgId),
      this._planningRepository.getPostTimes(
        orgId,
        new Date(range.startDate),
        new Date(range.endDate)
      ),
    ]);

    const now = dayjs();
    const last = new Map(
      lastPosts.map((p) => [p.integrationId, p._max.publishDate])
    );

    // a channel that never had a post is new, not quiet
    const gaps = integrations
      .filter((integration) => last.get(integration.id))
      .map((integration) => {
        const lastPostAt = dayjs(last.get(integration.id)!);
        return {
          integration,
          lastPostAt: lastPostAt.toISOString(),
          days: now.diff(lastPostAt, 'day'),
        };
      })
      .filter((gap) => gap.days >= GAP_DAYS)
      .sort((a, b) => b.days - a.days);

    const byIntegration = new Map<string, Date[]>();
    for (const time of times) {
      byIntegration.set(time.integrationId, [
        ...(byIntegration.get(time.integrationId) || []),
        time.publishDate,
      ]);
    }

    const crowded = integrations.flatMap((integration) => {
      const dates = byIntegration.get(integration.id) || [];
      for (let i = 0; i + CROWDED_POSTS - 1 < dates.length; i++) {
        const first = dayjs(dates[i]);
        const end = dayjs(dates[i + CROWDED_POSTS - 1]);
        if (end.diff(first, 'minute') <= CROWDED_HOURS * 60) {
          const count = dates.filter((d) => {
            const at = dayjs(d);
            return (
              !at.isBefore(first) &&
              at.diff(first, 'minute') <= CROWDED_HOURS * 60
            );
          }).length;
          return [{ integration, startsAt: first.toISOString(), count }];
        }
      }
      return [];
    });

    return { gaps, crowded, gapDays: GAP_DAYS, crowdedHours: CROWDED_HOURS };
  }
}
