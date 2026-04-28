const prisma = require('./client');

async function testConnection() {
  try {
    const res = await prisma.$queryRaw`SELECT NOW()`;
    console.log('[DB TEST] Prisma connection successful. Database time:', res[0].now);
    
    const userCount = await prisma.user.count();
    console.log('[DB TEST] User record count:', userCount);
  } catch (err) {
    console.error('[DB TEST] Connection failed:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

testConnection();
