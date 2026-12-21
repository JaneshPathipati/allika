import { Injectable } from '@nestjs/common';
import { Activity, ActivityMethod } from 'nestjs-temporal-core';
import { CaptionMemoryService } from '@gitroom/nestjs-libraries/database/prisma/captions/caption.memory.service';

// The caption learning job: turns the user's edits into suggested rules and
// keeps published posts as examples for the writer
@Injectable()
@Activity()
export class CaptionActivity {
  constructor(private _memoryService: CaptionMemoryService) {}

  @ActivityMethod()
  async learnForOrganization(organizationId: string) {
    return this._memoryService.learn(organizationId);
  }

  @ActivityMethod()
  async organizationsToLearn() {
    return this._memoryService.organizationsToLearn();
  }
}
