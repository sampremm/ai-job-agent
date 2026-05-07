

const MAX_LOG_SIZE = 100;
const logs: any[] = [];

/**
 * @param {'info'|'success'|'warn'|'error'} level
 * @param {string} source  e.g. 'Orchestrator', 'Scraper:LinkedIn'
 * @param {string} message
 * @param {number|null} userId   If provided, emits only to that user's room
 */
function logActivity(level: string, source: string, message: string, userId: any = null) {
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

  // In a distributed setup, this could publish a log event to Kafka instead of direct Socket.io
  // emitActivity(entry);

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

export { logActivity, getLogs };
