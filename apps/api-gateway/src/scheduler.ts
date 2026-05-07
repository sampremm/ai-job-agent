require('dotenv').config();
const cron = require('node-cron');
const { scheduleAllUsers } = require('./agent/orchestrator');
const { logActivity } = require('./utils/activityLog');

// ──────────────────────────────────────────────────────────────────────────────
// Runs 4× daily: 9am, 1pm, 5pm, 9pm
// NOTE: server.js requires this file — do NOT run it separately or doubled up.
// ──────────────────────────────────────────────────────────────────────────────
const job = cron.schedule('0 9,13,17,21 * * *', async () => {
  logActivity('info', 'Scheduler', 'Cron tick — enqueuing all active users…');
  try {
    await scheduleAllUsers();
  } catch (err) {
    logActivity('error', 'Scheduler', `scheduleAllUsers failed: ${err.message}`);
  }
}, {
  scheduled: true,
  timezone: 'Asia/Kolkata',  // IST — change to your timezone if needed
});

logActivity('success', 'Scheduler', 'Agent scheduler is live (9am, 1pm, 5pm, 9pm IST).');

// Graceful teardown
process.on('SIGTERM', () => job.stop());

module.exports = job;
