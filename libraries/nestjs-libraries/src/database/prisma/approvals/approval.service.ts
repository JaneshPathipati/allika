import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import dayjs from 'dayjs';
import { ApprovalRepository } from '@gitroom/nestjs-libraries/database/prisma/approvals/approval.repository';
import { PostsService } from '@gitroom/nestjs-libraries/database/prisma/posts/posts.service';
import { NotificationService } from '@gitroom/nestjs-libraries/database/prisma/notifications/notification.service';
import {
  CreateApprovalDto,
  RequestChangesDto,
} from '@gitroom/nestjs-libraries/dtos/approvals/approvals.dto';

type Member = {
  user: {
    id: string;
    name: string | null;
    lastName: string | null;
    email: string;
  };
};

const toPerson = (member?: Member) =>
  member
    ? {
        id: member.user.id,
        name:
          [member.user.name, member.user.lastName]
            .filter(Boolean)
            .join(' ')
            .trim() || member.user.email,
      }
    : null;

// Posts waiting for a review are kept as drafts, so no publish workflow runs
// for them; approving schedules them the way a draft is scheduled.
@Injectable()
export class ApprovalService {
  constructor(
    private _approvalRepository: ApprovalRepository,
    private _postsService: PostsService,
    private _notificationService: NotificationService
  ) {}

  async getApprovals(org: string, userId: string, mine: boolean) {
    const approvals = await this._approvalRepository.getApprovals(
      org,
      mine ? userId : undefined
    );
    if (!approvals.length) {
      return [];
    }

    const posts = await this._approvalRepository.getPosts(
      org,
      approvals.map((p) => p.group)
    );
    const comments = await this._approvalRepository.countComments(
      posts.map((p) => p.id)
    );
    const members = await this._approvalRepository.getMembers(org, [
      ...new Set(
        approvals
          .flatMap((p) => [p.requestedById, p.reviewerId, p.decidedById])
          .filter((p): p is string => !!p)
      ),
    ]);
    const person = (id: string | null) =>
      id ? toPerson(members.find((p) => p.user.id === id)) : null;

    const list = approvals
      .map((approval) => {
        const approvalPosts = posts.filter(
          (p) => p.batchId === approval.group || p.group === approval.group
        );
        return {
          approval,
          item: {
            id: approval.id,
            group: approval.group,
            status: approval.status,
            reviewer: person(approval.reviewerId),
            requestedBy: person(approval.requestedById),
            decidedBy: person(approval.decidedById),
            changeNote: approval.changeNote,
            posts: approvalPosts.map(({ batchId, group, ...post }) => post),
            commentsCount: comments
              .filter((c) => approvalPosts.some((p) => p.id === c.postId))
              .reduce((all, c) => all + c._count._all, 0),
          },
        };
      })
      // the content was deleted
      .filter((p) => p.item.posts.length);

    await this.notifyHeld(
      org,
      list.map((p) => ({ ...p.approval, posts: p.item.posts }))
    );

    return list.map((p) => p.item);
  }

  // anyone in the team can be asked to review
  async getReviewers(org: string) {
    return (await this._approvalRepository.getMembers(org)).map(
      (p) => toPerson(p)!
    );
  }

  async sendForApproval(org: string, userId: string, body: CreateApprovalDto) {
    if (!body.group && !body.postId) {
      throw new BadRequestException('A group or a post is required');
    }
    const group = await this._approvalRepository.getContentKey(org, body);
    if (!group) {
      throw new NotFoundException('Post not found');
    }
    if (
      body.reviewerId &&
      !(await this._approvalRepository.getMembers(org, [body.reviewerId]))
        .length
    ) {
      throw new BadRequestException('The reviewer is not in this team');
    }

    // held until it is approved
    const posts = await this._approvalRepository.getPosts(org, [group]);
    for (const post of posts.filter((p) => p.state === 'QUEUE')) {
      await this._postsService.changePostStatus(org, post.id, 'draft');
    }

    return this._approvalRepository.upsertApproval(
      org,
      group,
      userId,
      body.reviewerId || null
    );
  }

  async approve(org: string, userId: string, id: string) {
    const approval = await this.load(org, id);
    await this._approvalRepository.decide(org, id, 'APPROVED', userId, null);

    // a post whose time passed while it waited isn't published late
    const posts = (await this._approvalRepository.getPosts(org, [
      approval.group,
    ])).filter((p) => p.state === 'DRAFT');
    const late = posts.filter((p) => dayjs(p.publishDate).isBefore(dayjs()));
    for (const post of posts.filter((p) => !late.includes(p))) {
      await this._postsService.changePostStatus(org, post.id, 'schedule');
    }

    if (late.length) {
      await this._notificationService.inAppNotification(
        org,
        'Approved after its time',
        `A post was approved after its publish time (${late
          .map((p) => p.integration.name)
          .join(', ')}), so it was kept as a draft. Pick a new time to publish it.`,
        false,
        false,
        'info'
      );
    }

    return { scheduled: posts.length - late.length, held: late.length };
  }

  async requestChanges(
    org: string,
    userId: string,
    id: string,
    body: RequestChangesDto
  ) {
    const approval = await this.load(org, id);
    await this._approvalRepository.decide(
      org,
      id,
      'CHANGES_REQUESTED',
      userId,
      body.note
    );

    // the note goes in the comments of the post too
    const [post] = await this._approvalRepository.getPosts(org, [
      approval.group,
    ]);
    if (post) {
      await this._postsService.createPublicComment(
        post.id,
        { content: body.note },
        userId,
        '',
        org
      );
    }

    await this._notificationService.inAppNotification(
      org,
      'Changes requested',
      `Changes were requested on a post${
        post ? ` (${post.integration.name})` : ''
      }: ${body.note}`,
      false,
      false,
      'info'
    );

    return { id };
  }

  async assign(org: string, id: string, reviewerId: string | null) {
    await this.load(org, id);
    if (
      reviewerId &&
      !(await this._approvalRepository.getMembers(org, [reviewerId])).length
    ) {
      throw new BadRequestException('The reviewer is not in this team');
    }
    await this._approvalRepository.assign(org, id, reviewerId);
    return { id };
  }

  // the author takes it back to work on it, or sends it (again) for review;
  // either way its posts stay drafts until it is approved
  async setStage(org: string, id: string, stage: 'DRAFT' | 'IN_REVIEW') {
    await this.load(org, id);
    await this._approvalRepository.setStatus(org, id, stage);
    return { id };
  }

  // Hourly (orchestrator): posts still waiting for review when their time
  // came are held; each workspace is told once per content
  async notifyHeldAll() {
    const approvals = await this._approvalRepository.waitingApprovals();
    const byOrg = new Map<string, typeof approvals>();
    for (const approval of approvals) {
      byOrg.set(approval.organizationId, [
        ...(byOrg.get(approval.organizationId) || []),
        approval,
      ]);
    }
    for (const [org, list] of byOrg) {
      const posts = await this._approvalRepository.getPosts(
        org,
        list.map((p) => p.group)
      );
      await this.notifyHeld(
        org,
        list.map((approval) => ({
          ...approval,
          posts: posts.filter(
            (p) => p.batchId === approval.group || p.group === approval.group
          ),
        }))
      );
    }
    return { checked: approvals.length };
  }

  private async load(org: string, id: string) {
    const approval = await this._approvalRepository.getApproval(org, id);
    if (!approval) {
      throw new NotFoundException('Approval not found');
    }
    return approval;
  }

  // a post still waiting for its review when its time came is held, the team
  // is told once
  private async notifyHeld(
    org: string,
    approvals: {
      id: string;
      status: string;
      heldNotifiedAt: Date | null;
      posts: { publishDate: Date; state: string; integration: { name: string } }[];
    }[]
  ) {
    for (const approval of approvals) {
      if (
        approval.status === 'APPROVED' ||
        approval.status === 'DRAFT' ||
        approval.heldNotifiedAt
      ) {
        continue;
      }
      const late = approval.posts.filter(
        (p) => p.state === 'DRAFT' && dayjs(p.publishDate).isBefore(dayjs())
      );
      if (!late.length) {
        continue;
      }
      await this._approvalRepository.markHeldNotified(approval.id);
      await this._notificationService.inAppNotification(
        org,
        'Post held for approval',
        `A post was not approved by its publish time (${late
          .map((p) => p.integration.name)
          .join(', ')}), so it was held and not published.`,
        false,
        false,
        'info'
      );
    }
  }
}
