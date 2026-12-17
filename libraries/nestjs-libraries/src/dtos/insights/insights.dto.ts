import { IsBoolean, IsDefined, IsOptional, IsString, MaxLength } from 'class-validator';

export class InsightsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  niche?: string;

  // IANA timezone of the viewer, e.g. Asia/Kolkata
  @IsOptional()
  @IsString()
  @MaxLength(64)
  tz?: string;
}

export class InsightToggleDto {
  @IsBoolean()
  @IsDefined()
  enabled: boolean;
}
