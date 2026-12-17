import {
  continueAsNew,
  proxyActivities,
  sleep,
  workflowInfo,
} from '@temporalio/workflow';
import { CaptionActivity } from '@gitroom/orchestrator/activities/caption.activity';

const { organizationsToLearn, learnForOrganization } =
  proxyActivities<CaptionActivity>({
    startToCloseTimeout: '20 minute',
    taskQueue: 'main',
    retry: {
      maximumAttempts: 3,
      backoffCoefficient: 1,
      initialInterval: '2 minutes',
    },
  });

// Every night at 02:00 IST (20:30 UTC): learn from edits no run has seen yet
const untilNextRun = () => {
  const now = new Date();
  const next = new Date(now);
  next.setUTCHours(20, 30, 0, 0);
  if (next.getTime() <= now.getTime()) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return next.getTime() - now.getTime();
};

export async function captionLearningNightlyWorkflow() {
  for (let night = 0; night < 30; night++) {
    await sleep(untilNextRun());
    const organizations = await organizationsToLearn();
    for (const organizationId of organizations) {
      try {
        await learnForOrganization(organizationId);
      } catch (err) {
        // one workspace failing must not stop the others
      }
    }
    if (workflowInfo().historyLength > 2000) {
      break;
    }
  }
  return await continueAsNew<typeof captionLearningNightlyWorkflow>();
}
