import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

// Send a piece of content for review: `group` is the group of any of its
// posts, or `postId` one of its post ids (what a save returns)
export class CreateApprovalDto {
  @IsString()
  @IsOptional()
  group?: string;

  @IsString()
  @IsOptional()
  postId?: string;

  @IsString()
  @IsOptional()
  reviewerId?: string;
}

export class RequestChangesDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  note: string;
}

export class AssignReviewerDto {
  // empty: anyone in the team can review
  @IsString()
  @IsOptional()
  reviewerId?: string;
}

export class ApprovalStageDto {
  @IsIn(['DRAFT', 'IN_REVIEW'])
  stage: 'DRAFT' | 'IN_REVIEW';
}
