import { Injectable } from '@nestjs/common';
import { Activity, ActivityMethod } from 'nestjs-temporal-core';
import { PostMetricsService } from '@gitroom/nestjs-libraries/database/prisma/post-metrics/post.metrics.service';

// Compare / Insights: reads published posts' numbers from their platforms
@Injectable()
@Activity()
export class PostMetricsActivity {
  constructor(private _postMetricsService: PostMetricsService) {}

  @ActivityMethod()
  async capturePostMetrics() {
    return this._postMetricsService.captureDue();
  }
}
