const { PrismaClient: IdentityClient } = require('../../../../packages/db-identity/client');
const { PrismaClient: VectorClient }   = require('../../../../packages/db-vector/client');
const { Pool }         = require('pg');
const { PrismaPg }     = require('@prisma/adapter-pg');

process.env.DATABASE_URL = process.env.IDENTITY_DATABASE_URL;

const identityPool = new Pool({
  connectionString: process.env.IDENTITY_DATABASE_URL.replace('-pooler', ''),
  max: 10
});

const vectorPool = new Pool({
  connectionString: process.env.VECTOR_DATABASE_URL.replace('-pooler', ''),
  max: 10
});

const identityDb = new IdentityClient({ adapter: new PrismaPg(identityPool) });
const vectorDb   = new VectorClient({ adapter: new PrismaPg(vectorPool) });

identityDb.$connect().then(() => console.log('[DB-Identity] Connected.')).catch(e => console.error(e));
vectorDb.$connect().then(() => console.log('[DB-Vector] Connected.')).catch(e => console.error(e));

module.exports = { identityDb, vectorDb };


