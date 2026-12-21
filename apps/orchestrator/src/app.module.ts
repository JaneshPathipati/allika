import { Module } from '@nestjs/common';
import { PostActivity } from '@gitroom/orchestrator/activities/post.activity';
import { getTemporalModule } from '@gitroom/nestjs-libraries/temporal/temporal.module';
import { DatabaseModule } from '@gitroom/nestjs-libraries/database/prisma/database.module';
import { EmailActivity } from '@gitroom/orchestrator/activities/email.activity';
import { IntegrationsActivity } from '@gitroom/orchestrator/activities/integrations.activity';
import { MediaActivity } from '@gitroom/orchestrator/activities/media.activity';
import { CaptionActivity } from '@gitroom/orchestrator/activities/caption.activity';
import { PostMetricsActivity } from '@gitroom/orchestrator/activities/post.metrics.activity';
import { ApprovalActivity } from '@gitroom/orchestrator/activities/approval.activity';
import { HealthController } from '@gitroom/orchestrator/health.controller';

const activities = [
  PostActivity,
  EmailActivity,
  IntegrationsActivity,
  MediaActivity,
  CaptionActivity,
  PostMetricsActivity,
  ApprovalActivity,
];
@Module({
  imports: [
    DatabaseModule,
    getTemporalModule(true, require.resolve('./workflows'), activities),
  ],
  controllers: [HealthController],
  providers: [...activities],
  get exports() {
    return [...this.providers, ...this.imports];
  },
})
export class AppModule {}
