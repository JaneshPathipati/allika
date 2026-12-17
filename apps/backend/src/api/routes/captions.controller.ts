import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Organization } from '@prisma/client';
import { GetOrgFromRequest } from '@gitroom/nestjs-libraries/user/org.from.request';
import { CaptionService } from '@gitroom/nestjs-libraries/database/prisma/captions/caption.service';
import { CaptionMemoryService } from '@gitroom/nestjs-libraries/database/prisma/captions/caption.memory.service';
import {
  AiRuleDto,
  AiRuleStatusDto,
  BrandProfileDto,
  UpdateAiRuleDto,
  CaptionScheduledDto,
  CaptionTextDto,
  GenerateCaptionsDto,
  RefineCaptionDto,
  RegenerateCaptionDto,
} from '@gitroom/nestjs-libraries/dtos/captions/captions.dto';
import { CheckPolicies } from '@gitroom/backend/services/auth/permissions/permissions.ability';
import {
  AuthorizationActions,
  Sections,
} from '@gitroom/backend/services/auth/permissions/permission.exception.class';

// Upload & Schedule: AI text for finished content, per channel, and the
// writing rules the AI follows
@ApiTags('Captions')
@Controller('/captions')
export class CaptionsController {
  constructor(
    private _captionService: CaptionService,
    private _memoryService: CaptionMemoryService
  ) {}

  @Get('/brand-profile')
  getBrandProfile(@GetOrgFromRequest() org: Organization) {
    return this._memoryService.getBrandProfile(org.id);
  }

  @Put('/brand-profile')
  saveBrandProfile(
    @GetOrgFromRequest() org: Organization,
    @Body() body: BrandProfileDto
  ) {
    return this._memoryService.saveBrandProfile(org.id, body);
  }

  @Put('/rules/:id')
  updateRule(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: UpdateAiRuleDto
  ) {
    return this._memoryService.updateRule(org.id, id, body);
  }

  // how much the AI's text was changed before scheduling, per platform and week
  @Get('/edit-distance')
  editDistance(@GetOrgFromRequest() org: Organization) {
    return this._memoryService.editDistances(org.id);
  }

  // "Learn from my edits now" in Settings → AI rules
  @Post('/learn')
  async learn(@GetOrgFromRequest() org: Organization) {
    await this._memoryService.requestLearning(org.id);
    return { started: true };
  }

  @Post('/generate')
  @CheckPolicies([AuthorizationActions.Create, Sections.POSTS_PER_MONTH])
  generate(
    @GetOrgFromRequest() org: Organization,
    @Body() body: GenerateCaptionsDto
  ) {
    return this._captionService.generate(org.id, body);
  }

  @Get('/limits')
  limits(@GetOrgFromRequest() org: Organization) {
    return this._captionService.limits(org.id);
  }

  @Post('/drafts/:id/refine')
  @CheckPolicies([AuthorizationActions.Create, Sections.POSTS_PER_MONTH])
  refine(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: RefineCaptionDto
  ) {
    return this._captionService.refine(org.id, id, body);
  }

  @Post('/drafts/:id/regenerate')
  @CheckPolicies([AuthorizationActions.Create, Sections.POSTS_PER_MONTH])
  regenerate(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: RegenerateCaptionDto
  ) {
    return this._captionService.regenerate(org.id, id, body?.instruction);
  }

  @Post('/generations/:id/scheduled')
  scheduled(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: CaptionScheduledDto
  ) {
    return this._captionService.markScheduled(org.id, id, body);
  }

  @Post('/drafts/:id/final')
  saveFinal(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: CaptionTextDto
  ) {
    return this._captionService.saveFinal(org.id, id, body);
  }

  @Get('/rules')
  getRules(@GetOrgFromRequest() org: Organization) {
    return this._captionService.getRules(org.id);
  }

  @Post('/rules')
  createRule(@GetOrgFromRequest() org: Organization, @Body() body: AiRuleDto) {
    return this._captionService.createRule(org.id, body);
  }

  @Put('/rules/:id/status')
  async setRuleStatus(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: AiRuleStatusDto
  ) {
    await this._captionService.setRuleStatus(org.id, id, body.status);
  }

  @Delete('/rules/:id')
  async deleteRule(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string
  ) {
    await this._captionService.deleteRule(org.id, id);
  }
}
