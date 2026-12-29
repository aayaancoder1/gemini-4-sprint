// Zero-dependency referral priority queue view (Ponytail rung 3: plain HTML/JS ESM).
// Combines validated vitals (T2) with live Gemini triage output (T1); no hardcoded triage strings.
// shortcut: server-side persistence, live polling, and facility routing filters deferred until post-MVP.

import { VALID_RISK_FLAGS } from '../lib/risk_thresholds.js';

export const VALID_REFERRAL_STATUSES = Object.freeze(['pending', 'dispatched', 'arrived']);

const HTML_ESCAPES = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

function getTriageObject(entry) {
  return entry?.triage ?? entry?.triage_result ?? null;
}

function normalizeRiskFlag(flag) {
  const value = typeof flag === 'string' ? flag.trim().toUpperCase() : '';
  return value === 'MEDIUM' ? 'MODERATE' : value;
}

function getSeverityRank(triage) {
  const flag = normalizeRiskFlag(triage?.risk_flag);
  return VALID_RISK_FLAGS.indexOf(flag);
}

function getUrgencyScore(triage) {
  const score = Number(triage?.urgency_score);
  return Number.isFinite(score) ? score : -1;
}

function getTimestampMs(entry) {
  const raw = entry?.submitted_at ?? entry?.created_at ?? entry?.timestamp;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : Number.MAX_SAFE_INTEGER;
}

/**
 * Pure ranking and filtering function for referral queue entries and DB patient rows.
 * Supports options:
 * - riskFlags: optional array of risk flags to include (e.g. ['HIGH', 'MEDIUM']; aliases MEDIUM <-> MODERATE)
 * - sortBy: 'severity' (default: risk severity desc, urgency_score desc) or 'urgency' (urgency_score desc, severity desc)
 * Tie-breakers: submitted_at/created_at ascending (oldest waiting first), then id ascending.
 */
export function rankReferrals(entries, options = {}) {
  if (!Array.isArray(entries)) return [];

  const { riskFlags, sortBy = 'severity' } = options ?? {};
  const allowedFlags = Array.isArray(riskFlags) && riskFlags.length > 0
    ? new Set(riskFlags.map(normalizeRiskFlag).filter(Boolean))
    : null;

  const validEntries = entries.filter((entry) => {
    if (!entry || typeof entry !== 'object' || !entry.vitals || typeof entry.vitals !== 'object') {
      return false;
    }
    if (!allowedFlags) return true;
    const flag = normalizeRiskFlag(getTriageObject(entry)?.risk_flag);
    return allowedFlags.has(flag);
  });

  return validEntries.slice().sort((a, b) => {
    const triageA = getTriageObject(a);
    const triageB = getTriageObject(b);

    if (sortBy === 'urgency') {
      const scoreDiff = getUrgencyScore(triageB) - getUrgencyScore(triageA);
      if (scoreDiff !== 0) return scoreDiff;

      const severityDiff = getSeverityRank(triageB) - getSeverityRank(triageA);
      if (severityDiff !== 0) return severityDiff;
    } else {
      const severityDiff = getSeverityRank(triageB) - getSeverityRank(triageA);
      if (severityDiff !== 0) return severityDiff;

      const scoreDiff = getUrgencyScore(triageB) - getUrgencyScore(triageA);
      if (scoreDiff !== 0) return scoreDiff;
    }

    const timeDiff = getTimestampMs(a) - getTimestampMs(b);
    if (timeDiff !== 0) return timeDiff;

    return String(a.id ?? '').localeCompare(String(b.id ?? ''));
  });
}

function formatVitalsSummary(vitals = {}) {
  const bp = vitals.bp ?? '—';
  const weightVal = vitals.weight_kg ?? vitals.weight;
  const weight = weightVal !== undefined && weightVal !== null && weightVal !== '' ? `${weightVal} kg` : '—';
  const weekVal = vitals.gestational_week ?? vitals.gestational;
  const gestational = weekVal !== undefined && weekVal !== null && weekVal !== '' ? `Wk ${weekVal}` : '—';
  const symptomRaw = Array.isArray(vitals.symptoms)
    ? vitals.symptoms.join(', ')
    : (vitals.symptoms ?? vitals.symptom ?? '');
  const symptom = String(symptomRaw).trim() || 'none reported';

  return { bp, weight, gestational, symptom };
}

function normalizeStatus(status) {
  const value = typeof status === 'string' ? status.trim().toLowerCase() : '';
  return VALID_REFERRAL_STATUSES.includes(value) ? value : 'pending';
}

export function renderReferralQueueMarkup(entries) {
  const ranked = rankReferrals(entries);

  if (ranked.length === 0) {
    return `
<section id="referral-queue" class="referral-queue" aria-label="Referral priority queue">
  <h2>Referral Priority Queue</h2>
  <p class="queue-empty" role="status">No referrals in the queue yet. Submit patient vitals to triage and rank referrals.</p>
</section>`.trim();
  }

  const itemsHtml = ranked
    .map((entry, index) => {
      const id = escapeHtml(entry.id ?? `ref-${index + 1}`);
      const patientLabel = escapeHtml(entry.patient_name ?? entry.id ?? `Patient #${index + 1}`);
      const flagRaw = typeof entry.triage?.risk_flag === 'string' ? entry.triage.risk_flag.trim().toUpperCase() : 'UNSCORED';
      const flagSafe = escapeHtml(flagRaw);
      const flagClass = escapeHtml(flagRaw.toLowerCase().replace(/[^a-z0-9_-]/g, ''));
      const score = Number.isFinite(Number(entry.triage?.urgency_score))
        ? escapeHtml(Number(entry.triage.urgency_score))
        : '—';
      const explanation = escapeHtml(entry.triage?.explanation ?? 'Awaiting triage explanation.');
      const action = escapeHtml(entry.triage?.recommended_action ?? 'Awaiting recommended action.');
      const status = normalizeStatus(entry.status);
      const summary = formatVitalsSummary(entry.vitals);
      const submittedAt = entry.submitted_at ? escapeHtml(entry.submitted_at) : '';

      const statusButtons = VALID_REFERRAL_STATUSES.map((s) => {
        const isCurrent = s === status;
        return `<button type="button" class="status-btn${isCurrent ? ' is-active' : ''}" data-action="set-status" data-id="${id}" data-status="${s}" aria-pressed="${isCurrent}">${s}</button>`;
      }).join('');

      return `
  <li class="referral-item priority-${flagClass}" data-referral-id="${id}" data-rank="${index + 1}">
    <div class="referral-header">
      <span class="referral-rank" aria-label="Priority rank ${index + 1}">#${index + 1}</span>
      <strong class="referral-patient">${patientLabel}</strong>
      <span class="risk-badge risk-${flagClass}" data-risk-flag="${flagSafe}">${flagSafe}</span>
      <span class="urgency-score" aria-label="Urgency score ${score}">Score: ${score}</span>
      ${submittedAt ? `<time class="referral-time">${submittedAt}</time>` : ''}
    </div>
    <dl class="vitals-summary">
      <div><dt>BP</dt><dd>${escapeHtml(summary.bp)}</dd></div>
      <div><dt>Weight</dt><dd>${escapeHtml(summary.weight)}</dd></div>
      <div><dt>Gestational</dt><dd>${escapeHtml(summary.gestational)}</dd></div>
      <div><dt>Symptoms</dt><dd>${escapeHtml(summary.symptom)}</dd></div>
    </dl>
    <div class="triage-details">
      <p class="triage-explanation">${explanation}</p>
      <p class="triage-action"><strong>Next step:</strong> ${action}</p>
    </div>
    <div class="referral-controls" role="group" aria-label="Referral status for ${patientLabel}">
      <span class="status-label">Status: <em>${status}</em></span>
      ${statusButtons}
    </div>
  </li>`.trim();
    })
    .join('\n');

  return `
<section id="referral-queue" class="referral-queue" aria-label="Referral priority queue">
  <h2>Referral Priority Queue (${ranked.length})</h2>
  <ol class="queue-list">
${itemsHtml}
  </ol>
</section>`.trim();
}

export function mountReferralQueue(container, { entries = [], onStatusChange } = {}) {
  if (!container) {
    throw new Error('mountReferralQueue requires a container element.');
  }

  let currentEntries = Array.isArray(entries) ? entries.slice() : [];

  const render = () => {
    container.innerHTML = renderReferralQueueMarkup(currentEntries);
  };

  container.addEventListener('click', (event) => {
    const button = event.target?.closest?.('button[data-action="set-status"]');
    if (!button) return;

    const id = button.getAttribute('data-id');
    const nextStatus = normalizeStatus(button.getAttribute('data-status'));
    currentEntries = currentEntries.map((entry) =>
      String(entry?.id) === String(id) ? { ...entry, status: nextStatus } : entry
    );
    render();

    if (typeof onStatusChange === 'function') {
      onStatusChange({ id, status: nextStatus, entries: rankReferrals(currentEntries) });
    }
  });

  render();

  return {
    update(nextEntries) {
      currentEntries = Array.isArray(nextEntries) ? nextEntries.slice() : [];
      render();
    },
    getRanked() {
      return rankReferrals(currentEntries);
    },
  };
}
