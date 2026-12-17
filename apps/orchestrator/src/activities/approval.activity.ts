import { Injectable } from '@nestjs/common';
import { Activity, ActivityMethod } from 'nestjs-temporal-core';
import { ApprovalService } from '@gitroom/nestjs-libraries/database/prisma/approvals/approval.service';

// Approvals: tells a team when a post missed its time waiting for review
@Injectable()
@Activity()
export class ApprovalActivity {
  constructor(private _approvalService: ApprovalService) {}

  @ActivityMethod()
  async notifyHeldApprovals() {
    return this._approvalService.notifyHeldAll();
  }
}
