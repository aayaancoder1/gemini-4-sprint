import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeHtml,
  rankReferrals,
  renderReferralQueueMarkup,
} from './ReferralQueue.js';

function makeEntry(overrides = {}) {
  return {
    id: overrides.id ?? 'p-1',
    patient_name: overrides.patient_name ?? 'Patient A',
    submitted_at: overrides.submitted_at ?? '2026-12-28T10:00:00Z',
    status: overrides.status ?? 'pending',
    vitals: overrides.vitals ?? {
      bp: '120/80',
      weight: 64,
      gestational: 28,
      symptom: 'none',
    },
    triage: overrides.triage ?? {
      risk_flag: ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'][0],
      urgency_score: 10,
      explanation: 'Runtime summary from model.',
      recommended_action: 'Runtime guidance from model.',
    },
  };
}

describe('rankReferrals', () => {
  it('orders highest severity risk_flag first', () => {
    const entries = [
      makeEntry({ id: 'low', triage: { risk_flag: 'LOW', urgency_score: 99 } }),
      makeEntry({ id: 'crit', triage: { risk_flag: 'CRITICAL', urgency_score: 70 } }),
      makeEntry({ id: 'mod', triage: { risk_flag: 'MODERATE', urgency_score: 50 } }),
      makeEntry({ id: 'high', triage: { risk_flag: 'HIGH', urgency_score: 80 } }),
    ];

    const ranked = rankReferrals(entries);
    assert.deepEqual(ranked.map((e) => e.id), ['crit', 'high', 'mod', 'low']);
  });

  it('breaks severity ties by urgency_score descending, then submitted_at ascending, then id', () => {
    const entries = [
      makeEntry({ id: 'c', submitted_at: '2026-12-28T09:00:00Z', triage: { risk_flag: 'HIGH', urgency_score: 75 } }),
      makeEntry({ id: 'b', submitted_at: '2026-12-28T08:00:00Z', triage: { risk_flag: 'HIGH', urgency_score: 75 } }),
      makeEntry({ id: 'a', submitted_at: '2026-12-28T08:00:00Z', triage: { risk_flag: 'HIGH', urgency_score: 75 } }),
      makeEntry({ id: 'top', submitted_at: '2026-12-28T12:00:00Z', triage: { risk_flag: 'HIGH', urgency_score: 88 } }),
    ];

    const ranked = rankReferrals(entries);
    assert.deepEqual(ranked.map((e) => e.id), ['top', 'a', 'b', 'c']);
  });

  it('does not mutate the input array and filters out malformed entries', () => {
    const entries = [
      null,
      'invalid',
      { id: 'no-vitals' },
      makeEntry({ id: 'ok-1', triage: { risk_flag: 'LOW', urgency_score: 10 } }),
      makeEntry({ id: 'ok-2', triage: { risk_flag: 'HIGH', urgency_score: 90 } }),
    ];

    const ranked = rankReferrals(entries);
    assert.equal(ranked.length, 2);
    assert.deepEqual(ranked.map((e) => e.id), ['ok-2', 'ok-1']);
    assert.equal(entries[3].id, 'ok-1');
  });

  it('returns empty array for null/non-array input', () => {
    assert.deepEqual(rankReferrals(null), []);
    assert.deepEqual(rankReferrals(undefined), []);
    assert.deepEqual(rankReferrals({}), []);
  });

  it('filters by riskFlags with MEDIUM/MODERATE aliasing and supports triage_result rows', () => {
    const rows = [
      { id: 'r-low', vitals: { bp: '115/75' }, triage_result: { risk_flag: 'LOW', urgency_score: 2 } },
      { id: 'r-mod', vitals: { bp: '132/84' }, triage_result: { risk_flag: 'MODERATE', urgency_score: 5 } },
      { id: 'r-med', vitals: { bp: '130/82' }, triage_result: { risk_flag: 'MEDIUM', urgency_score: 6 } },
      { id: 'r-high', vitals: { bp: '146/94' }, triage_result: { risk_flag: 'HIGH', urgency_score: 8 } },
    ];

    const filtered = rankReferrals(rows, { riskFlags: ['HIGH', 'MEDIUM'] });
    assert.deepEqual(filtered.map((e) => e.id), ['r-high', 'r-med', 'r-mod']);
  });

  it('supports sortBy: urgency sorting by urgency_score descending first', () => {
    const entries = [
      makeEntry({ id: 'crit-7', triage: { risk_flag: 'CRITICAL', urgency_score: 7 } }),
      makeEntry({ id: 'high-9', triage: { risk_flag: 'HIGH', urgency_score: 9 } }),
      makeEntry({ id: 'mod-7', triage: { risk_flag: 'MODERATE', urgency_score: 7 } }),
    ];

    const ranked = rankReferrals(entries, { sortBy: 'urgency' });
    assert.deepEqual(ranked.map((e) => e.id), ['high-9', 'crit-7', 'mod-7']);
  });
});

describe('renderReferralQueueMarkup', () => {
  it('renders an accessible empty state when queue has no entries', () => {
    const html = renderReferralQueueMarkup([]);
    assert.match(html, /role="status"/);
    assert.match(html, /No referrals in the queue yet/);
  });

  it('renders ranked vitals summary (both T2 and T1 field shapes) and status buttons', () => {
    const html = renderReferralQueueMarkup([
      makeEntry({
        id: 'r1',
        patient_name: 'Maya',
        status: 'dispatched',
        vitals: { bp: '162/112', weight_kg: 72.5, gestational_week: 33, symptoms: ['headache', 'blurred vision'] },
        triage: { risk_flag: 'CRITICAL', urgency_score: 95, explanation: 'Severe BP reading.', recommended_action: 'Immediate transfer.' },
      }),
    ]);

    assert.match(html, /data-rank="1"/);
    assert.match(html, /CRITICAL/);
    assert.match(html, /Score: 95/);
    assert.match(html, /162\/112/);
    assert.match(html, /72\.5 kg/);
    assert.match(html, /Wk 33/);
    assert.match(html, /headache, blurred vision/);
    assert.match(html, /data-status="dispatched" aria-pressed="true"/);
    assert.match(html, /data-status="pending" aria-pressed="false"/);
  });

  it('escapes untrusted HTML across patient, vitals, and triage fields', () => {
    assert.equal(escapeHtml('<script>"\'&'), '&lt;script&gt;&quot;&#39;&amp;');
    const html = renderReferralQueueMarkup([
      makeEntry({
        id: 'x"><script>',
        patient_name: '<img src=x onerror=alert(1)>',
        vitals: { bp: '<b>120/80</b>', weight: 60, gestational: 24, symptom: '<script>bad()</script>' },
        triage: { risk_flag: 'HIGH', urgency_score: 80, explanation: '<i>exp</i>', recommended_action: '<u>act</u>' },
      }),
    ]);

    assert.doesNotMatch(html, /<script>/);
    assert.doesNotMatch(html, /<img /);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.match(html, /&lt;script&gt;bad\(\)&lt;\/script&gt;/);
  });
});
