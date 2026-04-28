const express         = require('express');
const multer          = require('multer');
const { requireAuth } = require('./middleware');
const { encryptKey }  = require('../utils/crypto');
const prisma          = require('../db/client');
const { saveFile }    = require('../utils/storage');
const { getLogs }     = require('../utils/activityLog');
const {
  getStats, getRecentApplications, getRunHistory
} = require('../db/queries');

// ──────────────────────────────────────────────────────────────────────────────
// Utility: wraps async route handlers so errors go to the global handler
// ──────────────────────────────────────────────────────────────────────────────
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ──────────────────────────────────────────────────────────────────────────────
// Multer — PDF only, 5 MB cap
// ──────────────────────────────────────────────────────────────────────────────
const upload = multer({
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(Object.assign(new Error('Only PDF files are allowed'), { status: 400 }));
  },
  storage: multer.memoryStorage(),
});

const router = express.Router();

// ──────────────────────────────────────────────────────────────────────────────
// Profile routes
// ──────────────────────────────────────────────────────────────────────────────
router.get('/profile', requireAuth, wrap(async (req, res) => {
  const user = await prisma.user.findUnique({
    where:  { id: req.user.id },
    select: { id: true, email: true, name: true, skills: true,
              targetRoles: true, location: true, resumeVariants: true },
  });
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
}));

router.put('/profile', requireAuth, wrap(async (req, res) => {
  const { skills, targetRoles, location, name } = req.body;

  // Validate arrays
  const safeSkills = Array.isArray(skills) ? skills.map(String).slice(0, 50) : [];
  const safeRoles  = Array.isArray(targetRoles) ? targetRoles.map(String).slice(0, 20) : [];
  const safeLocation = typeof location === 'string' ? location.slice(0, 200) : '';
  const safeName     = typeof name === 'string' ? name.slice(0, 100) : '';

  await prisma.user.update({
    where: { id: req.user.id },
    data:  { skills: safeSkills, targetRoles: safeRoles, location: safeLocation, name: safeName },
  });
  res.json({ ok: true });
}));

router.put('/profile/gemini-key', requireAuth, wrap(async (req, res) => {
  const { gemini_key } = req.body;
  if (!gemini_key || typeof gemini_key !== 'string') {
    return res.status(400).json({ error: 'gemini_key is required' });
  }
  if (!gemini_key.startsWith('AIza') || gemini_key.length < 30) {
    return res.status(400).json({ error: 'Invalid Gemini API key format — should start with "AIza"' });
  }
  await prisma.user.update({
    where: { id: req.user.id },
    data:  { geminiKeyEnc: encryptKey(gemini_key) },
  });
  res.json({ ok: true });
}));

// ──────────────────────────────────────────────────────────────────────────────
// Resume routes
// ──────────────────────────────────────────────────────────────────────────────
router.get('/resumes', requireAuth, wrap(async (req, res) => {
  const resumes = await prisma.resumeVariant.findMany({
    where:   { userId: req.user.id },
    orderBy: { createdAt: 'desc' },
  });
  res.json(resumes);
}));

router.post('/resumes/upload', requireAuth, (req, res, next) => {
  upload.single('resume')(req, res, (err) => {
    if (err) {
      return res.status(err.status || 400).json({ error: err.message });
    }
    next();
  });
}, wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const s3Key = await saveFile(req.file);
  const label = typeof req.body.label === 'string'
    ? req.body.label.slice(0, 100)
    : req.file.originalname;
  const tags = typeof req.body.tags === 'string'
    ? req.body.tags.split(',').map(t => t.trim().slice(0, 50)).filter(Boolean).slice(0, 20)
    : [];

  const resume = await prisma.resumeVariant.create({
    data: { userId: req.user.id, label, tags, s3Key },
  });
  res.json(resume);
}));

router.delete('/resumes/:id', requireAuth, wrap(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!id || isNaN(id)) return res.status(400).json({ error: 'Invalid resume ID' });

  const resume = await prisma.resumeVariant.findUnique({ where: { id } });
  if (!resume || resume.userId !== req.user.id) {
    return res.status(404).json({ error: 'Resume not found' });
  }
  await prisma.resumeVariant.delete({ where: { id } });
  res.json({ ok: true });
}));

// ──────────────────────────────────────────────────────────────────────────────
// Job routes
// ──────────────────────────────────────────────────────────────────────────────
const { runCycleForUser, agentQueue } = require('../agent/orchestrator');

router.get('/jobs', requireAuth, wrap(async (req, res) => {
  const jobs = await getRecentApplications(req.user.id);
  res.json(jobs);
}));

router.post('/jobs/:id/applied', requireAuth, wrap(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!id || isNaN(id)) return res.status(400).json({ error: 'Invalid job ID' });

  const job = await prisma.job.findUnique({ where: { id } });
  if (!job || job.userId !== req.user.id) {
    return res.status(404).json({ error: 'Job not found' });
  }
  await prisma.job.update({
    where: { id },
    data:  { status: 'applied', appliedAt: new Date() },
  });
  res.json({ ok: true });
}));

router.post('/jobs/:id/skip', requireAuth, wrap(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!id || isNaN(id)) return res.status(400).json({ error: 'Invalid job ID' });

  const job = await prisma.job.findUnique({ where: { id } });
  if (!job || job.userId !== req.user.id) {
    return res.status(404).json({ error: 'Job not found' });
  }
  await prisma.job.update({
    where: { id },
    data:  { status: 'skipped' },
  });
  res.json({ ok: true });
}));

// ──────────────────────────────────────────────────────────────────────────────
// Stats & history
// ──────────────────────────────────────────────────────────────────────────────
router.get('/stats', requireAuth, wrap(async (req, res) => {
  const stats = await getStats(req.user.id);
  res.json(stats);
}));

router.get('/runs', requireAuth, wrap(async (req, res) => {
  const runs = await getRunHistory(req.user.id);
  res.json(runs);
}));

// ──────────────────────────────────────────────────────────────────────────────
// Agent trigger
// ──────────────────────────────────────────────────────────────────────────────
router.post('/trigger', requireAuth, wrap(async (req, res) => {
  // Ensure user has a Gemini key before queuing
  if (!req.user.geminiKeyEnc) {
    return res.status(400).json({
      error: 'No Gemini API key configured. Please add your key in Profile settings first.',
    });
  }

  await agentQueue.add('run-for-user', { userId: req.user.id }, {
    attempts:         1,
    removeOnComplete: true,
    jobId: `manual-${req.user.id}-${Date.now()}`,
  });
  res.json({ ok: true, message: 'Agent cycle enqueued' });
}));

// ──────────────────────────────────────────────────────────────────────────────
// Live activity feed
// ──────────────────────────────────────────────────────────────────────────────
router.get('/activity', requireAuth, (req, res) => {
  const since = parseInt(req.query.since, 10) || 0;
  res.json(getLogs(since, 60));
});

module.exports = router;
