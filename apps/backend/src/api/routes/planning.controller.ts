import {
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Organization } from '@prisma/client';
import { GetOrgFromRequest } from '@gitroom/nestjs-libraries/user/org.from.request';
import { PlanningService } from '@gitroom/nestjs-libraries/database/prisma/planning/planning.service';
import {
  BestSlotsDto,
  PlanningRangeDto,
  PostingGoalDto,
} from '@gitroom/nestjs-libraries/dtos/planning/planning.dto';

// Calendar: weekly posting goals per channel, and quiet or crowded channels
@ApiTags('Planning')
@Controller('/planning')
export class PlanningController {
  constructor(private _planningService: PlanningService) {}

  @Get('/goals')
  getGoals(
    @GetOrgFromRequest() org: Organization,
    @Query() query: PlanningRangeDto
  ) {
    return this._planningService.getGoals(org.id, query);
  }

  @Post('/goals')
  async saveGoal(
    @GetOrgFromRequest() org: Organization,
    @Body() body: PostingGoalDto
  ) {
    const goal = await this._planningService.saveGoal(org.id, body);
    if (!goal) {
      throw new HttpException('Channel not found', 404);
    }
    return goal;
  }

  @Delete('/goals/:id')
  deleteGoal(@GetOrgFromRequest() org: Organization, @Param('id') id: string) {
    return this._planningService.deleteGoal(org.id, id);
  }

  @Get('/warnings')
  getWarnings(
    @GetOrgFromRequest() org: Organization,
    @Query() query: PlanningRangeDto
  ) {
    return this._planningService.getWarnings(org.id, query);
  }

  // "Show best times": suggested slots from the workspace's own results
  @Get('/best-slots')
  bestSlots(
    @GetOrgFromRequest() org: Organization,
    @Query() query: BestSlotsDto
  ) {
    return this._planningService.bestSlots(org.id, query.tz || 'Asia/Kolkata');
  }
}
