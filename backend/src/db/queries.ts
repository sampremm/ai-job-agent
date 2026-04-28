const crypto = require('crypto');
const prisma = require('./client');

const hashLink = (link) =>
  crypto.createHash('sha256').update(link).digest('hex');

// Jobs
async function insertJob({ title, company, location, link, source, relevanceScore, aiPitch, applyLine, userId }) {
  return prisma.job.upsert({
    where:  { linkHash: hashLink(link) },
    update: { relevanceScore, aiPitch, applyLine },
    create: { title, company, location, link, linkHash: hashLink(link), source, relevanceScore, aiPitch, applyLine, userId },
  });
}


async function getPendingJobs(userId, minScore = 0.6, limit = 20) {
  return prisma.job.findMany({
    where:   { userId, status: 'pending', relevanceScore: { gte: minScore } },
    orderBy: { relevanceScore: 'desc' },
    take:    limit,
  });
}

async function markApplied(id, { coverLetter, resumeVariant }) {
  return prisma.job.update({
    where: { id },
    data:  { status: 'applied', appliedAt: new Date(), coverLetter, resumeVariant },
  });
}

async function markFailed(id, errorMessage) {
  return prisma.job.update({ where: { id }, data: { status: 'failed', errorMessage } });
}

async function markSkipped(id) {
  return prisma.job.update({ where: { id }, data: { status: 'skipped' } });
}

async function getStats(userId) {
  const [total, applied, pending, failed, skipped] = await Promise.all([
    prisma.job.count({ where: { userId } }),
    prisma.job.count({ where: { userId, status: 'applied' } }),
    prisma.job.count({ where: { userId, status: 'pending' } }),
    prisma.job.count({ where: { userId, status: 'failed' } }),
    prisma.job.count({ where: { userId, status: 'skipped' } }),
  ]);
  return { total, applied, pending, failed, skipped };
}

async function getRecentApplications(userId, limit = 50) {
  return prisma.job.findMany({
    where:   { userId, status: { in: ['applied', 'pending', 'skipped'] } },
    orderBy: { createdAt: 'desc' },
    take:    limit,
    select:  { id: true, title: true, company: true, source: true,
                relevanceScore: true, appliedAt: true, link: true,
                aiPitch: true, applyLine: true, status: true },
  });
}


// Agent runs
async function startRun(userId) {
  const run = await prisma.agentRun.create({ data: { userId } });
  return run.id;
}

async function finishRun(runId, { jobsScraped, jobsApplied, jobsSkipped, jobsFailed, durationMs, error = null }) {
  return prisma.agentRun.update({
    where: { id: runId },
    data:  { finishedAt: new Date(), jobsScraped, jobsApplied, jobsSkipped, jobsFailed, durationMs, error },
  });
}

async function getRunHistory(userId, limit = 10) {
  return prisma.agentRun.findMany({
    where:   { userId },
    orderBy: { startedAt: 'desc' },
    take:    limit,
  });
}

// Users
async function getUserWithResumes(userId) {
  return prisma.user.findUnique({
    where:   { id: userId },
    include: { resumeVariants: true },
  });
}

async function getActiveUsers() {
  return prisma.user.findMany({
    where:   { isActive: true, geminiKeyEnc: { not: null } },
    include: { resumeVariants: true },
  });
}

module.exports = {
  insertJob, getPendingJobs, markApplied, markFailed, markSkipped,
  getStats, getRecentApplications,
  startRun, finishRun, getRunHistory,
  getUserWithResumes, getActiveUsers,
};
