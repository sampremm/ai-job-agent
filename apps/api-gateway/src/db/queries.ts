const crypto = require('crypto');
const { identityDb, vectorDb } = require('./client');
const { generateEmbedding } = require('@job-agent/shared');

const hashLink = (link: string) => crypto.createHash('sha256').update(link).digest('hex');
const hashIdempotency = (userId: number, link: string) => crypto.createHash('sha256').update(`${userId}:${link}`).digest('hex');

async function transitionJob(jobId: number, newStatus: string, meta: any = {}) {
  const job = await vectorDb.job.findUnique({ where: { id: jobId } });
  if (!job) return null;

  const terminal = ['SENT', 'DEAD_LETTER', 'SKIPPED'];
  if (terminal.includes(job.status)) return job;

  return vectorDb.job.update({
    where: { id: jobId },
    data: {
      status: newStatus,
      statusHistory: {
        push: { from: job.status, to: newStatus, ts: new Date(), ...meta }
      }
    }
  });
}

async function insertJob({ title, company, location, link, source, relevanceScore, aiPitch, applyLine, userId }: any, userContext: any = null) {
  const idempotencyKey = hashIdempotency(userId, link);
  const job = await vectorDb.job.upsert({
    where:  { idempotencyKey },
    update: { relevanceScore, aiPitch, applyLine },
    create: { title, company, location, link, linkHash: hashLink(link), source, relevanceScore, aiPitch, applyLine, userId, idempotencyKey, status: 'QUEUED' },
  });

  if (userContext && (userContext.aiKeyEnc || userContext.geminiKeyEnc)) {
    try {
      const embedding = await generateEmbedding(`${title} ${company} ${location || ''}`, userContext);
      await vectorDb.$executeRaw`UPDATE jobs SET embedding = ${embedding}::vector WHERE id = ${job.id}`;
    } catch (err: any) {
      console.error('[DB] Failed to generate/store embedding:', err.message);
    }
  }

  return job;
}

async function getPendingJobs(userId: number, userContext: any = null, limit = 20) {
  if (userContext && (userContext.aiKeyEnc || userContext.geminiKeyEnc)) {
    try {
      const profileText = `${(userContext.targetRoles || []).join(' ')} ${(userContext.skills || []).join(' ')}`;
      const profileEmbedding = await generateEmbedding(profileText, userContext);
      
      const scored = await vectorDb.$queryRaw`
        SELECT id, title, company, source, link, status,
          1 - (embedding <=> ${profileEmbedding}::vector) AS score
        FROM jobs
        WHERE "userId" = ${userId} AND status = 'QUEUED'
        ORDER BY score DESC
        LIMIT ${limit}
      `;
      return (scored as any[]).map((s) => ({ ...s, relevanceScore: s.score }));
    } catch (err: any) {
      console.error('[DB] pgvector scoring failed:', err.message);
    }
  }
  
  return vectorDb.job.findMany({
    where:   { userId, status: 'QUEUED' },
    orderBy: { createdAt: 'desc' },
    take:    limit,
  });
}

async function markApplied(id: number, { coverLetter, resumeVariant }: any) {
  await transitionJob(id, 'SENT', { coverLetter, resumeVariant });
  return vectorDb.job.update({
    where: { id },
    data:  { appliedAt: new Date(), coverLetter, resumeVariant },
  });
}

async function markFailed(id: number, errorMessage: string) {
  await transitionJob(id, 'FAILED', { errorMessage });
  return vectorDb.job.update({ where: { id }, data: { errorMessage } });
}

async function markSkipped(id: number) {
  return transitionJob(id, 'SKIPPED');
}

async function getStats(userId: number) {
  const [total, applied, pending, failed, skipped] = await Promise.all([
    vectorDb.job.count({ where: { userId } }),
    vectorDb.job.count({ where: { userId, status: 'SENT' } }),
    vectorDb.job.count({ where: { userId, status: { in: ['QUEUED', 'SCORING', 'APPLYING'] } } }),
    vectorDb.job.count({ where: { userId, status: { in: ['FAILED', 'DEAD_LETTER'] } } }),
    vectorDb.job.count({ where: { userId, status: 'SKIPPED' } }),
  ]);
  return { total, applied, pending, failed, skipped };
}

async function getRecentApplications(userId: number, limit = 50) {
  return vectorDb.job.findMany({
    where:   { userId, status: { in: ['SENT', 'QUEUED', 'SKIPPED', 'SCORING', 'APPLYING'] } },
    orderBy: { createdAt: 'desc' },
    take:    limit,
    select:  { id: true, title: true, company: true, source: true,
                relevanceScore: true, appliedAt: true, link: true,
                aiPitch: true, applyLine: true, status: true },
  });
}

async function startRun(userId: number) {
  const run = await vectorDb.agentRun.create({ data: { userId } });
  return run.id;
}

async function finishRun(runId: number, { jobsScraped, jobsApplied, jobsSkipped, jobsFailed, durationMs, error = null }: any) {
  return vectorDb.agentRun.update({
    where: { id: runId },
    data:  { finishedAt: new Date(), jobsScraped, jobsApplied, jobsSkipped, jobsFailed, durationMs, error },
  });
}

async function getRunHistory(userId: number, limit = 10) {
  return vectorDb.agentRun.findMany({
    where:   { userId },
    orderBy: { startedAt: 'desc' },
    take:    limit,
  });
}

async function getUserWithResumes(userId: number) {
  return identityDb.user.findUnique({
    where:   { id: userId },
    include: { resumeVariants: true },
  });
}

async function getActiveUsers() {
  return identityDb.user.findMany({
    where:   { isActive: true },
    include: { resumeVariants: true },
  });
}

module.exports = {
  transitionJob,
  insertJob, getPendingJobs, markApplied, markFailed, markSkipped,
  getStats, getRecentApplications,
  startRun, finishRun, getRunHistory,
  getUserWithResumes, getActiveUsers,
  identityDb, vectorDb
};
export {};
