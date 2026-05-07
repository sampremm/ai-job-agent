const { emitActivity } = require('./socketManager');

const MAX_LOG_SIZE = 200;
const logs = [];

/**
 * @param {'info'|'success'|'warn'|'error'} level
 * @param {string} source  e.g. 'Orchestrator', 'Scraper:LinkedIn'
 * @param {string} message
 * @param {number|null} userId   If provided, emits only to that user's room
 */
function logActivity(level, source, message, userId = null) {
  const entry = {
    id:        Date.now() + Math.random(),
    timestamp: new Date().toISOString(),
    level,
    source,
    message,
    userId,   // stored so frontend can filter if needed
  };

  logs.push(entry);
  if (logs.length > MAX_LOG_SIZE) logs.shift();

  // Mirror to console
  const prefix = `[${source}]`;
  if      (level === 'error') console.error(prefix, message);
  else if (level === 'warn')  console.warn(prefix, message);
  else                        console.log(prefix, message);

  // Push via WebSocket — immediate, no polling needed
  try {
    emitActivity(entry, userId);
  } catch (err) {
    // We don't want a socket failure to crash the entire logging call/request
    console.error('[ActivityLog] WebSocket emission failed:', err.message);
  }

  return entry;
}

/**
 * REST fallback — returns recent logs for /api/activity (used if socket disconnected)
 */
function getLogs(since = 0, limit = 100) {
  return logs
    .filter(l => new Date(l.timestamp).getTime() > since)
    .slice(-limit);
}

module.exports = { logActivity, getLogs };
export {};
