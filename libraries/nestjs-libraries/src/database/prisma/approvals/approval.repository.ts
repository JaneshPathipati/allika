import { Injectable } from '@nestjs/common';
import { ApprovalStatus } from '@prisma/client';
import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';

const approvalSelect = {
  id: true,
  group: true,
  status: true,
  requestedById: true,
  reviewerId: true,
  decidedById: true,
  decidedAt: true,
  changeNote: true,
  heldNotifiedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class ApprovalRepository {
  constructor(
    private _approval: PrismaRepository<'postApproval'>,
    private _post: PrismaRepository<'post'>,
    private _comments: PrismaRepository<'comments'>,
    private _userOrg: PrismaRepository<'userOrganization'>
  ) {}

  getApprovals(org: string, reviewerId?: string) {
    return this._approval.model.postApproval.findMany({
      where: {
        organizationId: org,
        deletedAt: null,
        ...(reviewerId ? { reviewerId } : {}),
      },
      select: approvalSelect,
      orderBy: { updatedAt: 'desc' },
    });
  }

  getApproval(org: string, id: string) {
    return this._approval.model.postApproval.findFirst({
      where: { id, organizationId: org, deletedAt: null },
      select: approvalSelect,
    });
  }

  // the approval of the content a saved post belongs to
  getApprovalForPost(org: string, batchId: string | null, group: string) {
    return this._approval.model.postApproval.findFirst({
      where: {
        organizationId: org,
        deletedAt: null,
        group: { in: [batchId, group].filter((p): p is string => !!p) },
      },
      select: { id: true, status: true },
    });
  }

  // the key of the content of a post: its batch, or its group for posts saved
  // before batches existed
  async getContentKey(org: string, where: { group?: string; postId?: string }) {
    const post = await this._post.model.post.findFirst({
      where: {
        organizationId: org,
        deletedAt: null,
        ...(where.postId ? { id: where.postId } : { group: where.group }),
      },
      select: { batchId: true, group: true },
    });
    return post ? post.batchId || post.group : null;
  }

  upsertApproval(
    org: string,
    group: string,
    requestedById: string,
    reviewerId: string | null
  ) {
    const data = {
      status: 'IN_REVIEW' as const,
      requestedById,
      reviewerId,
      decidedById: null as string | null,
      decidedAt: null as Date | null,
      changeNote: null as string | null,
      heldNotifiedAt: null as Date | null,
      deletedAt: null as Date | null,
    };
    return this._approval.model.postApproval.upsert({
      where: { organizationId_group: { organizationId: org, group } },
      create: { organizationId: org, group, ...data },
      update: data,
      select: { id: true },
    });
  }

  async decide(
    org: string,
    id: string,
    status: ApprovalStatus,
    decidedById: string,
    changeNote: string | null
  ) {
    await this._approval.model.postApproval.updateMany({
      where: { id, organizationId: org, deletedAt: null },
      data: { status, decidedById, decidedAt: new Date(), changeNote },
    });
  }

  // an approved post that is edited needs a new review
  async backToReview(id: string) {
    await this._approval.model.postApproval.update({
      where: { id },
      data: {
        status: 'IN_REVIEW',
        decidedById: null,
        decidedAt: null,
        heldNotifiedAt: null,
      },
      select: { id: true },
    });
  }

  async setStatus(org: string, id: string, status: ApprovalStatus) {
    await this._approval.model.postApproval.updateMany({
      where: { id, organizationId: org, deletedAt: null },
      data: {
        status,
        decidedById: null,
        decidedAt: null,
        heldNotifiedAt: null,
      },
    });
  }

  async assign(org: string, id: string, reviewerId: string | null) {
    await this._approval.model.postApproval.updateMany({
      where: { id, organizationId: org, deletedAt: null },
      data: { reviewerId },
    });
  }

  // every approval still waiting whose team was not told yet, all workspaces
  waitingApprovals() {
    return this._approval.model.postApproval.findMany({
      where: {
        deletedAt: null,
        heldNotifiedAt: null,
        status: { in: ['IN_REVIEW', 'CHANGES_REQUESTED'] },
      },
      select: { ...approvalSelect, organizationId: true },
      take: 500,
    });
  }

  async markHeldNotified(id: string) {
    await this._approval.model.postApproval.update({
      where: { id },
      data: { heldNotifiedAt: new Date() },
      select: { id: true },
    });
  }

  // the first post of every channel of the contents, without the channel tokens
  getPosts(org: string, groups: string[]) {
    return this._post.model.post.findMany({
      where: {
        organizationId: org,
        deletedAt: null,
        parentPostId: null,
        OR: [{ batchId: { in: groups } }, { group: { in: groups } }],
      },
      select: {
        id: true,
        content: true,
        image: true,
        publishDate: true,
        state: true,
        group: true,
        batchId: true,
        integration: {
          select: {
            id: true,
            name: true,
            picture: true,
            providerIdentifier: true,
          },
        },
      },
      orderBy: { publishDate: 'asc' },
    });
  }

  countComments(postIds: string[]) {
    return this._comments.model.comments.groupBy({
      by: ['postId'],
      where: { postId: { in: postIds }, deletedAt: null },
      _count: { _all: true },
    });
  }

  // the team, with only what the board shows of them
  getMembers(org: string, userIds?: string[]) {
    return this._userOrg.model.userOrganization.findMany({
      where: {
        organizationId: org,
        disabled: false,
        ...(userIds ? { userId: { in: userIds } } : {}),
      },
      select: {
        user: {
          select: { id: true, name: true, lastName: true, email: true },
        },
      },
    });
  }
}
