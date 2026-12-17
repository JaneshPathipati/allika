import {
  continueAsNew,
  proxyActivities,
  sleep,
  workflowInfo,
} from '@temporalio/workflow';
import { ApprovalActivity } from '@gitroom/orchestrator/activities/approval.activity';

const { notifyHeldApprovals } = proxyActivities<ApprovalActivity>({
  startToCloseTimeout: '10 minute',
  taskQueue: 'main',
  retry: {
    maximumAttempts: 2,
    backoffCoefficient: 1,
    initialInterval: '2 minutes',
  },
});

// Every hour: posts still waiting for approval when their time came were
// held (they are drafts, so nothing was published); notify their teams once
export async function approvalsHeldWorkflow() {
  for (let hour = 0; hour < 24 * 7; hour++) {
    try {
      await notifyHeldApprovals();
    } catch (err) {
      // the next hour tries again
    }
    await sleep('1 hour');
    if (workflowInfo().historyLength > 2000) {
      break;
    }
  }
  return await continueAsNew<typeof approvalsHeldWorkflow>();
}
