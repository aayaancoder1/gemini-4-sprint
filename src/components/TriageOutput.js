// Zero-dependency triage output component (Ponytail rung 3: plain HTML/JS ESM matching VitalsForm.js).
// shortcut: CSS stylesheet, print/export view, and i18n deferred until after MVP deploy.

import { triagePatient } from '../lib/gemini_client.js';
import { VALID_RISK_FLAGS } from '../lib/risk_thresholds.js';

const RISK_BADGE_CLASS = Object.freeze({
  LOW: 'risk-badge--low',
  MODERATE: 'risk-badge--moderate',
  HIGH: 'risk-badge--high',
  CRITICAL: 'risk-badge--critical',
});

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Adapts VitalsForm output ({ bp, weight, gestational, symptom }) to the shape
 * expected by triagePatient ({ bp, weight_kg, gestational_week, symptoms }).
 * Also accepts payloads that are already in the triagePatient shape.
 */
export function normalizeVitalsForTriage(vitals) {
  if (!vitals || typeof vitals !== 'object') {
    throw new Error('Validated vitals object is required for triage.');
  }

  let symptoms = vitals.symptoms;
  if (symptoms === undefined) {
    const rawSymptom = String(vitals.symptom ?? '').trim();
    if (!rawSymptom || rawSymptom.toLowerCase() === 'none') {
      symptoms = [];
    } else {
      symptoms = rawSymptom
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }

  const normalized = {
    bp: typeof vitals.bp === 'string'
      ? vitals.bp.trim()
      : vitals.systolic !== undefined && vitals.diastolic !== undefined
        ? `${vitals.systolic}/${vitals.diastolic}`
        : '',
    weight_kg: vitals.weight_kg ?? vitals.weight,
    gestational_week: vitals.gestational_week ?? vitals.gestational,
    symptoms,
  };

  if (vitals.pre_pregnancy_bmi !== undefined) {
    normalized.pre_pregnancy_bmi = vitals.pre_pregnancy_bmi;
  }
  if (vitals.weekly_weight_gain_kg !== undefined) {
    normalized.weekly_weight_gain_kg = vitals.weekly_weight_gain_kg;
  }

  return normalized;
}

/**
 * Renders HTML for the triage output panel in one of four states:
 * idle | loading | error | result.
 * All clinical content comes strictly from the live Gemini result passed in state.result.
 */
export function renderTriageOutputMarkup(state = { status: 'idle' }) {
  const status = state?.status ?? 'idle';

  if (status === 'loading') {
    return `
<section class="triage-output triage-output--loading" aria-live="polite" aria-busy="true">
  <p class="triage-status" role="status">Evaluating vitals against WHO/ACOG/IOM thresholds via Gemini...</p>
</section>`.trim();
  }

  if (status === 'error') {
    const message = escapeHtml(state.error instanceof Error ? state.error.message : state.error || 'Triage request failed.');
    return `
<section class="triage-output triage-output--error" role="alert" aria-live="assertive">
  <h2 class="triage-heading">Triage Unavailable</h2>
  <p class="triage-error-message">${message}</p>
</section>`.trim();
  }

  if (status !== 'result' || !state.result) {
    return `
<section class="triage-output triage-output--idle" aria-live="polite">
  <p class="triage-status">Submit validated patient vitals to run a live Gemini triage assessment.</p>
</section>`.trim();
  }

  const result = state.result;
  const flag = typeof result.risk_flag === 'string' ? result.risk_flag.trim().toUpperCase() : '';
  const validFlag = VALID_RISK_FLAGS.includes(flag) ? flag : 'UNKNOWN';
  const badgeClass = RISK_BADGE_CLASS[validFlag] ?? 'risk-badge--unknown';
  const guidelines = Array.isArray(result.triggered_guidelines)
    ? result.triggered_guidelines.map((g) => String(g ?? '').trim()).filter(Boolean)
    : [];

  const guidelineItems = guidelines.length > 0
    ? guidelines.map((g) => `<li class="guideline-tag">${escapeHtml(g)}</li>`).join('')
    : '<li class="guideline-tag guideline-tag--none">None reported</li>';

  const evaluatedLine = result.evaluated_at
    ? `<span class="triage-timestamp">Evaluated: ${escapeHtml(result.evaluated_at)}</span>`
    : '';
  const modelLine = result.model
    ? `<span class="triage-model">Model: ${escapeHtml(result.model)}</span>`
    : '';

  return `
<section class="triage-output triage-output--result" aria-live="polite" data-risk-flag="${escapeHtml(validFlag)}">
  <header class="triage-header">
    <span class="risk-badge ${badgeClass}">${escapeHtml(validFlag)}</span>
    <span class="urgency-score" aria-label="Urgency score ${escapeHtml(result.urgency_score)} out of 10">Urgency: <strong>${escapeHtml(result.urgency_score)}/10</strong></span>
  </header>

  <div class="triage-section">
    <h3>Clinical Explanation</h3>
    <p class="triage-explanation">${escapeHtml(result.explanation)}</p>
  </div>

  <div class="triage-section">
    <h3>Recommended Action</h3>
    <p class="triage-action">${escapeHtml(result.recommended_action)}</p>
  </div>

  <div class="triage-section">
    <h3>Triggered Guidelines</h3>
    <ul class="guideline-list">${guidelineItems}</ul>
  </div>

  ${evaluatedLine || modelLine ? `<footer class="triage-meta">${modelLine} ${evaluatedLine}</footer>` : ''}
</section>`.trim();
}

/**
 * Controller wiring validated vitals submissions directly to the live triagePatient() call.
 * Emits state updates: loading -> result | error. Never caches or mocks responses.
 */
export function createTriageController({ onStateChange, triageFn = triagePatient, triageOptions = {} } = {}) {
  const emit = (nextState) => {
    if (typeof onStateChange === 'function') {
      onStateChange(nextState);
    }
    return nextState;
  };

  return {
    async submit(vitals) {
      emit({ status: 'loading' });
      try {
        const payload = normalizeVitalsForTriage(vitals);
        const result = await triageFn(payload, triageOptions);
        return emit({ status: 'result', result });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return emit({ status: 'error', error: message });
      }
    },
    reset() {
      return emit({ status: 'idle' });
    },
  };
}

/**
 * Mounts the triage output panel into a DOM container and returns { submit, reset, render }.
 */
export function mountTriageOutput(container, options = {}) {
  if (!container) {
    throw new Error('mountTriageOutput requires a container element.');
  }

  const render = (state) => {
    container.innerHTML = renderTriageOutputMarkup(state);
    if (typeof options.onStateChange === 'function') {
      options.onStateChange(state);
    }
  };

  render({ status: 'idle' });

  const controller = createTriageController({
    ...options,
    onStateChange: render,
  });

  return { ...controller, render };
}
