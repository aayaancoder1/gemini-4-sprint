import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

import { SCHEMA_PATH, runMigrations } from './migrate.js';
import { SEED_USERS, SEED_PATIENTS, runSeed } from './seed.js';
import { createRepository } from './repository.js';
import { DEFAULT_DATABASE_URL, createPool } from './connection.js';

function createFakePool(handler) {
  const queries = [];
  const pool = {
    queries,
    async query(sql, params = []) {
      queries.push({ sql, params });
      if (handler) return handler(sql, params, queries);
      return { rows: [], rowCount: 1 };
    },
    async connect() {
      return {
        query: pool.query,
        release() {},
      };
    },
  };
  return pool;
}

test('schema.sql defines users, patients, and visits tables without user password columns', async () => {
  const sql = await fs.readFile(SCHEMA_PATH, 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS users/i);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS patients/i);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS visits/i);
  assert.match(sql, /CHECK \(role IN \('asha', 'doctor', 'district_head'\)\)/i);
  assert.match(sql, /CHECK \(status IN \('pending', 'visited'\)\)/i);
  const sqlNoComments = sql.replace(/--.*$/gm, '');
  assert.doesNotMatch(sqlNoComments, /password/i);
});

test('connection defaults to local Docker Postgres URL', () => {
  assert.match(DEFAULT_DATABASE_URL, /^postgres:\/\/matriraksha:.*@localhost:5432\/matriraksha$/);
  assert.throws(() => createPool(''), /DATABASE_URL/);
});

test('seed fixtures cover 5 users (3 asha, 1 doctor, 1 district_head) and 6 diverse patients', () => {
  assert.equal(SEED_USERS.length, 5);
  assert.equal(SEED_USERS.filter((u) => u.role === 'asha').length, 3);
  assert.equal(SEED_USERS.filter((u) => u.role === 'doctor').length, 1);
  assert.equal(SEED_USERS.filter((u) => u.role === 'district_head').length, 1);

  assert.equal(SEED_PATIENTS.length, 6);
  const flags = new Set(SEED_PATIENTS.map((p) => p.triage_result.risk_flag));
  assert.ok(flags.has('CRITICAL'));
  assert.ok(flags.has('HIGH'));
  assert.ok(flags.has('MODERATE'));
  assert.ok(flags.has('LOW'));

  const statuses = new Set(SEED_PATIENTS.map((p) => p.visit.status));
  assert.ok(statuses.has('pending'));
  assert.ok(statuses.has('visited'));
});

test('runMigrations and runSeed execute idempotent SQL statements', async () => {
  const pool = createFakePool();
  const mig = await runMigrations(pool);
  assert.equal(mig.applied, true);
  assert.equal(pool.queries.length, 1);

  pool.queries.length = 0;
  const seed = await runSeed(pool);
  assert.equal(seed.usersSeeded, SEED_USERS.length);
  assert.equal(seed.patientsSeeded, SEED_PATIENTS.length);
  assert.equal(seed.visitsSeeded, SEED_PATIENTS.length);
  for (const q of pool.queries) {
    assert.match(q.sql, /ON CONFLICT \(id\) DO NOTHING/i);
  }
});

test('repository createPatientWithVisit wraps patient + visit inserts in a transaction and rolls back on error', async () => {
  const pool = createFakePool((sql) => {
    if (sql.includes('INSERT INTO patients')) {
      return { rows: [{ id: 'pat-x', patient_name: 'Test Patient' }], rowCount: 1 };
    }
    if (sql.includes('INSERT INTO visits')) {
      return { rows: [{ id: 'vis-x', patient_id: 'pat-x', status: 'pending' }], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  });

  const repo = createRepository(pool);
  const created = await repo.createPatientWithVisit({
    id: 'pat-x',
    patient_name: 'Test Patient',
    vitals: { bp: '120/80', weight: 65, gestational: 24, symptom: 'none' },
    triage_result: { risk_flag: 'LOW', urgency_score: 2, explanation: 'ok', recommended_action: 'routine' },
    created_by_asha_id: 'asha-anita',
  });

  assert.equal(created.patient.id, 'pat-x');
  assert.equal(created.visit.status, 'pending');
  assert.equal(pool.queries[0].sql, 'BEGIN');
  assert.equal(pool.queries[3].sql, 'COMMIT');

  // Verify rollback on failure
  const failingPool = createFakePool((sql) => {
    if (sql.includes('INSERT INTO visits')) throw new Error('FK violation');
    return { rows: [{ id: 'pat-fail' }], rowCount: 1 };
  });
  const failingRepo = createRepository(failingPool);
  await assert.rejects(
    () =>
      failingRepo.createPatientWithVisit({
        patient_name: 'Fail Patient',
        vitals: {},
        triage_result: {},
        created_by_asha_id: 'bad-id',
      }),
    /FK violation/
  );
  assert.ok(failingPool.queries.some((q) => q.sql === 'ROLLBACK'));
});

test('repository listPatients applies parameterized ashaId and riskFlags filters', async () => {
  const pool = createFakePool(() => ({ rows: [], rowCount: 0 }));
  const repo = createRepository(pool);
  await repo.listPatients({ ashaId: 'asha-anita', riskFlags: ['high', 'critical'] });

  assert.equal(pool.queries.length, 1);
  assert.match(pool.queries[0].sql, /p\.created_by_asha_id = \$1/);
  assert.match(pool.queries[0].sql, /ANY\(\$2::text\[\]\)/);
  assert.deepEqual(pool.queries[0].params, ['asha-anita', ['HIGH', 'CRITICAL']]);
});

test('repository updateVisitStatus validates status and scopes updates safely', async () => {
  const pool = createFakePool(() => ({
    rows: [{ id: 'vis-1', patient_id: 'pat-1', asha_id: 'asha-anita', status: 'visited' }],
    rowCount: 1,
  }));
  const repo = createRepository(pool);

  await assert.rejects(
    () => repo.updateVisitStatus({ patientId: 'pat-1', status: 'invalid' }),
    /Invalid visit status/
  );
  await assert.rejects(
    () => repo.updateVisitStatus({ status: 'visited' }),
    /Either visitId or patientId/
  );

  const updated = await repo.updateVisitStatus({
    patientId: 'pat-1',
    status: 'visited',
    ashaId: 'asha-anita',
  });
  assert.equal(updated.status, 'visited');
  assert.match(pool.queries[0].sql, /asha_id = \$3/);
  assert.deepEqual(pool.queries[0].params, ['visited', 'pat-1', 'asha-anita']);
});

test('repository getDistrictAggregates shapes SQL aggregate counts cleanly', async () => {
  const pool = createFakePool((sql) => {
    if (sql.includes('total_patients')) return { rows: [{ total_patients: 6 }] };
    if (sql.includes('risk_flag')) {
      return { rows: [{ risk_flag: 'CRITICAL', count: 1 }, { risk_flag: 'HIGH', count: 2 }] };
    }
    if (sql.includes('FROM visits')) {
      return { rows: [{ status: 'pending', count: 3 }, { status: 'visited', count: 3 }] };
    }
    return { rows: [{ asha_id: 'asha-anita', asha_name: 'Anita Devi', patient_count: 2, visited_count: 1, pending_count: 1 }] };
  });

  const repo = createRepository(pool);
  const agg = await repo.getDistrictAggregates();
  assert.equal(agg.total_patients, 6);
  assert.deepEqual(agg.by_risk_level, { CRITICAL: 1, HIGH: 2 });
  assert.deepEqual(agg.by_visit_status, { pending: 3, visited: 3 });
  assert.equal(agg.by_asha_worker.length, 1);
});

test('live Postgres migration + seed round-trip (opt-in via TEST_LIVE_DB=1)', {
  skip: process.env.TEST_LIVE_DB !== '1',
}, async () => {
  const pool = createPool();
  try {
    await runMigrations(pool);
    await runSeed(pool);
    const repo = createRepository(pool);
    const users = await repo.listUsers();
    assert.ok(users.length >= 5);
    const agg = await repo.getDistrictAggregates();
    assert.ok(agg.total_patients >= 6);
  } finally {
    await pool.end();
  }
});
