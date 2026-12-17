import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Organization } from '@prisma/client';
import { GetOrgFromRequest } from '@gitroom/nestjs-libraries/user/org.from.request';
import { InsightsService } from '@gitroom/nestjs-libraries/database/prisma/post-metrics/insights.service';
import {
  InsightsQueryDto,
  InsightToggleDto,
} from '@gitroom/nestjs-libraries/dtos/insights/insights.dto';

// Insights: what works for this workspace, learned from its own posts
@ApiTags('Insights')
@Controller('/insights')
export class InsightsController {
  constructor(private _insightsService: InsightsService) {}

  @Get('/')
  overview(
    @GetOrgFromRequest() org: Organization,
    @Query() query: InsightsQueryDto
  ) {
    return this._insightsService.overview(org.id, query.niche);
  }

  // "AI uses this when writing captions"
  @Put('/findings/:key')
  setFinding(
    @GetOrgFromRequest() org: Organization,
    @Param('key') key: string,
    @Body() body: InsightToggleDto
  ) {
    return this._insightsService.setFinding(org.id, key, body.enabled);
  }

  @Get('/heatmap')
  heatmap(
    @GetOrgFromRequest() org: Organization,
    @Query() query: InsightsQueryDto
  ) {
    return this._insightsService.heatmap(
      org.id,
      query.tz || 'Asia/Kolkata',
      query.niche
    );
  }

  @Get('/memory')
  memory(@GetOrgFromRequest() org: Organization) {
    return this._insightsService.memory(org.id);
  }

  @Put('/memory/:id')
  setMemory(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: InsightToggleDto
  ) {
    return this._insightsService.setMemory(org.id, id, body.enabled);
  }
}
