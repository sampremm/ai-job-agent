require('dotenv').config();
const http       = require('http');
const express    = require('express');
const cors       = require('cors');
const rateLimit  = require('express-rate-limit');
const { Server } = require('socket.io');
const jwt        = require('jsonwebtoken');
const { identityDb } = require('./src/db/client');

const { register, login } = require('./src/api/auth');
const routes              = require('./src/api/routes');
const { logActivity }     = require('./src/utils/activityLog');
const {
  setIO, registerSocket, unregisterSocket
} = require('./src/utils/socketManager');

// ──────────────────────────────────────────────────────────────────────────────
// Process guards
// ──────────────────────────────────────────────────────────────────────────────
process.on('uncaughtException', (err) => {
  logActivity('error', 'Process', `Uncaught Exception: ${err.message}`);
  console.error('[Process] UNCAUGHT EXCEPTION:', err);
});

process.on('unhandledRejection', (reason) => {
  const msg = reason instanceof Error ? reason.message : String(reason);
  logActivity('error', 'Process', `Unhandled Rejection: ${msg}`);
  console.error('[Process] UNHANDLED REJECTION:', reason);
});

// ──────────────────────────────────────────────────────────────────────────────
// Express
// ──────────────────────────────────────────────────────────────────────────────
const app = express();

const CORS_ORIGIN = process.env.FRONTEND_URL || 'http://localhost:5173';

app.use(cors({ origin: CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20,
  message: { error: 'Too many attempts — try again in 15 minutes.' },
  standardHeaders: true, legacyHeaders: false });

const apiLimiter = rateLimit({ windowMs: 60 * 1000, max: 120,
  message: { error: 'Rate limit exceeded.' },
  standardHeaders: true, legacyHeaders: false });

app.get('/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));
app.post('/auth/register', authLimiter, register);
app.post('/auth/login',    authLimiter, login);
app.use('/api', apiLimiter, routes);

app.use((req, res) => res.status(404).json({ error: `${req.method} ${req.path} not found` }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  logActivity('error', 'Express', `${req.method} ${req.path} → ${status}: ${err.message}`);
  res.status(status).json({ error: status < 500 ? err.message : 'Internal server error' });
});

// ──────────────────────────────────────────────────────────────────────────────
// HTTP server + Socket.io
// ──────────────────────────────────────────────────────────────────────────────
const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin:      CORS_ORIGIN,
    credentials: true,
    methods:     ['GET', 'POST'],
  },
  transports:        ['websocket', 'polling'],
  pingTimeout:       30000,
  pingInterval:      10000,
  upgradeTimeout:    10000,
  maxHttpBufferSize: 1e6,
});

// Register io with the socket manager (must be before sub-systems start)
setIO(io);

// ── Socket authentication middleware ────────────────────────────────────────
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token
               || socket.handshake.headers?.authorization?.replace('Bearer ', '');

    if (!token) return next(new Error('Authentication required'));

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user    = await identityDb.user.findUnique({
      where:  { id: payload.userId },
      select: { id: true, email: true, name: true, isActive: true },
    });

    if (!user || !user.isActive) return next(new Error('User not found'));

    socket.userId = user.id;
    socket.user   = user;
    next();
  } catch (err) {
    next(new Error('Invalid token'));
  }
});

// ── Socket connection handler ────────────────────────────────────────────────
io.on('connection', (socket) => {
  const { userId, user } = socket;

  // Join user's personal room
  socket.join(`user:${userId}`);
  registerSocket(userId, socket.id);

  logActivity('info', 'Socket', `${user.name || user.email} connected (${socket.id})`);

  // Send buffered activity history so the client has context immediately
  const { getLogs } = require('./src/utils/activityLog');
  socket.emit('activity:history', getLogs(0, 80));

  socket.emit('activity:history', getLogs(0, 80));

  socket.on('disconnect', (reason) => {
    unregisterSocket(userId, socket.id);
    logActivity('info', 'Socket', `${user.name || user.email} disconnected (${reason})`);
  });

  socket.on('error', (err) => {
    logActivity('warn', 'Socket', `Socket error for user ${userId}: ${err.message}`);
  });
});

// (Workers have been moved to apps/worker)
// Start
// ──────────────────────────────────────────────────────────────────────────────
const PORT = Number(process.env.PORT) || 4000;
const server = httpServer.listen(PORT, async () => {
  logActivity('success', 'Server', `Listening on http://localhost:${PORT} — Socket.io ready`);

  // ── Real-time Event Hub (Kafka Consumer) ───────────────────────────────────
  try {
    const { KafkaManager } = require('@job-agent/shared');
    const { getStats }     = require('./src/db/queries');
    const kafka = new KafkaManager('api-gateway-hub');
    const consumer = kafka.getConsumer();
    
    await kafka.connectConsumer();
    await consumer.subscribe({ topic: 'job-events', fromBeginning: false });
    
    await consumer.run({
      eachMessage: async ({ message }) => {
        const event = message.key?.toString();
        const payload = JSON.parse(message.value?.toString() || '{}');
        const { userId } = payload;

        if (event === 'SCRAPE_COMPLETED') {
          logActivity('info', 'Hub', `Scrape completed for user ${userId}. Updating stats...`);
          const stats = await getStats(userId);
          const { getIO } = require('./src/utils/socketManager');
          const io = getIO();
          if (io) {
            io.to(`user:${userId}`).emit('stats:update', stats);
            io.to(`user:${userId}`).emit('agent:complete', { message: 'Scrape finished!' });
          }
        }
      }
    });
    logActivity('success', 'Hub', 'Kafka Event Hub operational');
  } catch (err) {
    console.error('[Hub] Kafka consumer failed:', err);
  }
});

process.on('SIGTERM', () => {
  logActivity('info', 'Server', 'SIGTERM — shutting down gracefully');
  io.close();
  server.close(() => process.exit(0));
});

module.exports = { app, io };
export {};
