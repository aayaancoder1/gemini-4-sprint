import test from 'node:test';
import assert from 'node:assert/strict';

import { createAppServer } from './server.js';

async function withServer(options, fn) {
  const server = createAppServer(options);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /health and GET /healthz return 200 ok status JSON', async () => {
  await withServer({}, async (baseUrl) => {
    for (const path of ['/health', '/healthz']) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.status, 'ok');
      assert.equal(body.service, 'matriraksha-copilot');
      assert.ok(Date.parse(body.timestamp));
    }
  });
});

test('GET / renders vitals form, triage output panel, and referral queue', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /text\/html/);
    const html = await res.text();
    assert.match(html, /id="vitals-form"/);
    assert.match(html, /id="triage-output-root"/);
    assert.match(html, /id="referral-queue"/);
    assert.match(html, /\/api\/triage/);
  });
});

test('POST /api/triage returns 400 with field errors on invalid vitals', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/triage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bp: 'bad', weight: 10, gestational: 60, symptom: '' }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, 'Invalid vitals input');
    assert.ok(body.errors.bp);
    assert.ok(body.errors.weight);
    assert.ok(body.errors.gestational);
    assert.ok(body.errors.symptom);
  });
});

test('POST /api/triage propagates missing GEMINI_API_KEY error cleanly', async () => {
  const prev = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await withServer({}, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/triage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bp: '120/80', weight: 65, gestational: 24, symptom: 'none' }),
      });
      assert.equal(res.status, 500);
      const body = await res.json();
      assert.match(body.error, /GEMINI_API_KEY/);
    });
  } finally {
    if (prev !== undefined) process.env.GEMINI_API_KEY = prev;
  }
});

test('POST /api/triage, GET /api/referrals, and PATCH /api/referrals/:id work end-to-end', async () => {
  const fakeTriage = async (payload) => ({
    risk_flag: payload.systolic >= 140 ? 'HIGH' : 'MODERATE',
    urgency_score: payload.bp === '150/95' ? 9 : 4,
    explanation: `Evaluated BP ${payload.bp}`,
    recommended_action: 'Follow clinical protocol',
    triggered_guidelines: ['ACOG-BP'],
  });

  await withServer({ triageFn: fakeTriage }, async (baseUrl) => {
    const firstRes = await fetch(`${baseUrl}/api/triage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bp: '132/82', weight: 68, gestational: 26, symptom: 'mild fatigue' }),
    });
    assert.equal(firstRes.status, 200);
    const firstBody = await firstRes.json();
    assert.equal(firstBody.referrals.length, 1);

    const secondRes = await fetch(`${baseUrl}/api/triage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bp: '150/95', weight: 74, gestational: 33, symptom: 'severe headache' }),
    });
    assert.equal(secondRes.status, 200);
    const secondBody = await secondRes.json();
    assert.equal(secondBody.referrals.length, 2);
    // Higher urgency (9) should be ranked first
    assert.equal(secondBody.referrals[0].triage.urgency_score, 9);

    const refId = secondBody.referral.id;
    const patchRes = await fetch(`${baseUrl}/api/referrals/${encodeURIComponent(refId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'dispatched' }),
    });
    assert.equal(patchRes.status, 200);
    const patchBody = await patchRes.json();
    assert.equal(patchBody.referral.status, 'dispatched');

    const badPatch = await fetch(`${baseUrl}/api/referrals/${encodeURIComponent(refId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'invalid-status' }),
    });
    assert.equal(badPatch.status, 400);

    const missingPatch = await fetch(`${baseUrl}/api/referrals/nonexistent`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'arrived' }),
    });
    assert.equal(missingPatch.status, 404);

    const listRes = await fetch(`${baseUrl}/api/referrals`);
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.referrals.length, 2);
  });
});

test('POST /api/triage returns 400 on malformed JSON and 404 on unknown routes', async () => {
  await withServer({}, async (baseUrl) => {
    const badJson = await fetch(`${baseUrl}/api/triage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not-json',
    });
    assert.equal(badJson.status, 400);

    const notFound = await fetch(`${baseUrl}/api/unknown`);
    assert.equal(notFound.status, 404);
  });
});
