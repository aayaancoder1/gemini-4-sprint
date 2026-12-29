// Idempotent schema migration runner.
// Run directly via: node src/db/migrate.js

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { closePool, getPool } from './connection.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

export async function runMigrations(pool = getPool()) {
  const sql = await fs.readFile(SCHEMA_PATH, 'utf8');
  await pool.query(sql);
  return { applied: true, schemaPath: SCHEMA_PATH };
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  try {
    const result = await runMigrations();
    console.log(`Migrations applied cleanly from ${result.schemaPath}`);
  } finally {
    await closePool();
  }
}
