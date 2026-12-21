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
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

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

  // the video's script, as the creator wrote it: the most reliable source for
  // names, prices and points
  @IsString()
  @IsOptional()
  @MaxLength(10000)
  script?: string;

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

  @IsString()
  @IsOptional()
  @MaxLength(300)
  audience?: string;

  // words or hashtags every text has to contain
  @IsString()
  @IsOptional()
  @MaxLength(300)
  mustInclude?: string;

  // put the hashtags in the first comment on platforms that do that
  @IsBoolean()
  @IsOptional()
  hashtagsInComment?: boolean;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  integrations: string[];
}

// "Regenerate", optionally with instructions for this post
export class RegenerateCaptionDto {
  @IsString()
  @IsOptional()
  @MaxLength(1000)
  instruction?: string;
}

// The generation was scheduled: link it to its posts
export class ScheduledDraftDto {
  @IsString()
  @IsDefined()
  draftId: string;

  @IsString()
  @IsDefined()
  postId: string;
}

export class CaptionScheduledDto {
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ScheduledDraftDto)
  posts: ScheduledDraftDto[];

  @IsIn(['same', 'best'])
  @IsDefined()
  postingMode: 'same' | 'best';

  @IsBoolean()
  @IsDefined()
  needsApproval: boolean;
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

// Settings → AI rules: change a rule's words or scope
export class UpdateAiRuleDto extends AiRuleDto {}

// Settings → Brand profile: what the writer always knows
export class BrandProfileDto {
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  products?: string;

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  audience?: string;

  @IsArray()
  @IsOptional()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  languages?: string[];

  @IsArray()
  @IsOptional()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  bannedWords?: string[];

  @IsArray()
  @IsOptional()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(300, { each: true })
  links?: string[];

  @IsArray()
  @IsOptional()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  handles?: string[];
}
