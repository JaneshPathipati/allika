import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';

const integrationSelect = {
  id: true,
  name: true,
  picture: true,
  providerIdentifier: true,
} as const;

// a post that counts for the calendar: not deleted, not failed, not a
// comment or thread reply of another post
const countedPost: Prisma.PostWhereInput = {
  deletedAt: null,
  parentPostId: null,
  state: { not: 'ERROR' },
};

@Injectable()
export class PlanningRepository {
  constructor(
    private _goal: PrismaRepository<'postingGoal'>,
    private _post: PrismaRepository<'post'>,
    private _integration: PrismaRepository<'integration'>
  ) {}

  getActiveIntegrations(orgId: string) {
    return this._integration.model.integration.findMany({
      where: {
        organizationId: orgId,
        deletedAt: null,
        disabled: false,
        inBetweenSteps: false,
      },
      select: integrationSelect,
    });
  }

  getGoals(orgId: string) {
    return this._goal.model.postingGoal.findMany({
      where: {
        organizationId: orgId,
        deletedAt: null,
        integration: { deletedAt: null },
      },
      select: {
        id: true,
        perWeek: true,
        integration: { select: integrationSelect },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async upsertGoal(orgId: string, integrationId: string, perWeek: number) {
    const existing = await this._goal.model.postingGoal.findFirst({
      where: { organizationId: orgId, integrationId, deletedAt: null },
      select: { id: true },
    });

    if (existing) {
      return this._goal.model.postingGoal.update({
        where: { id: existing.id },
        data: { perWeek },
        select: { id: true },
      });
    }

    return this._goal.model.postingGoal.create({
      data: { organizationId: orgId, integrationId, perWeek },
      select: { id: true },
    });
  }

  deleteGoal(orgId: string, id: string) {
    return this._goal.model.postingGoal.updateMany({
      where: { id, organizationId: orgId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
  }

  countPostsByIntegration(orgId: string, from: Date, to: Date) {
    return this._post.model.post.groupBy({
      by: ['integrationId'],
      where: {
        organizationId: orgId,
        publishDate: { gte: from, lt: to },
        ...countedPost,
      },
      _count: { _all: true },
    });
  }

  // the latest post per channel, scheduled ones included
  lastPostByIntegration(orgId: string) {
    return this._post.model.post.groupBy({
      by: ['integrationId'],
      where: { organizationId: orgId, ...countedPost },
      _max: { publishDate: true },
    });
  }

  getPostTimes(orgId: string, from: Date, to: Date) {
    return this._post.model.post.findMany({
      where: {
        organizationId: orgId,
        publishDate: { gte: from, lt: to },
        ...countedPost,
      },
      select: { integrationId: true, publishDate: true },
      orderBy: { publishDate: 'asc' },
    });
  }
}
