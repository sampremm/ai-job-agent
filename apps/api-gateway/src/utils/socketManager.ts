/**
 * socketManager.js
 *
 * Singleton that holds the Socket.io server instance.
 * Initialized once in server.js, then used by activityLog + orchestrator
 * to push real-time events to connected clients.
 */

let _io = null;

// Map: userId → Set of socket IDs (a user may have multiple tabs open)
const userSockets = new Map();

function setIO(io) {
  _io = io;
}

function getIO() {
  return _io;
}

// ──────────────────────────────────────────────────────────────────────────────
// Track socket ↔ user relationships
// ──────────────────────────────────────────────────────────────────────────────
function registerSocket(userId, socketId) {
  if (!userSockets.has(userId)) userSockets.set(userId, new Set());
  userSockets.get(userId).add(socketId);
}

function unregisterSocket(userId, socketId) {
  const sockets = userSockets.get(userId);
  if (sockets) {
    sockets.delete(socketId);
    if (sockets.size === 0) userSockets.delete(userId);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Emit helpers
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Emit an activity log entry to a specific user (or broadcast if userId is null)
 */
function emitActivity(entry, userId = null) {
  if (!_io) return;
  if (userId) {
    _io.to(`user:${userId}`).emit('activity:log', entry);
  } else {
    _io.emit('activity:log', entry); // broadcast to all (e.g. system messages)
  }
}

/**
 * Emit a new/updated job match to a specific user
 */
function emitJobUpdate(userId, job) {
  if (!_io) return;
  _io.to(`user:${userId}`).emit('jobs:update', job);
}

/**
 * Emit updated stats to a specific user
 */
function emitStatsUpdate(userId, stats) {
  if (!_io) return;
  _io.to(`user:${userId}`).emit('stats:update', stats);
}



/**
 * Emit agent lifecycle events
 */
function emitAgentEvent(userId, event, payload: any = {}) {
  if (!_io) return;
  // Also push to Redis stream for the real-time Vercel-like logs
  emitAgentEvent(userId, { type: event, message: payload.message || '', jobId: payload.jobId });
  _io.to(`user:${userId}`).emit(`agent:${event}`, payload);
}

module.exports = {
  setIO, getIO,
  registerSocket, unregisterSocket,
  emitActivity, emitJobUpdate, emitStatsUpdate, emitAgentEvent,
};
