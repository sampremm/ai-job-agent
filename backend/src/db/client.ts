const { PrismaClient } = require('@prisma/client');
const { Pool }         = require('pg');
const { PrismaPg }     = require('@prisma/adapter-pg');

if (!process.env.DATABASE_URL) {
  throw new Error('[DB] DATABASE_URL is not set. Cannot start without a database connection.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max:              10,  // max connections in pool
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('[DB] Unexpected PG pool error:', err.message);
  // Don't crash — Prisma will retry on next query
});

const adapter = new PrismaPg(pool);
const prisma  = new PrismaClient({
  adapter,
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
});

// Verify connection on startup (non-fatal warning only)
prisma.$connect().then(() => {
  console.log('[DB] Connected to PostgreSQL.');
}).catch(err => {
  console.error('[DB] Initial connection failed:', err.message);
  // Don't crash — queries will fail individually with clear errors
});

module.exports = prisma;
