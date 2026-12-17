import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Organization } from '@prisma/client';
import { GetOrgFromRequest } from '@gitroom/nestjs-libraries/user/org.from.request';
import { CompareService } from '@gitroom/nestjs-libraries/database/prisma/post-metrics/compare.service';
import {
  CompareListDto,
  CompareWindowDto,
} from '@gitroom/nestjs-libraries/dtos/compare/compare.dto';

// Compare: one piece of content posted to several platforms, side by side
@ApiTags('Compare')
@Controller('/compare')
export class CompareController {
  constructor(private _compareService: CompareService) {}

  @Get('/')
  list(@GetOrgFromRequest() org: Organization, @Query() query: CompareListDto) {
    return this._compareService.list(org.id, Number(query.days || 30));
  }

  @Get('/:batch')
  detail(
    @GetOrgFromRequest() org: Organization,
    @Param('batch') batch: string,
    @Query() query: CompareWindowDto
  ) {
    return this._compareService.detail(org.id, batch, query.window || '7d');
  }

  @Get('/:batch/summary')
  summary(
    @GetOrgFromRequest() org: Organization,
    @Param('batch') batch: string,
    @Query() query: CompareWindowDto
  ) {
    return this._compareService.summary(org.id, batch, query.window || '7d');
  }
}
