import { IsIn, IsOptional } from 'class-validator';

export class CompareListDto {
  // "Last 30 days" filter, or everything the job still tracks
  @IsOptional()
  @IsIn(['7', '30'])
  days?: '7' | '30';
}

export class CompareWindowDto {
  // After 1h / 24h / 7 days
  @IsOptional()
  @IsIn(['1h', '24h', '7d'])
  window?: '1h' | '24h' | '7d';
}
