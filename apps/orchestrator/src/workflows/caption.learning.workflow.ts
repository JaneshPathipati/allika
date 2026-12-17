import { proxyActivities, setHandler } from '@temporalio/workflow';
import { CaptionActivity } from '@gitroom/orchestrator/activities/caption.activity';
import { learnSignal } from '@gitroom/orchestrator/signals/learn.signal';

const { learnForOrganization } = proxyActivities<CaptionActivity>({
  startToCloseTimeout: '20 minute',
  taskQueue: 'main',
  retry: {
    maximumAttempts: 3,
    backoffCoefficient: 1,
    initialInterval: '2 minutes',
  },
});

// One workspace's learning run, started (or poked) after posts are
// scheduled. Edits that arrive while it runs get one more round.
export async function captionLearningWorkflow({
  organizationId,
}: {
  organizationId: string;
}) {
  let pending = true;
  setHandler(learnSignal, () => {
    pending = true;
  });

  while (pending) {
    pending = false;
    await learnForOrganization(organizationId);
  }
}
