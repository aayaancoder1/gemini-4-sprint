#!/usr/bin/env node
import assert from 'node:assert/strict';

import { DEFAULT_DATABASE_URL, createPool } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { runSeed } from '../src/db/seed.js';
import { createRepository } from '../src/db/repository.js';
import { createAppServer } from '../src/server.js';

const ALL_SEEDED_PATIENTS = [
  'Sunita Kumari',
  'Rekha Yadav',
  'Lakshmi Bai',
  'Pooja Singh',
  'Geeta Sharma',
  'Asha Rani',
];

function extractSessionCookie(res) {
  const raw = res.headers.get('set-cookie') ?? '';
  const match = raw.match(/mr_session=[^;]+/);
  assert.ok(match, `Expected mr_session cookie in Set-Cookie header, got: ${raw}`);
  return match[0];
}

async function loginAs(baseUrl, userId) {
  const res = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `user_id=${encodeURIComponent(userId)}`,
  });
  assert.equal(res.status, 302, `Expected 302 redirect on login for ${userId}, got ${res.status}`);
  return extractSessionCookie(res);
}

async function main() {
  const connectionString = process.env.DATABASE_URL || DEFAULT_DATABASE_URL;
  const pool = createPool(connectionString);
  let server = null;

  try {
    await runMigrations(pool);
    await runSeed(pool);

    const repository = createRepository(pool);
    server = createAppServer({ repository });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // (a) Unauthenticated requests to /asha, /doctor, /district redirect to /login with zero patient data
    for (const route of ['/asha', '/doctor', '/district']) {
      const res = await fetch(`${baseUrl}${route}`, { redirect: 'manual' });
      assert.equal(res.status, 302, `Unauthenticated ${route} must return 302`);
      assert.match(res.headers.get('location') ?? '', /\/login$/);
      const body = await res.text();
      for (const name of ALL_SEEDED_PATIENTS) {
        assert.ok(!body.includes(name), `Unauthenticated ${route} leaked patient ${name}`);
      }
    }

    const ashaCookie = await loginAs(baseUrl, 'asha-anita');
    const doctorCookie = await loginAs(baseUrl, 'doc-sharma');
    const districtCookie = await loginAs(baseUrl, 'dh-patel');

    // (b) ASHA cannot view /district or /doctor (403, zero leaked patients/aggregates)
    for (const forbiddenRoute of ['/district', '/doctor']) {
      const res = await fetch(`${baseUrl}${forbiddenRoute}`, {
        headers: { Cookie: ashaCookie },
      });
      assert.equal(res.status, 403, `ASHA on ${forbiddenRoute} must return 403`);
      const body = await res.text();
      for (const otherPatient of ['Lakshmi Bai', 'Pooja Singh', 'Geeta Sharma', 'Asha Rani']) {
        assert.ok(!body.includes(otherPatient), `ASHA 403 on ${forbiddenRoute} leaked ${otherPatient}`);
      }
      assert.ok(!body.includes('Total Patients'), `ASHA 403 on ${forbiddenRoute} leaked district aggregates`);
    }

    // (c) Doctor cannot view /asha or /district (403); /doctor shows CRITICAL/HIGH/MODERATE sorted by urgency desc, excludes LOW
    for (const forbiddenRoute of ['/asha', '/district']) {
      const res = await fetch(`${baseUrl}${forbiddenRoute}`, {
        headers: { Cookie: doctorCookie },
      });
      assert.equal(res.status, 403, `Doctor on ${forbiddenRoute} must return 403`);
    }

    {
      const res = await fetch(`${baseUrl}/doctor`, {
        headers: { Cookie: doctorCookie },
      });
      assert.equal(res.status, 200, 'Doctor /doctor must return 200');
      const body = await res.text();
      assert.ok(!body.includes('Asha Rani'), 'Doctor /doctor must exclude LOW-risk patient Asha Rani');
      for (const expected of ['Sunita Kumari', 'Rekha Yadav', 'Lakshmi Bai', 'Pooja Singh', 'Geeta Sharma']) {
        assert.ok(body.includes(expected), `Doctor /doctor missing ${expected}`);
      }
      assert.ok(body.includes('pending') && body.includes('visited'), 'Doctor /doctor must show visit status');
      // Verify urgency_score descending order: Sunita (10) -> Rekha/Lakshmi (8) -> Pooja (5) -> Geeta (4)
      const idxSunita = body.indexOf('Sunita Kumari');
      const idxRekha = body.indexOf('Rekha Yadav');
      const idxPooja = body.indexOf('Pooja Singh');
      const idxGeeta = body.indexOf('Geeta Sharma');
      assert.ok(idxSunita < idxRekha && idxRekha < idxPooja && idxPooja < idxGeeta, 'Doctor /doctor not sorted by urgency_score desc');
    }

    // (d) District Head cannot view /asha or /doctor (403); /district shows aggregates + full patient list
    for (const forbiddenRoute of ['/asha', '/doctor']) {
      const res = await fetch(`${baseUrl}${forbiddenRoute}`, {
        headers: { Cookie: districtCookie },
      });
      assert.equal(res.status, 403, `District Head on ${forbiddenRoute} must return 403`);
    }

    {
      const res = await fetch(`${baseUrl}/district`, {
        headers: { Cookie: districtCookie },
      });
      assert.equal(res.status, 200, 'District Head /district must return 200');
      const body = await res.text();
      assert.ok(body.includes('Total Patients'), 'District /district missing Total Patients aggregate');
      assert.ok(body.includes('By Risk Level'), 'District /district missing By Risk Level aggregate');
      assert.ok(body.includes('By Visit Status'), 'District /district missing By Visit Status aggregate');
      assert.ok(body.includes('Counts by ASHA Worker'), 'District /district missing Counts by ASHA Worker aggregate');
      for (const name of ALL_SEEDED_PATIENTS) {
        assert.ok(body.includes(name), `District /district missing patient ${name}`);
      }
    }

    // (e) ASHA /asha shows ONLY her own patients; PATCH /api/visits/:patientId persists to Postgres; cross-ASHA PATCH returns 403
    {
      const res = await fetch(`${baseUrl}/asha`, {
        headers: { Cookie: ashaCookie },
      });
      assert.equal(res.status, 200, 'ASHA /asha must return 200');
      const body = await res.text();
      assert.ok(body.includes('Sunita Kumari') && body.includes('Rekha Yadav'), 'ASHA /asha missing own patients');
      for (const other of ['Lakshmi Bai', 'Pooja Singh', 'Geeta Sharma', 'Asha Rani']) {
        assert.ok(!body.includes(other), `ASHA /asha leaked another ASHA patient: ${other}`);
      }

      // Cross-ASHA PATCH blocked with 403
      const forbiddenPatch = await fetch(`${baseUrl}/api/visits/pat-103`, {
        method: 'PATCH',
        headers: { Cookie: ashaCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'visited' }),
      });
      assert.equal(forbiddenPatch.status, 403, 'ASHA patching another ASHA patient must return 403');

      // Toggle pat-101 to 'visited' and verify directly in Postgres
      const patchVisited = await fetch(`${baseUrl}/api/visits/pat-101`, {
        method: 'PATCH',
        headers: { Cookie: ashaCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'visited' }),
      });
      assert.equal(patchVisited.status, 200, 'ASHA PATCH /api/visits/pat-101 -> visited must return 200');

      const sqlVisited = await pool.query(
        'SELECT status, visited_at FROM visits WHERE patient_id = $1',
        ['pat-101']
      );
      assert.equal(sqlVisited.rows.length, 1);
      assert.equal(sqlVisited.rows[0].status, 'visited');
      assert.ok(sqlVisited.rows[0].visited_at !== null, 'visited_at must be non-null after visited PATCH');
      console.log(
        `SQL_PROOF pat-101 after PATCH visited: status=${sqlVisited.rows[0].status}, visited_at=${sqlVisited.rows[0].visited_at.toISOString()}`
      );

      // Restore pat-101 to 'pending' and verify directly in Postgres
      const patchPending = await fetch(`${baseUrl}/api/visits/pat-101`, {
        method: 'PATCH',
        headers: { Cookie: ashaCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'pending' }),
      });
      assert.equal(patchPending.status, 200, 'ASHA PATCH /api/visits/pat-101 -> pending must return 200');

      const sqlPending = await pool.query(
        'SELECT status, visited_at FROM visits WHERE patient_id = $1',
        ['pat-101']
      );
      assert.equal(sqlPending.rows[0].status, 'pending');
      assert.equal(sqlPending.rows[0].visited_at, null);
    }

    console.log('verify_t10.mjs: all role-gating and Postgres persistence checks passed');
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await pool.end();
  }
}

main().catch((err) => {
  console.error('verify_t10.mjs FAILED:', err);
  process.exit(1);
});
