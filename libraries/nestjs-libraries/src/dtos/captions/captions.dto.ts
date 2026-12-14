import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

// Upload & Schedule: write the text for every selected channel from an
// uploaded piece of content and a short brief
export class GenerateCaptionsDto {
  @IsString()
  @IsOptional()
  mediaId?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  @IsDefined()
  brief: string;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  niche?: string;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  tone?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  language?: string;

  @IsString()
  @IsOptional()
  @MaxLength(300)
  callToAction?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  integrations: string[];
}

// The text of one draft as the user has it on screen
export class CaptionTextDto {
  @IsString()
  @IsOptional()
  @MaxLength(500)
  title?: string;

  @IsString()
  @IsDefined()
  @MaxLength(100000)
  text: string;

  @IsArray()
  @ArrayMaxSize(60)
  @IsString({ each: true })
  hashtags: string[];

  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  tags: string[];
}

// "Tell AI how to change this" on one channel
export class RefineCaptionDto extends CaptionTextDto {
  @IsString()
  @MinLength(2)
  @MaxLength(1000)
  @IsDefined()
  instruction: string;

  // also keep the instruction as a rule for this platform
  @IsBoolean()
  @IsOptional()
  saveAsRule?: boolean;
}

export class AiRuleDto {
  @IsString()
  @MinLength(2)
  @MaxLength(500)
  @IsDefined()
  text: string;

  // a provider identifier like "youtube", empty for every platform
  @IsString()
  @IsOptional()
  @MaxLength(100)
  provider?: string;

  @IsIn(['text', 'title', 'hashtags', 'tags'])
  @IsOptional()
  field?: string;
}

export class AiRuleStatusDto {
  @IsIn(['active', 'suggested', 'off'])
  @IsDefined()
  status: 'active' | 'suggested' | 'off';
}
