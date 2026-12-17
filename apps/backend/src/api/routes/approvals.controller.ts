import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Organization, User } from '@prisma/client';
import { GetOrgFromRequest } from '@gitroom/nestjs-libraries/user/org.from.request';
import { GetUserFromRequest } from '@gitroom/nestjs-libraries/user/user.from.request';
import { ApprovalService } from '@gitroom/nestjs-libraries/database/prisma/approvals/approval.service';
import {
  ApprovalStageDto,
  AssignReviewerDto,
  CreateApprovalDto,
  RequestChangesDto,
} from '@gitroom/nestjs-libraries/dtos/approvals/approvals.dto';

// Approvals: content is reviewed before it is published
@ApiTags('Approvals')
@Controller('/approvals')
export class ApprovalsController {
  constructor(private _approvalService: ApprovalService) {}

  @Get('/')
  getApprovals(
    @GetOrgFromRequest() org: Organization,
    @GetUserFromRequest() user: User,
    @Query('mine') mine?: string
  ) {
    return this._approvalService.getApprovals(org.id, user.id, mine === 'true');
  }

  @Get('/reviewers')
  getReviewers(@GetOrgFromRequest() org: Organization) {
    return this._approvalService.getReviewers(org.id);
  }

  @Post('/')
  sendForApproval(
    @GetOrgFromRequest() org: Organization,
    @GetUserFromRequest() user: User,
    @Body() body: CreateApprovalDto
  ) {
    return this._approvalService.sendForApproval(org.id, user.id, body);
  }

  @Post('/:id/approve')
  approve(
    @GetOrgFromRequest() org: Organization,
    @GetUserFromRequest() user: User,
    @Param('id') id: string
  ) {
    return this._approvalService.approve(org.id, user.id, id);
  }

  @Post('/:id/request-changes')
  requestChanges(
    @GetOrgFromRequest() org: Organization,
    @GetUserFromRequest() user: User,
    @Param('id') id: string,
    @Body() body: RequestChangesDto
  ) {
    return this._approvalService.requestChanges(org.id, user.id, id, body);
  }

  @Post('/:id/assign')
  assign(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: AssignReviewerDto
  ) {
    return this._approvalService.assign(org.id, id, body.reviewerId || null);
  }

  @Post('/:id/stage')
  setStage(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: ApprovalStageDto
  ) {
    return this._approvalService.setStage(org.id, id, body.stage);
  }
}
