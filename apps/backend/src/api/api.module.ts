import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AuthController } from '@gitroom/backend/api/routes/auth.controller';
import { AuthService } from '@gitroom/backend/services/auth/auth.service';
import { UsersController } from '@gitroom/backend/api/routes/users.controller';
import { AuthMiddleware } from '@gitroom/backend/services/auth/auth.middleware';
import { AnalyticsController } from '@gitroom/backend/api/routes/analytics.controller';
import { PoliciesGuard } from '@gitroom/backend/services/auth/permissions/permissions.guard';
import { PermissionsService } from '@gitroom/backend/services/auth/permissions/permissions.service';
import { IntegrationsController } from '@gitroom/backend/api/routes/integrations.controller';
import { IntegrationManager } from '@gitroom/nestjs-libraries/integrations/integration.manager';
import { SettingsController } from '@gitroom/backend/api/routes/settings.controller';
import { PostsController } from '@gitroom/backend/api/routes/posts.controller';
import { MediaController } from '@gitroom/backend/api/routes/media.controller';
import { UploadModule } from '@gitroom/nestjs-libraries/upload/upload.module';
import { NotificationsController } from '@gitroom/backend/api/routes/notifications.controller';
import { PublicController } from '@gitroom/backend/api/routes/public.controller';
import { RootController } from '@gitroom/backend/api/routes/root.controller';
import { CaptionsController } from '@gitroom/backend/api/routes/captions.controller';
import { CompareController } from '@gitroom/backend/api/routes/compare.controller';
import { InsightsController } from '@gitroom/backend/api/routes/insights.controller';
import { PlanningController } from '@gitroom/backend/api/routes/planning.controller';
import { ApprovalsController } from '@gitroom/backend/api/routes/approvals.controller';
import { MonitorController } from '@gitroom/backend/api/routes/monitor.controller';
import { NoAuthIntegrationsController } from '@gitroom/backend/api/routes/no.auth.integrations.controller';
import { AuthProviderManager } from '@gitroom/backend/services/auth/providers/providers.manager';
import { GoogleProvider } from '@gitroom/backend/services/auth/providers/google.provider';

const authenticatedController = [
  UsersController,
  AnalyticsController,
  IntegrationsController,
  SettingsController,
  PostsController,
  MediaController,
  NotificationsController,
  CaptionsController,
  CompareController,
  InsightsController,
  PlanningController,
  ApprovalsController,
];
@Module({
  imports: [UploadModule],
  controllers: [
    RootController,
    AuthController,
    PublicController,
    MonitorController,
    NoAuthIntegrationsController,
    ...authenticatedController,
  ],
  providers: [
    AuthService,
    AuthMiddleware,
    PoliciesGuard,
    PermissionsService,
    IntegrationManager,
    AuthProviderManager,
    GoogleProvider,
  ],
  get exports() {
    return [...this.imports, ...this.providers];
  },
})
export class ApiModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(AuthMiddleware).forRoutes(...authenticatedController);
  }
}
