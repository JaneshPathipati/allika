import { Global, Module } from '@nestjs/common';
import { PrismaRepository, PrismaService, PrismaTransaction } from './prisma.service';
import { OrganizationRepository } from '@gitroom/nestjs-libraries/database/prisma/organizations/organization.repository';
import { OrganizationService } from '@gitroom/nestjs-libraries/database/prisma/organizations/organization.service';
import { UsersService } from '@gitroom/nestjs-libraries/database/prisma/users/users.service';
import { UsersRepository } from '@gitroom/nestjs-libraries/database/prisma/users/users.repository';
import { NotificationService } from '@gitroom/nestjs-libraries/database/prisma/notifications/notification.service';
import { IntegrationService } from '@gitroom/nestjs-libraries/database/prisma/integrations/integration.service';
import { IntegrationRepository } from '@gitroom/nestjs-libraries/database/prisma/integrations/integration.repository';
import { PostsService } from '@gitroom/nestjs-libraries/database/prisma/posts/posts.service';
import { PostsRepository } from '@gitroom/nestjs-libraries/database/prisma/posts/posts.repository';
import { IntegrationManager } from '@gitroom/nestjs-libraries/integrations/integration.manager';
import { MediaService } from '@gitroom/nestjs-libraries/database/prisma/media/media.service';
import { MediaRepository } from '@gitroom/nestjs-libraries/database/prisma/media/media.repository';
import { NotificationsRepository } from '@gitroom/nestjs-libraries/database/prisma/notifications/notifications.repository';
import { EmailService } from '@gitroom/nestjs-libraries/services/email.service';
import { EncryptionService } from '@gitroom/nestjs-libraries/services/encryption.service';
import { ClaudeService } from '@gitroom/nestjs-libraries/claude/claude.service';
import { DeepgramService } from '@gitroom/nestjs-libraries/deepgram/deepgram.service';
import { ShortLinkService } from '@gitroom/nestjs-libraries/short-linking/short.link.service';
import { CaptionRepository } from '@gitroom/nestjs-libraries/database/prisma/captions/caption.repository';
import { CaptionService } from '@gitroom/nestjs-libraries/database/prisma/captions/caption.service';
import { CaptionMemoryRepository } from '@gitroom/nestjs-libraries/database/prisma/captions/caption.memory.repository';
import { CaptionMemoryService } from '@gitroom/nestjs-libraries/database/prisma/captions/caption.memory.service';
import { PostMetricsRepository } from '@gitroom/nestjs-libraries/database/prisma/post-metrics/post.metrics.repository';
import { PostMetricsService } from '@gitroom/nestjs-libraries/database/prisma/post-metrics/post.metrics.service';
import { CompareService } from '@gitroom/nestjs-libraries/database/prisma/post-metrics/compare.service';
import { InsightsService } from '@gitroom/nestjs-libraries/database/prisma/post-metrics/insights.service';
import { PlanningRepository } from '@gitroom/nestjs-libraries/database/prisma/planning/planning.repository';
import { PlanningService } from '@gitroom/nestjs-libraries/database/prisma/planning/planning.service';
import { ResearchRepository } from '@gitroom/nestjs-libraries/database/prisma/research/research.repository';
import { ResearchService } from '@gitroom/nestjs-libraries/database/prisma/research/research.service';
import { ApprovalRepository } from '@gitroom/nestjs-libraries/database/prisma/approvals/approval.repository';
import { ApprovalService } from '@gitroom/nestjs-libraries/database/prisma/approvals/approval.service';
import { RefreshIntegrationService } from '@gitroom/nestjs-libraries/integrations/refresh.integration.service';

@Global()
@Module({
  imports: [],
  controllers: [],
  providers: [
    PrismaService,
    PrismaRepository,
    PrismaTransaction,
    UsersService,
    UsersRepository,
    OrganizationService,
    OrganizationRepository,
    NotificationService,
    NotificationsRepository,
    IntegrationService,
    IntegrationRepository,
    PostsService,
    PostsRepository,
    CaptionRepository,
    CaptionService,
    CaptionMemoryRepository,
    CaptionMemoryService,
    PostMetricsRepository,
    PostMetricsService,
    CompareService,
    InsightsService,
    PlanningRepository,
    PlanningService,
    ResearchRepository,
    ResearchService,
    ApprovalRepository,
    ApprovalService,
    MediaService,
    MediaRepository,
    IntegrationManager,
    RefreshIntegrationService,
    ClaudeService,
    DeepgramService,
    EmailService,
    EncryptionService,
    ShortLinkService,
  ],
  get exports() {
    return this.providers;
  },
})
export class DatabaseModule {}
