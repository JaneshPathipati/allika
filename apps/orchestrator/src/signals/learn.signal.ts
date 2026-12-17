import { defineSignal } from '@temporalio/workflow';

// new edits to learn from (sent after posts are scheduled)
export const learnSignal = defineSignal('learn');
