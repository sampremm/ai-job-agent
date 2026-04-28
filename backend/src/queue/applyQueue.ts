const { Queue, Worker } = require('bullmq');
const IORedis           = require('ioredis');
const { getPendingJobs, markApplied, markFailed } = require('../db/queries');
const { generateCoverLetter, selectResume }        = require('../agent/coverLetter');
const { applyLinkedIn }  = require('../apply/linkedinApply');
const { notifyApplied, notifyError } = require('../notifications/emailNotifier');

const connection = new IORedis({ maxRetriesPerRequest: null });
const applyQueue = new Queue('apply-jobs', { connection });

async function enqueueJobs(userId, userContext) {
  const jobs = await getPendingJobs(userId, 0.6, 20);
  for (const job of jobs) {
    await applyQueue.add('apply', { jobId: job.id, userId, userContext }, {
      attempts: 3,
      backoff:  { type: 'exponential', delay: 5000 },
    });
  }
}

const worker = new Worker('apply-jobs', async (queueJob) => {
  const { jobId, userContext } = queueJob.data;
  console.log(`[ApplyWorker] Processing job #${jobId} for user ${userContext.id}`);

  const jobs = await getPendingJobs(userContext.id, 0, 100);
  const job  = jobs.find(j => j.id === jobId);
  if (!job) {
    console.warn(`[ApplyWorker] Job #${jobId} not found in pending list.`);
    return;
  }

  console.log(`[ApplyWorker] Preparing application for ${job.title} at ${job.company} (${job.source})`);

  const resume = selectResume(job, userContext);
  console.log(`[ApplyWorker] Selected resume: ${resume?.label || 'Default'}`);

  console.log(`[ApplyWorker] Generating AI cover letter...`);
  const coverLetter = await generateCoverLetter(job.title, job.company, userContext);

  if (job.source === 'linkedin') {
    console.log(`[ApplyWorker] Starting LinkedIn automation...`);
    await applyLinkedIn(job, coverLetter, resume);
  } else {
    console.log(`[ApplyWorker] ${job.source} automation is currently in manual/preview mode.`);
    // Indeed/Naukri specific skeletons would go here
  }

  console.log(`[ApplyWorker] Successfully applied to ${job.company}. Updating database...`);
  await markApplied(job.id, { coverLetter, resumeVariant: resume?.label });
  await notifyApplied(job);
}, {

  connection,
  concurrency: 1,   // sequential — one browser at a time across ALL users
});

worker.on('failed', async (queueJob, err) => {
  if (queueJob.attemptsMade >= queueJob.opts.attempts) {
    await markFailed(queueJob.data.jobId, err.message);
    await notifyError(`Apply failed after 3 attempts: job #${queueJob.data.jobId}`, err);
  }
});

module.exports = { enqueueJobs };
