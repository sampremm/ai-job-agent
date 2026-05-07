import { Context } from '@temporalio/activity';

export interface ScrapeJobPayload {
  userId: string;
  role: string;
  location: string;
}

export interface MatchJobPayload {
  jobId: string;
  userId: string;
}

export interface AIPitchPayload {
  jobId: string;
  userId: string;
}

export interface ApplyPayload {
  jobId: string;
  userId: string;
}

// These are just the signatures. The actual implementation will live in each respective service.
export const activities = {
  // Scraper Service Activity
  async scrapeJobs(payload: ScrapeJobPayload): Promise<string[]> {
    console.log(`Scraping jobs for ${payload.role} in ${payload.location}`);
    // Will be implemented by Scraper Worker
    return [];
  },

  // Matcher Service Activity (pgvector + hybrid)
  async evaluateMatch(payload: MatchJobPayload): Promise<number> {
    console.log(`Evaluating match for job ${payload.jobId}`);
    // Will be implemented by Matching Worker
    return 0.0;
  },

  // AI Service Activity
  async generatePitch(payload: AIPitchPayload): Promise<boolean> {
    console.log(`Generating AI Pitch for job ${payload.jobId}`);
    // Will be implemented by AI Worker
    return true;
  },

  // Apply Service Activity
  async autoApply(payload: ApplyPayload): Promise<boolean> {
    console.log(`Auto applying for job ${payload.jobId}`);
    // Will be implemented by Apply Worker
    return true;
  }
};
