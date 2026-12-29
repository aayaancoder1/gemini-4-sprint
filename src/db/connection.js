// Postgres connection layer (Ponytail rung 4: standard node-postgres `pg` Pool).
// shortcut: SSL config and connection pool tuning deferred until Cloud SQL deploy.

import pg from 'pg';

const { Pool } = pg;

export const DEFAULT_DATABASE_URL = 'postgres://matriraksha:matriraksha@localhost:5432/matriraksha';

let sharedPool = null;

export function createPool(connectionString = process.env.DATABASE_URL || DEFAULT_DATABASE_URL) {
  if (!connectionString || typeof connectionString !== 'string') {
    throw new Error('DATABASE_URL must be a non-empty Postgres connection string.');
  }
  const needsSsl =
    process.env.DATABASE_SSL === 'true' ||
    /[?&]sslmode=(require|verify-ca|verify-full)/i.test(connectionString) ||
    /\.render\.com\b/i.test(connectionString);
  return new Pool(
    needsSsl ? { connectionString, ssl: { rejectUnauthorized: false } } : { connectionString }
  );
}

export function getPool() {
  if (!sharedPool) {
    sharedPool = createPool();
  }
  return sharedPool;
}

export async function closePool() {
  if (sharedPool) {
    const pool = sharedPool;
    sharedPool = null;
    await pool.end();
  }
}
