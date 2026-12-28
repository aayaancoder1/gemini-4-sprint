import test from 'node:test';
import assert from 'node:assert/strict';

import {
  escapeHtml,
  normalizeVitalsForTriage,
  renderTriageOutputMarkup,
  createTriageController,
  mountTriageOutput,
} from './TriageOutput.js';

test('escapeHtml neutralizes HTML special characters', () => {
  assert.equal(
    escapeHtml('<img src=x onerror="alert(\'xss\')">&'),
    '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;'
  );
});

test('normalizeVitalsForTriage converts VitalsForm shape to triagePatient shape', () => {
  assert.deepEqual(
    normalizeVitalsForTriage({
      bp: '140/90',
      weight: 70,
      gestational: 31,
      symptom: 'headache, blurred vision',
    }),
    {
      bp: '140/90',
      weight_kg: 70,
      gestational_week: 31,
      symptoms: ['headache', 'blurred vision'],
    }
  );

  assert.deepEqual(
    normalizeVitalsForTriage({
      bp: '118/76',
      weight: 62,
      gestational: 22,
      symptom: 'none',
    }),
    {
      bp: '118/76',
      weight_kg: 62,
      gestational_week: 22,
      symptoms: [],
    }
  );
});

test('normalizeVitalsForTriage preserves already-normalized payloads and optional fields', () => {
  const input = {
    bp: '122/80',
    weight_kg: 68,
    gestational_week: 26,
    symptoms: ['fatigue'],
    pre_pregnancy_bmi: 22.1,
    weekly_weight_gain_kg: 0.4,
  };
  assert.deepEqual(normalizeVitalsForTriage(input), input);
  assert.throws(() => normalizeVitalsForTriage(null), /required/);
});

test('renderTriageOutputMarkup renders idle, loading, and error states cleanly', () => {
  const idle = renderTriageOutputMarkup({ status: 'idle' });
  assert.match(idle, /triage-output--idle/);
  assert.match(idle, /Submit validated patient vitals/);

  const loading = renderTriageOutputMarkup({ status: 'loading' });
  assert.match(loading, /triage-output--loading/);
  assert.match(loading, /aria-busy="true"/);

  const error = renderTriageOutputMarkup({ status: 'error', error: new Error('<script>bad</script>') });
  assert.match(error, /triage-output--error/);
  assert.match(error, /role="alert"/);
  assert.doesNotMatch(error, /<script>/);
  assert.match(error, /&lt;script&gt;bad&lt;\/script&gt;/);
});

test('renderTriageOutputMarkup renders live result fields, risk badge class, and escapes XSS', () => {
  const html = renderTriageOutputMarkup({
    status: 'result',
    result: {
      risk_flag: 'HIGH',
      urgency_score: 8,
      explanation: 'BP >= 140/90 at 32w <alert>',
      recommended_action: 'Immediate obstetric review',
      triggered_guidelines: ['ACOG-BP', 'WHO-DANGER'],
      model: 'gemini-2.5-flash',
      evaluated_at: '2026-12-28T08:43:00Z',
    },
  });

  assert.match(html, /risk-badge--high/);
  assert.match(html, /data-risk-flag="HIGH"/);
  assert.match(html, /8\/10/);
  assert.match(html, /BP &gt;= 140\/90 at 32w &lt;alert&gt;/);
  assert.doesNotMatch(html, /<alert>/);
  assert.match(html, /Immediate obstetric review/);
  assert.match(html, /ACOG-BP/);
  assert.match(html, /WHO-DANGER/);
  assert.match(html, /gemini-2\.5-flash/);
});

test('renderTriageOutputMarkup handles unknown flag and empty guidelines list', () => {
  const html = renderTriageOutputMarkup({
    status: 'result',
    result: {
      risk_flag: 'UNEXPECTED',
      urgency_score: 4,
      explanation: 'Sample explanation',
      recommended_action: 'Follow up',
      triggered_guidelines: [],
    },
  });

  assert.match(html, /risk-badge--unknown/);
  assert.match(html, /UNKNOWN/);
  assert.match(html, /None reported/);
});

test('createTriageController emits loading then result using injected triageFn', async () => {
  const states = [];
  let receivedPayload = null;
  const controller = createTriageController({
    onStateChange: (s) => states.push(s),
    triageFn: async (payload) => {
      receivedPayload = payload;
      return {
        risk_flag: 'MODERATE',
        urgency_score: 5,
        explanation: 'Elevated BP noted',
        recommended_action: 'Recheck in 4 hours',
        triggered_guidelines: ['ACOG-BP'],
      };
    },
  });

  const finalState = await controller.submit({
    bp: '134/84',
    weight: 71,
    gestational: 28,
    symptom: 'mild headache',
  });

  assert.deepEqual(receivedPayload, {
    bp: '134/84',
    weight_kg: 71,
    gestational_week: 28,
    symptoms: ['mild headache'],
  });
  assert.equal(states.length, 2);
  assert.equal(states[0].status, 'loading');
  assert.equal(states[1].status, 'result');
  assert.equal(finalState.result.risk_flag, 'MODERATE');

  controller.reset();
  assert.equal(states[2].status, 'idle');
});

test('createTriageController propagates missing GEMINI_API_KEY error via live triagePatient', async () => {
  const prev = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const states = [];
    const controller = createTriageController({ onStateChange: (s) => states.push(s) });
    const finalState = await controller.submit({
      bp: '120/80',
      weight: 64,
      gestational: 24,
      symptom: 'none',
    });

    assert.equal(states[0].status, 'loading');
    assert.equal(finalState.status, 'error');
    assert.match(finalState.error, /GEMINI_API_KEY/);
  } finally {
    if (prev !== undefined) process.env.GEMINI_API_KEY = prev;
  }
});

test('mountTriageOutput requires container and updates innerHTML on submit', async () => {
  assert.throws(() => mountTriageOutput(null), /requires a container/);

  const container = { innerHTML: '' };
  const mounted = mountTriageOutput(container, {
    triageFn: async () => ({
      risk_flag: 'LOW',
      urgency_score: 2,
      explanation: 'Vitals within normal range',
      recommended_action: 'Continue routine prenatal care',
      triggered_guidelines: [],
    }),
  });

  assert.match(container.innerHTML, /triage-output--idle/);
  await mounted.submit({ bp: '116/74', weight: 60, gestational: 20, symptom: 'none' });
  assert.match(container.innerHTML, /risk-badge--low/);
  assert.match(container.innerHTML, /Vitals within normal range/);
});
