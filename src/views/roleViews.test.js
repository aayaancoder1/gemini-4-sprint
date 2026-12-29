import test from 'node:test';
import assert from 'node:assert/strict';

import { createAppServer } from '../server.js';
import { createSessionCookie } from '../auth/session.js';
import { renderAshaView, renderDoctorView, renderDistrictView } from './roleViews.js';

const TEST_SECRET = 'test-session-secret-for-role-views';

function createInMemoryRepository() {
  const users = [
    { id: 'asha-anita', name: 'Anita Devi', role: 'asha' },
    { id: 'asha-kavita', name: 'Kavita Verma', role: 'asha' },
    { id: 'doc-sharma', name: 'Dr. Priya Sharma', role: 'doctor' },
    { id: 'dh-patel', name: 'Rajesh Patel', role: 'district_head' },
  ];

  const patients = [
    {
      id: 'pat-1',
      patient_name: 'Sunita Critical',
      created_by_asha_id: 'asha-anita',
      asha_name: 'Anita Devi',
      created_at: '2026-12-28T06:00:00Z',
      vitals: { bp: '166/114', weight: 78, gestational: 34, symptom: 'severe headache' },
      triage_result: {
        risk_flag: 'CRITICAL',
        urgency_score: 10,
        explanation: 'Severe hypertension.',
        recommended_action: 'Immediate referral.',
      },
      visit_id: 'vis-1',
      visit_status: 'pending',
      visited_at: null,
    },
    {
      id: 'pat-2',
      patient_name: 'Lakshmi High',
      created_by_asha_id: 'asha-kavita',
      asha_name: 'Kavita Verma',
      created_at: '2026-12-28T07:00:00Z',
      vitals: { bp: '146/94', weight: 70, gestational: 32, symptom: 'facial swelling' },
      triage_result: {
        risk_flag: 'HIGH',
        urgency_score: 8,
        explanation: 'Preeclampsia concern.',
        recommended_action: 'Same-day physician review.',
      },
      visit_id: 'vis-2',
      visit_status: 'visited',
      visited_at: '2026-12-28T09:00:00Z',
    },
    {
      id: 'pat-3',
      patient_name: 'Pooja Medium',
      created_by_asha_id: 'asha-anita',
      asha_name: 'Anita Devi',
      created_at: '2026-12-28T08:00:00Z',
      vitals: { bp: '132/84', weight: 68, gestational: 28, symptom: 'mild edema' },
      triage_result: {
        risk_flag: 'MODERATE',
        urgency_score: 5,
        explanation: 'Elevated BP.',
        recommended_action: 'Repeat BP within 48h.',
      },
      visit_id: 'vis-3',
      visit_status: 'pending',
      visited_at: null,
    },
    {
      id: 'pat-4',
      patient_name: 'Asha Low',
      created_by_asha_id: 'asha-kavita',
      asha_name: 'Kavita Verma',
      created_at: '2026-12-28T08:30:00Z',
      vitals: { bp: '114/72', weight: 61, gestational: 22, symptom: 'none' },
      triage_result: {
        risk_flag: 'LOW',
        urgency_score: 2,
        explanation: 'Normal vitals.',
        recommended_action: 'Routine care.',
      },
      visit_id: 'vis-4',
      visit_status: 'visited',
      visited_at: '2026-12-28T10:00:00Z',
    },
  ];

  return {
    users,
    patients,
    async listUsers() {
      return users.slice();
    },
    async getUserById(id) {
      return users.find((u) => u.id === id) ?? null;
    },
    async listPatients({ ashaId } = {}) {
      return ashaId ? patients.filter((p) => p.created_by_asha_id === ashaId) : patients.slice();
    },
    async getPatientById(id) {
      return patients.find((p) => p.id === id) ?? null;
    },
    async createPatientWithVisit({ patient_name, vitals, triage_result, created_by_asha_id }) {
      const asha = users.find((u) => u.id === created_by_asha_id);
      const id = `pat-${patients.length + 1}`;
      const record = {
        id,
        patient_name,
        vitals,
        triage_result,
        created_by_asha_id,
        asha_name: asha?.name ?? created_by_asha_id,
        created_at: new Date().toISOString(),
        visit_id: `vis-${patients.length + 1}`,
        visit_status: 'pending',
        visited_at: null,
      };
      patients.push(record);
      return { patient: record, visit: { id: record.visit_id, patient_id: id, asha_id: created_by_asha_id, status: 'pending', visited_at: null } };
    },
    async updateVisitStatus({ patientId, status, ashaId }) {
      const patient = patients.find((p) => p.id === patientId && (!ashaId || p.created_by_asha_id === ashaId));
      if (!patient) return null;
      patient.visit_status = status;
      patient.visited_at = status === 'visited' ? new Date().toISOString() : null;
      return { id: patient.visit_id, patient_id: patientId, asha_id: patient.created_by_asha_id, status, visited_at: patient.visited_at };
    },
    async getDistrictAggregates() {
      const by_risk_level = {};
      const by_visit_status = { pending: 0, visited: 0 };
      const byAshaMap = new Map();

      for (const u of users.filter((user) => user.role === 'asha')) {
        byAshaMap.set(u.id, { asha_id: u.id, asha_name: u.name, patient_count: 0, visited_count: 0, pending_count: 0 });
      }
      for (const p of patients) {
        const flag = p.triage_result.risk_flag;
        by_risk_level[flag] = (by_risk_level[flag] ?? 0) + 1;
        by_visit_status[p.visit_status] = (by_visit_status[p.visit_status] ?? 0) + 1;
        const agg = byAshaMap.get(p.created_by_asha_id);
        if (agg) {
          agg.patient_count += 1;
          if (p.visit_status === 'visited') agg.visited_count += 1;
          else agg.pending_count += 1;
        }
      }
      return {
        total_patients: patients.length,
        by_risk_level,
        by_visit_status,
        by_asha_worker: Array.from(byAshaMap.values()),
      };
    },
  };
}

function cookieFor(user) {
  return createSessionCookie(user, { secret: TEST_SECRET }).split(';')[0];
}

async function withServer(options, fn) {
  const server = createAppServer({ sessionSecret: TEST_SECRET, ...options });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /login, POST /login redirects per role with signed cookie, and POST /logout clears cookie', async () => {
  const repository = createInMemoryRepository();
  await withServer({ repository }, async (baseUrl) => {
    const loginPageRes = await fetch(`${baseUrl}/login`);
    assert.equal(loginPageRes.status, 200);
    const loginHtml = await loginPageRes.text();
    assert.match(loginHtml, /Anita Devi/);
    assert.match(loginHtml, /Dr\. Priya Sharma/);
    assert.doesNotMatch(loginHtml, /type="password"/i);

    const cases = [
      ['asha-anita', '/asha'],
      ['doc-sharma', '/doctor'],
      ['dh-patel', '/district'],
    ];
    for (const [userId, expectedPath] of cases) {
      const res = await fetch(`${baseUrl}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `user_id=${encodeURIComponent(userId)}`,
        redirect: 'manual',
      });
      assert.equal(res.status, 302);
      assert.equal(res.headers.get('location'), expectedPath);
      assert.match(res.headers.get('set-cookie') ?? '', /mr_session=/);
      assert.match(res.headers.get('set-cookie') ?? '', /HttpOnly/);
    }

    const logoutRes = await fetch(`${baseUrl}/logout`, { method: 'POST', redirect: 'manual' });
    assert.equal(logoutRes.status, 302);
    assert.equal(logoutRes.headers.get('location'), '/login');
    assert.match(logoutRes.headers.get('set-cookie') ?? '', /Max-Age=0/);
  });
});

test('role gating enforces 302 when unauthenticated and 403 when wrong role with no data leak', async () => {
  const repository = createInMemoryRepository();
  const [asha, , doctor, district] = repository.users;

  await withServer({ repository }, async (baseUrl) => {
    // Unauthenticated -> 302 /login
    for (const route of ['/asha', '/doctor', '/district']) {
      const res = await fetch(`${baseUrl}${route}`, { redirect: 'manual' });
      assert.equal(res.status, 302);
      assert.equal(res.headers.get('location'), '/login');
    }

    // ASHA cannot load /district or /doctor
    for (const route of ['/district', '/doctor']) {
      const res = await fetch(`${baseUrl}${route}`, { headers: { Cookie: cookieFor(asha) } });
      assert.equal(res.status, 403);
      const html = await res.text();
      assert.doesNotMatch(html, /Lakshmi High/);
      assert.doesNotMatch(html, /Asha Low/);
    }

    // Doctor cannot load /asha or /district
    for (const route of ['/asha', '/district']) {
      const res = await fetch(`${baseUrl}${route}`, { headers: { Cookie: cookieFor(doctor) } });
      assert.equal(res.status, 403);
    }

    // District head cannot load /asha or /doctor
    for (const route of ['/asha', '/doctor']) {
      const res = await fetch(`${baseUrl}${route}`, { headers: { Cookie: cookieFor(district) } });
      assert.equal(res.status, 403);
    }
  });
});

test('/asha scopes patients to logged-in ASHA and PATCH /api/visits/:patientId toggles status safely', async () => {
  const repository = createInMemoryRepository();
  const [anita, kavita, doctor] = repository.users;

  await withServer({ repository }, async (baseUrl) => {
    const ashaRes = await fetch(`${baseUrl}/asha`, { headers: { Cookie: cookieFor(anita) } });
    assert.equal(ashaRes.status, 200);
    const html = await ashaRes.text();
    assert.match(html, /Sunita Critical/);
    assert.match(html, /Pooja Medium/);
    assert.doesNotMatch(html, /Lakshmi High/);
    assert.doesNotMatch(html, /Asha Low/);

    // Toggle Anita's patient pending -> visited
    const toggleRes = await fetch(`${baseUrl}/api/visits/pat-1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieFor(anita) },
      body: JSON.stringify({ status: 'visited' }),
    });
    assert.equal(toggleRes.status, 200);
    const toggleBody = await toggleRes.json();
    assert.equal(toggleBody.visit.status, 'visited');
    assert.ok(toggleBody.visit.visited_at);

    // Other ASHA cannot toggle Anita's patient -> 403
    const crossAsha = await fetch(`${baseUrl}/api/visits/pat-1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieFor(kavita) },
      body: JSON.stringify({ status: 'pending' }),
    });
    assert.equal(crossAsha.status, 403);

    // Doctor cannot call ASHA visit endpoint -> 403
    const docAttempt = await fetch(`${baseUrl}/api/visits/pat-1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieFor(doctor) },
      body: JSON.stringify({ status: 'pending' }),
    });
    assert.equal(docAttempt.status, 403);

    // Unauthenticated -> 401
    const unauth = await fetch(`${baseUrl}/api/visits/pat-1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'pending' }),
    });
    assert.equal(unauth.status, 401);
  });
});

test('/doctor filters to CRITICAL/HIGH/MODERATE sorted by urgency desc and excludes LOW', async () => {
  const repository = createInMemoryRepository();
  const [, , doctor] = repository.users;

  await withServer({ repository }, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/doctor`, { headers: { Cookie: cookieFor(doctor) } });
    assert.equal(res.status, 200);
    const html = await res.text();

    assert.match(html, /Sunita Critical/);
    assert.match(html, /Lakshmi High/);
    assert.match(html, /Pooja Medium/);
    assert.doesNotMatch(html, /Asha Low/);

    const idxCritical = html.indexOf('Sunita Critical');
    const idxHigh = html.indexOf('Lakshmi High');
    const idxMedium = html.indexOf('Pooja Medium');
    assert.ok(idxCritical < idxHigh && idxHigh < idxMedium);
    assert.match(html, /visited/);
    assert.match(html, /pending/);
  });
});

test('/district displays aggregate counts and full patient list', async () => {
  const repository = createInMemoryRepository();
  const [, , , district] = repository.users;

  await withServer({ repository }, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/district`, { headers: { Cookie: cookieFor(district) } });
    assert.equal(res.status, 200);
    const html = await res.text();

    assert.match(html, /data-stat="total-patients">4</);
    assert.match(html, /data-stat="visited-count">2</);
    assert.match(html, /data-stat="pending-count">2</);
    assert.match(html, /Anita Devi/);
    assert.match(html, /Kavita Verma/);
    assert.match(html, /Sunita Critical/);
    assert.match(html, /Asha Low/);
  });
});

test('POST /api/triage persists to repository when authenticated as ASHA', async () => {
  const repository = createInMemoryRepository();
  const [anita] = repository.users;
  const fakeTriage = async () => ({
    risk_flag: 'HIGH',
    urgency_score: 8,
    explanation: 'Test evaluation.',
    recommended_action: 'Test action.',
    triggered_guidelines: ['ACOG-BP'],
  });

  await withServer({ repository, triageFn: fakeTriage }, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/triage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieFor(anita) },
      body: JSON.stringify({
        patient_name: 'Meena New',
        bp: '148/94',
        weight: 71,
        gestational: 31,
        symptom: 'headache',
      }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.saved.patient.patient_name, 'Meena New');
    assert.equal(body.saved.patient.created_by_asha_id, 'asha-anita');
    assert.equal(repository.patients.length, 5);
  });
});

test('view renderers escape untrusted HTML safely', () => {
  const xssPatient = {
    id: 'xss-1',
    patient_name: '<script>alert(1)</script>',
    created_by_asha_id: 'asha-1',
    asha_name: '<b>Asha</b>',
    vitals: { bp: '150/95', weight: 70, gestational: 30, symptom: '<img src=x>' },
    triage_result: { risk_flag: 'HIGH', urgency_score: 8, explanation: '<i>e</i>', recommended_action: '<u>a</u>' },
    visit_status: 'pending',
  };
  const ashaHtml = renderAshaView({ session: { userId: 'asha-1', name: 'Asha', role: 'asha' }, patients: [xssPatient] });
  const docHtml = renderDoctorView({ session: { userId: 'doc-1', name: 'Doc', role: 'doctor' }, patients: [xssPatient] });
  const distHtml = renderDistrictView({
    session: { userId: 'dh-1', name: 'DH', role: 'district_head' },
    aggregates: { total_patients: 1, by_risk_level: { HIGH: 1 }, by_visit_status: { pending: 1, visited: 0 }, by_asha_worker: [] },
    patients: [xssPatient],
  });

  for (const html of [ashaHtml, docHtml, distHtml]) {
    assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  }
});
