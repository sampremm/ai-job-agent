require('dotenv').config();
const { Queue, Worker }  = require('bullmq');
const IORedis            = require('ioredis');
const { decryptKey }     = require('../utils/crypto');
const { scrapeLinkedIn } = require('../scrapers/linkedin');
const { scrapeIndeed }   = require('../scrapers/indeed');
const { scrapeNaukri }   = require('../scrapers/naukri');
const { scoreRelevance, generatePitch } = require('./filter');
const { notifyApplied }  = require('../notifications/emailNotifier');
const { applyLinkedIn }  = require('../apply/linkedinApply');
const { logActivity }    = require('../utils/activityLog');
const { emitJobUpdate, emitStatsUpdate, emitAgentEvent } = require('../utils/socketManager');
const {
  insertJob, markSkipped, startRun, finishRun, getActiveUsers, getStats
} = require('../db/queries');

const MAX_JOBS_PER_SCAN = 25;
const RATE_LIMIT_DELAY  = 1500; 

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', { maxRetriesPerRequest: null });

connection.on('error', (err) => {
  logActivity('error', 'Redis', `Connection error: ${err.message}. Ensure Redis is running.`);
});

const agentQueue = new Queue('agent-runs', { connection });

// ──────────────────────────────────────────────────────────────────────────────
// On startup: drain any stale/leftover jobs from previous runs.
// Without this, queued jobs from old restarts fire immediately.
// ──────────────────────────────────────────────────────────────────────────────
agentQueue.drain().then(() => {
  logActivity('info', 'Orchestrator', 'Stale job queue cleared on startup.');
}).catch(() => {});

// Worker: concurrency:1 ensures we never run two user cycles at the same time
const agentWorker = new Worker('agent-runs', async (job) => {
  if (job.name === 'run-for-user') {
    await runCycleForUser(job.data.userId);
  }
}, { connection, concurrency: 1 });

logActivity('info', 'Orchestrator', 'Worker initialized and ready for jobs.');

agentWorker.on('failed', (job, err) => {
  logActivity('error', 'Orchestrator:Worker', `Job ${job?.id} failed: ${err.message}`);
});


async function scheduleAllUsers() {
  const users = await getActiveUsers();
  for (const user of users) {
    await agentQueue.add('run-for-user', { userId: user.id }, {
      attempts: 2,
      backoff:  { type: 'fixed', delay: 30000 },
      // Deduplicate: don't re-queue if an identical job already exists
      jobId: `user-${user.id}-${Math.floor(Date.now() / 3600000)}`, // one per hour
    });
  }
  logActivity('info', 'Orchestrator', `Enqueued ${users.length} users for scanning.`);
}

async function runCycleForUser(userId) {
  const startTime = Date.now();
  const userResult = await getActiveUsers();
  const user = userResult.find(u => u.id === userId);
  if (!user || !user.geminiKeyEnc) {
    logActivity('warn', 'Orchestrator', `User ${userId} not found or missing Gemini key. Skipping.`);
    return;
  }

  const userContext = {
    id:             user.id,
    name:           user.name,
    email:          user.email,
    skills:         user.skills || [],
    targetRoles:    user.targetRoles || [],
    location:       user.location,
    geminiKey:      decryptKey(user.geminiKeyEnc),
    resumeVariants: user.resumeVariants || [],
  };

  const runId = await startRun(userId);
  let jobsScraped = 0, jobsSkipped = 0;
  const role = userContext.targetRoles[0] || 'Developer';

  try {
    logActivity('info', 'Orchestrator', `Starting scan for "${role}" in ${userContext.location} (user ${userId})`, userId);
    emitAgentEvent(userId, 'start', { role, location: userContext.location });
    
    const results = await Promise.allSettled([
      scrapeLinkedIn(role, userContext.location),
      scrapeIndeed(role, userContext.location),
      scrapeNaukri(role, userContext.location),
    ]);

    const allJobs = results.flatMap(r => r.status === 'fulfilled' ? r.value : []);
    logActivity('info', 'Orchestrator', `Scrape complete — ${allJobs.length} raw jobs found across all sources.`, userId);
    
    const limitedJobs = allJobs.slice(0, MAX_JOBS_PER_SCAN);
    jobsScraped = limitedJobs.length;

    for (const job of limitedJobs) {
      logActivity('info', 'Orchestrator', `Scoring: "${job.title}" at ${job.company}…`, userId);
      job.relevanceScore = await scoreRelevance(job, userContext);
      
      if (job.relevanceScore >= 0.6) {
        logActivity('success', 'Orchestrator', `🔥 Hot match (${(job.relevanceScore * 100).toFixed(0)}%): ${job.title} @ ${job.company} — generating pitch…`, userId);
        const aiData = await generatePitch(job, userContext);
        job.aiPitch   = aiData.pitch;
        job.applyLine = aiData.applyLine;
        logActivity('success', 'Orchestrator', `Pitch ready for ${job.company}.`, userId);
        
        // Attempt inline auto-apply for LinkedIn
        if (job.source === 'linkedin') {
          logActivity('info', 'Orchestrator', `Attempting to auto-apply for ${job.company} on LinkedIn…`, userId);
          try {
            await applyLinkedIn(job, job.aiPitch, null);
            job.status = 'applied';
            job.appliedAt = new Date();
            logActivity('success', 'Orchestrator', `✅ Auto-apply script executed for ${job.company}.`, userId);
          } catch (e) {
            logActivity('warn', 'Orchestrator', `Auto-apply was not possible: ${e.message}`, userId);
            job.status = 'pending';
          }
        }
        
      } else {
        logActivity('info', 'Orchestrator', `Low match (${(job.relevanceScore * 100).toFixed(0)}%): ${job.title} — skipping.`, userId);
      }

      const inserted = await insertJob({ ...job, userId });
      if (!inserted) continue;
      
      // Always emit to frontend so the user can see all jobs scraped
      emitJobUpdate(userId, { ...inserted, aiPitch: job.aiPitch, applyLine: job.applyLine });

      if (job.relevanceScore < 0.6) {
        await markSkipped(inserted.id);
        jobsSkipped++;
      } else {
        // Email user inline before skipping to the next job
        try {
          await notifyApplied({ ...job, ...inserted }, userContext);
          logActivity('success', 'Orchestrator', `Email notification sent for ${job.company}.`, userId);
        } catch (e) {
          logActivity('warn', 'Orchestrator', `Failed to send email: ${e.message}`, userId);
        }
      }

      // Push live stats update so the stat cards refresh without polling
      const updatedStats = await getStats(userId).catch(() => null);
      if (updatedStats) emitStatsUpdate(userId, updatedStats);

      await sleep(RATE_LIMIT_DELAY);
    }

    const duration = ((Date.now() - startTime) / 1000).toFixed(1)+'s';
    logActivity('success', 'Orchestrator', `✅ Cycle complete. Time: ${duration}. Scraped: ${jobsScraped}, Matched: ${jobsScraped - jobsSkipped}, Skipped: ${jobsSkipped}`, userId);
    emitAgentEvent(userId, 'complete', { duration, jobsScraped, matched: jobsScraped - jobsSkipped, jobsSkipped });
    
    await finishRun(runId, {
      jobsScraped, jobsApplied: 0, jobsSkipped, jobsFailed: 0,
      durationMs: Date.now() - startTime,
    });

  } catch (err) {
    logActivity('error', 'Orchestrator', `Fatal error for user ${userId}: ${err.message}`);
    await finishRun(runId, {
      jobsScraped, jobsApplied: 0, jobsSkipped, jobsFailed: 0,
      durationMs: Date.now() - startTime,
      error: err.message,
    });
  }
}


module.exports = { scheduleAllUsers, runCycleForUser, agentQueue };
