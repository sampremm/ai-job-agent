import { proxyActivities } from '@temporalio/workflow';
import type { activities } from './activities';

const { scrapeJobs, evaluateMatch, generatePitch, autoApply } = proxyActivities<typeof activities>({
  startToCloseTimeout: '5 minutes',
});

export interface JobSearchWorkflowPayload {
  userId: string;
  role: string;
  location: string;
}

export async function JobSearchAgentWorkflow(payload: JobSearchWorkflowPayload): Promise<string> {
  // 1. Trigger Scraper Service
  const jobIds = await scrapeJobs({
    userId: payload.userId,
    role: payload.role,
    location: payload.location
  });

  let appliedCount = 0;

  for (const jobId of jobIds) {
    // 2. Trigger Matching Service
    const score = await evaluateMatch({ jobId, userId: payload.userId });

    if (score >= 0.6) {
      // 3. Trigger AI Pitch Generation
      await generatePitch({ jobId, userId: payload.userId });

      // 4. Trigger Auto-Apply
      const applied = await autoApply({ jobId, userId: payload.userId });
      if (applied) {
        appliedCount++;
      }
    }
  }

  return `Workflow Complete: Found ${jobIds.length} jobs, Applied to ${appliedCount}`;
}
