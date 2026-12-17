import {
  continueAsNew,
  proxyActivities,
  sleep,
  workflowInfo,
} from '@temporalio/workflow';
import { PostMetricsActivity } from '@gitroom/orchestrator/activities/post.metrics.activity';

const { capturePostMetrics } = proxyActivities<PostMetricsActivity>({
  startToCloseTimeout: '50 minute',
  taskQueue: 'main',
  retry: {
    maximumAttempts: 2,
    backoffCoefficient: 1,
    initialInterval: '5 minutes',
  },
});

// Every hour: snapshot the numbers of published posts that are due (the
// 1h / 24h / 7 days windows, and the latest numbers at each platform's pace)
export async function postMetricsWorkflow() {
  for (let hour = 0; hour < 24 * 7; hour++) {
    try {
      await capturePostMetrics();
    } catch (err) {
      // a failed hour is picked up by the next one
    }
    await sleep('1 hour');
    if (workflowInfo().historyLength > 2000) {
      break;
    }
  }
  return await continueAsNew<typeof postMetricsWorkflow>();
}
