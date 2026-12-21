import {
  IsOptional,
  MaxLength,
  IsDateString,
  IsDefined,
  IsInt,
  IsString,
  Max,
  Min,
} from 'class-validator';

// Calendar: a weekly number of posts for one channel
export class PostingGoalDto {
  @IsString()
  @IsDefined()
  integrationId: string;

  @IsInt()
  @Min(1)
  @Max(50)
  perWeek: number;
}

// The period the calendar shows, in UTC
export class PlanningRangeDto {
  @IsDateString()
  @IsDefined()
  startDate: string;

  @IsDateString()
  @IsDefined()
  endDate: string;
}

// The viewer's IANA timezone, e.g. Asia/Kolkata
export class BestSlotsDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  tz?: string;
}
