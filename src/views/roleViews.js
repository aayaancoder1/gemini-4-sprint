// Server-rendered multi-role views for MatriRaksha Copilot (T9).
// Zero frontend frameworks (Ponytail rung 3); reuses VitalsForm, TriageOutput, and ReferralQueue.

import { escapeHtml, rankReferrals } from '../components/ReferralQueue.js';
import { renderVitalsFormMarkup } from '../components/VitalsForm.js';
import { renderTriageOutputMarkup } from '../components/TriageOutput.js';

const ROLE_LABELS = Object.freeze({
  asha: 'ASHA Worker',
  doctor: 'Doctor',
  district_head: 'District Head',
});

const SHARED_STYLES = `
  :root { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #16202a; background: #f4f7fa; }
  body { margin: 0; padding: 24px; max-width: 1160px; margin-inline: auto; }
  .topbar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 20px; padding-bottom: 12px; border-bottom: 1px solid #dbe2ea; }
  .topbar h1 { margin: 0; font-size: 1.5rem; }
  .topbar p { margin: 4px 0 0; color: #475569; font-size: 0.92rem; }
  .user-nav { display: flex; align-items: center; gap: 10px; font-size: 0.9rem; }
  .role-chip { display: inline-block; padding: 3px 10px; border-radius: 999px; background: #e0f2fe; color: #075985; font-weight: 600; font-size: 0.8rem; }
  .btn { padding: 7px 14px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; color: #0f172a; font-weight: 600; cursor: pointer; font-size: 0.85rem; }
  .btn-primary { background: #0f766e; color: #fff; border-color: #0f766e; }
  .grid { display: grid; gap: 20px; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); align-items: start; margin-bottom: 20px; }
  .card { background: #fff; border: 1px solid #dbe2ea; border-radius: 12px; padding: 20px; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04); margin-bottom: 20px; }
  .stats-grid { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); margin-bottom: 20px; }
  .stat-card { background: #fff; border: 1px solid #dbe2ea; border-radius: 12px; padding: 16px; }
  .stat-value { font-size: 2rem; font-weight: 700; margin: 4px 0 0; color: #0f766e; }
  .vitals-form .field, .field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px; }
  .vitals-form label, label { font-weight: 600; font-size: 0.9rem; }
  .vitals-form input, .vitals-form textarea, input[type="text"] { padding: 9px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font: inherit; }
  .vitals-form button { padding: 10px 16px; border: 0; border-radius: 8px; background: #0f766e; color: #fff; font-weight: 600; cursor: pointer; }
  .field-error { color: #b91c1c; font-size: 0.85rem; min-height: 1em; }
  .patient-table { width: 100%; border-collapse: collapse; font-size: 0.92rem; }
  .patient-table th, .patient-table td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  .patient-table th { color: #475569; font-weight: 600; font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.03em; }
  .risk-badge { display: inline-block; padding: 3px 9px; border-radius: 999px; font-weight: 700; font-size: 0.78rem; background: #e2e8f0; color: #0f172a; }
  .risk-low { background: #dcfce7; color: #166534; }
  .risk-moderate, .risk-medium { background: #fef3c7; color: #92400e; }
  .risk-high { background: #fee2e2; color: #991b1b; }
  .risk-critical { background: #7f1d1d; color: #fef2f2; }
  .visit-badge { display: inline-block; padding: 3px 9px; border-radius: 999px; font-size: 0.78rem; font-weight: 600; }
  .visit-visited { background: #dcfce7; color: #166534; }
  .visit-pending { background: #fef3c7; color: #92400e; }
  .meta-note { color: #64748b; font-size: 0.8rem; }
  .empty-state { color: #64748b; font-style: italic; }
  a { color: #0f766e; }
`;

function renderPageShell({ title, subtitle, session, bodyHtml, scriptHtml = '' }) {
  const userName = session?.name ? escapeHtml(session.name) : 'Guest';
  const roleLabel = escapeHtml(ROLE_LABELS[session?.role] ?? session?.role ?? 'unknown');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} — MatriRaksha Copilot</title>
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <header class="topbar">
    <div>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(subtitle)}</p>
    </div>
    <nav class="user-nav" aria-label="Session navigation">
      <span><strong>${userName}</strong></span>
      <span class="role-chip">${roleLabel}</span>
      <form method="POST" action="/logout" style="margin:0;">
        <button type="submit" class="btn">Log out</button>
      </form>
    </nav>
  </header>
  ${bodyHtml}
  ${scriptHtml ? `<script>${scriptHtml}</script>` : ''}
</body>
</html>`;
}

function getPatientTriage(patient) {
  return patient?.triage_result ?? patient?.triage ?? {};
}

function formatVitalsCell(vitals = {}) {
  const bp = vitals.bp ?? '—';
  const weight = vitals.weight_kg ?? vitals.weight ?? '—';
  const week = vitals.gestational_week ?? vitals.gestational ?? '—';
  const symptoms = Array.isArray(vitals.symptoms)
    ? vitals.symptoms.join(', ')
    : (vitals.symptom ?? '');
  return `BP ${escapeHtml(bp)} &middot; ${escapeHtml(weight)} kg &middot; Wk ${escapeHtml(week)}<br/><span class="meta-note">${escapeHtml(symptoms || 'none reported')}</span>`;
}

function renderRiskBadge(triage) {
  const flagRaw = String(triage?.risk_flag ?? 'UNSCORED').trim().toUpperCase();
  const flagClass = flagRaw.toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return `<span class="risk-badge risk-${escapeHtml(flagClass)}" data-risk-flag="${escapeHtml(flagRaw)}">${escapeHtml(flagRaw)}</span>`;
}

function formatTimestamp(value) {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function renderVisitBadge(patient) {
  const status = patient?.visit_status === 'visited' ? 'visited' : 'pending';
  const visitedAt = patient?.visited_at ? `<br/><span class="meta-note">${escapeHtml(formatTimestamp(patient.visited_at))}</span>` : '';
  return `<span class="visit-badge visit-${status}" data-visit-status="${status}">${status}</span>${visitedAt}`;
}

export function renderForbiddenView({ session, requiredRoles = [] } = {}) {
  const required = requiredRoles.map((r) => ROLE_LABELS[r] ?? r).join(', ');
  const homePath = session?.role === 'asha'
    ? '/asha'
    : session?.role === 'doctor'
      ? '/doctor'
      : session?.role === 'district_head'
        ? '/district'
        : '/login';

  return renderPageShell({
    title: '403 — Access Denied',
    subtitle: 'Your current role does not have permission to view this page.',
    session,
    bodyHtml: `
<section class="card" role="alert">
  <h2>Forbidden</h2>
  <p>This view requires role: <strong>${escapeHtml(required || 'authorized user')}</strong>.</p>
  <p><a href="${escapeHtml(homePath)}">Return to your workspace</a> or <a href="/login">switch user</a>.</p>
</section>`,
  });
}

export function renderAshaView({ session, patients = [] } = {}) {
  const ownPatients = patients.filter(
    (p) => !session?.userId || p.created_by_asha_id === session.userId
  );
  const ranked = rankReferrals(ownPatients);

  const rowsHtml = ranked.length === 0
    ? '<tr><td colspan="5" class="empty-state">No patients assigned yet. Use the form above to triage and record a patient.</td></tr>'
    : ranked.map((patient) => {
      const triage = getPatientTriage(patient);
      const isVisited = patient.visit_status === 'visited';
      const nextStatus = isVisited ? 'pending' : 'visited';
      const buttonLabel = isVisited ? 'Mark Not Visited' : 'Mark Visited';
      const idEsc = escapeHtml(patient.id);
      return `
<tr data-patient-row="${idEsc}">
  <td><strong>${escapeHtml(patient.patient_name)}</strong><br/><span class="meta-note">${idEsc}</span></td>
  <td>${formatVitalsCell(patient.vitals)}</td>
  <td>${renderRiskBadge(triage)}<br/><span class="meta-note">Score: ${escapeHtml(triage.urgency_score ?? '—')}/10</span></td>
  <td data-visit-cell="${idEsc}">${renderVisitBadge(patient)}</td>
  <td>
    <button type="button" class="btn ${isVisited ? '' : 'btn-primary'}" data-visit-toggle data-patient-id="${idEsc}" data-next-status="${nextStatus}">${buttonLabel}</button>
  </td>
</tr>`;
    }).join('');

  const formHtml = renderVitalsFormMarkup();
  const outputHtml = renderTriageOutputMarkup({ status: 'idle' });

  const bodyHtml = `
<main class="grid">
  <section class="card" aria-label="New patient vitals triage">
    <h2 style="margin-top:0;">Triage &amp; Register Patient</h2>
    <div class="field">
      <label for="patient-name-input">Patient name</label>
      <input id="patient-name-input" type="text" placeholder="e.g. Sunita Devi" />
    </div>
    ${formHtml}
  </section>
  <section id="triage-output-root" class="card" aria-label="Live triage result">
    ${outputHtml}
  </section>
</main>
<section class="card" aria-label="Assigned patients and visit tracking">
  <h2 style="margin-top:0;">My Assigned Patients (${ranked.length})</h2>
  <p id="visit-feedback" class="meta-note" role="status"></p>
  <table class="patient-table">
    <thead>
      <tr>
        <th>Patient</th>
        <th>Vitals &amp; Symptoms</th>
        <th>Risk</th>
        <th>Visit Status</th>
        <th>Action</th>
      </tr>
    </thead>
    <tbody id="asha-patients-body">
      ${rowsHtml}
    </tbody>
  </table>
</section>`;

  const scriptHtml = `
(() => {
  const tbody = document.getElementById('asha-patients-body');
  const feedback = document.getElementById('visit-feedback');
  const form = document.getElementById('vitals-form');
  const outputRoot = document.getElementById('triage-output-root');
  const nameInput = document.getElementById('patient-name-input');

  const esc = (v) => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

  if (tbody) {
    tbody.addEventListener('click', async (event) => {
      const btn = event.target.closest('button[data-visit-toggle]');
      if (!btn) return;
      const patientId = btn.getAttribute('data-patient-id');
      const nextStatus = btn.getAttribute('data-next-status');
      btn.disabled = true;
      feedback.textContent = 'Updating visit status...';
      try {
        const res = await fetch('/api/visits/' + encodeURIComponent(patientId), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: nextStatus }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          feedback.textContent = 'Error: ' + (body.error || 'Could not update visit status.');
          btn.disabled = false;
          return;
        }
        const t = body.triage || {};
        const flag = String(t.risk_flag || 'UNKNOWN').toUpperCase();
        const badgeCls = 'risk-' + flag.toLowerCase().replace(/[^a-z0-9_-]/g, '');
        const tags = Array.isArray(t.triggered_guidelines) && t.triggered_guidelines.length
          ? t.triggered_guidelines.map((g) => '<li style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:2px 8px;font-size:0.82rem;">' + esc(g) + '</li>').join('')
          : '<li style="font-size:0.82rem;color:#64748b;">None reported</li>';
        outputRoot.innerHTML =
          '<section class="triage-output triage-output--result" aria-live="polite" data-risk-flag="' + esc(flag) + '">' +
            '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">' +
              '<span class="risk-badge ' + badgeCls + '">' + esc(flag) + '</span>' +
              '<span>Urgency: <strong>' + esc(t.urgency_score) + '/10</strong></span>' +
              '<span class="meta-note">Saved to Postgres</span>' +
            '</div>' +
            '<h3 style="margin:8px 0 4px;">Clinical Explanation</h3><p style="margin:0 0 10px;">' + esc(t.explanation) + '</p>' +
            '<h3 style="margin:8px 0 4px;">Recommended Action</h3><p style="margin:0 0 10px;">' + esc(t.recommended_action) + '</p>' +
            '<h3 style="margin:8px 0 4px;">Triggered Guidelines</h3><ul style="list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:6px;">' + tags + '</ul>' +
          '</section>';
        form.reset();
        if (nameInput) nameInput.value = '';
        const pageRes = await fetch('/asha');
        if (pageRes.ok) {
          const html = await pageRes.text();
          const doc = new DOMParser().parseFromString(html, 'text/html');
          const nextBody = doc.getElementById('asha-patients-body');
          const nextHeading = doc.querySelector('section[aria-label="Assigned patients and visit tracking"] h2');
          const curHeading = document.querySelector('section[aria-label="Assigned patients and visit tracking"] h2');
          if (nextBody && tbody) tbody.innerHTML = nextBody.innerHTML;
          if (nextHeading && curHeading) curHeading.textContent = nextHeading.textContent;
        }
      } catch (err) {
        feedback.textContent = 'Error: ' + err.message;
        btn.disabled = false;
      }
    });
  }

  if (form) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      outputRoot.innerHTML = '<section class="triage-output" aria-busy="true"><p role="status">Evaluating vitals against WHO/ACOG/IOM thresholds via Gemini...</p></section>';
      try {
        const res = await fetch('/api/triage', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patient_name: nameInput ? nameInput.value.trim() : '',
            bp: data.get('bp'),
            weight: data.get('weight'),
            gestational: data.get('gestational'),
            symptom: data.get('symptom'),
          }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          outputRoot.innerHTML = '<section class="triage-output triage-output--error" role="alert"><h2>Triage Unavailable</h2><p>' + esc(body.error || 'Triage request failed.') + '</p></section>';
          return;
        }
        const t = body.triage || {};
        const flag = String(t.risk_flag || 'UNKNOWN').toUpperCase();
        const badgeCls = 'risk-' + flag.toLowerCase().replace(/[^a-z0-9_-]/g, '');
        const tags = Array.isArray(t.triggered_guidelines) && t.triggered_guidelines.length
          ? t.triggered_guidelines.map((g) => '<li style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:2px 8px;font-size:0.82rem;">' + esc(g) + '</li>').join('')
          : '<li style="font-size:0.82rem;color:#64748b;">None reported</li>';
        outputRoot.innerHTML =
          '<section class="triage-output triage-output--result" aria-live="polite" data-risk-flag="' + esc(flag) + '">' +
            '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">' +
              '<span class="risk-badge ' + badgeCls + '">' + esc(flag) + '</span>' +
              '<span>Urgency: <strong>' + esc(t.urgency_score) + '/10</strong></span>' +
              '<span class="meta-note">Saved to Postgres</span>' +
            '</div>' +
            '<h3 style="margin:8px 0 4px;">Clinical Explanation</h3><p style="margin:0 0 10px;">' + esc(t.explanation) + '</p>' +
            '<h3 style="margin:8px 0 4px;">Recommended Action</h3><p style="margin:0 0 10px;">' + esc(t.recommended_action) + '</p>' +
            '<h3 style="margin:8px 0 4px;">Triggered Guidelines</h3><ul style="list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:6px;">' + tags + '</ul>' +
          '</section>';
        form.reset();
        if (nameInput) nameInput.value = '';
        const pageRes = await fetch('/asha');
        if (pageRes.ok) {
          const html = await pageRes.text();
          const doc = new DOMParser().parseFromString(html, 'text/html');
          const nextBody = doc.getElementById('asha-patients-body');
          const nextHeading = doc.querySelector('section[aria-label="Assigned patients and visit tracking"] h2');
          const curHeading = document.querySelector('section[aria-label="Assigned patients and visit tracking"] h2');
          if (nextBody && tbody) tbody.innerHTML = nextBody.innerHTML;
          if (nextHeading && curHeading) curHeading.textContent = nextHeading.textContent;
        }
      } catch (err) {
        outputRoot.innerHTML = '<section class="triage-output triage-output--error" role="alert"><h2>Triage Unavailable</h2><p>' + esc(err.message) + '</p></section>';
      }
    });
  }
})();`;

  return renderPageShell({
    title: 'ASHA Worker Workspace',
    subtitle: 'Track your assigned patients, toggle visit status, and run live Gemini triage.',
    session,
    bodyHtml,
    scriptHtml,
  });
}

export function renderDoctorView({ session, patients = [] } = {}) {
  const prioritized = rankReferrals(patients, {
    riskFlags: ['CRITICAL', 'HIGH', 'MODERATE', 'MEDIUM'],
    sortBy: 'urgency',
  });

  const rowsHtml = prioritized.length === 0
    ? '<tr><td colspan="6" class="empty-state">No elevated-risk (CRITICAL / HIGH / MODERATE) patients currently in queue.</td></tr>'
    : prioritized.map((patient, idx) => {
      const triage = getPatientTriage(patient);
      return `
<tr data-doctor-row="${escapeHtml(patient.id)}" data-risk-flag="${escapeHtml(String(triage.risk_flag ?? '').toUpperCase())}">
  <td><strong>#${idx + 1}</strong></td>
  <td><strong>${escapeHtml(patient.patient_name)}</strong><br/><span class="meta-note">ASHA: ${escapeHtml(patient.asha_name ?? patient.created_by_asha_id ?? '—')}</span></td>
  <td>${formatVitalsCell(patient.vitals)}</td>
  <td>${renderRiskBadge(triage)}<br/><span class="meta-note">Urgency: <strong>${escapeHtml(triage.urgency_score ?? '—')}/10</strong></span></td>
  <td>${escapeHtml(triage.explanation ?? '—')}<br/><span class="meta-note"><strong>Action:</strong> ${escapeHtml(triage.recommended_action ?? '—')}</span></td>
  <td>${renderVisitBadge(patient)}</td>
</tr>`;
    }).join('');

  const bodyHtml = `
<section class="card" aria-label="Doctor prioritized review queue">
  <h2 style="margin-top:0;">Prioritized Patients — CRITICAL / HIGH / MODERATE (${prioritized.length})</h2>
  <p class="meta-note">Sorted by urgency score descending (LOW-risk patients excluded from doctor escalation queue).</p>
  <table class="patient-table">
    <thead>
      <tr>
        <th>Rank</th>
        <th>Patient &amp; ASHA</th>
        <th>Vitals &amp; Symptoms</th>
        <th>Risk &amp; Urgency</th>
        <th>Clinical Rationale &amp; Action</th>
        <th>Visit Status</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
</section>`;

  return renderPageShell({
    title: 'Doctor Escalation Queue',
    subtitle: 'All elevated-risk maternal referrals ranked by urgency score across ASHA workers.',
    session,
    bodyHtml,
  });
}

export function renderDistrictView({ session, aggregates = {}, patients = [] } = {}) {
  const totalPatients = aggregates.total_patients ?? patients.length;
  const byRisk = aggregates.by_risk_level ?? {};
  const byStatus = aggregates.by_visit_status ?? { pending: 0, visited: 0 };
  const byAsha = Array.isArray(aggregates.by_asha_worker) ? aggregates.by_asha_worker : [];
  const ranked = rankReferrals(patients);

  const RISK_ORDER = ['CRITICAL', 'HIGH', 'MODERATE', 'MEDIUM', 'LOW'];
  const riskEntries = Object.entries(byRisk).sort(([a], [b]) => {
    const ia = RISK_ORDER.indexOf(String(a).toUpperCase());
    const ib = RISK_ORDER.indexOf(String(b).toUpperCase());
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  const riskItems = riskEntries.length === 0
    ? '<li class="meta-note">No records</li>'
    : riskEntries
      .map(([flag, count]) => `<li>${renderRiskBadge({ risk_flag: flag })} <strong>${escapeHtml(count)}</strong></li>`)
      .join('');

  const ashaRows = byAsha.length === 0
    ? '<tr><td colspan="4" class="empty-state">No ASHA workers found.</td></tr>'
    : byAsha.map((row) => `
<tr>
  <td><strong>${escapeHtml(row.asha_name ?? row.asha_id)}</strong></td>
  <td>${escapeHtml(row.patient_count ?? 0)}</td>
  <td>${escapeHtml(row.visited_count ?? 0)}</td>
  <td>${escapeHtml(row.pending_count ?? 0)}</td>
</tr>`).join('');

  const patientRows = ranked.length === 0
    ? '<tr><td colspan="5" class="empty-state">No patients registered in district yet.</td></tr>'
    : ranked.map((patient) => {
      const triage = getPatientTriage(patient);
      return `
<tr>
  <td><strong>${escapeHtml(patient.patient_name)}</strong></td>
  <td>${escapeHtml(patient.asha_name ?? patient.created_by_asha_id ?? '—')}</td>
  <td>${formatVitalsCell(patient.vitals)}</td>
  <td>${renderRiskBadge(triage)} <span class="meta-note">(${escapeHtml(triage.urgency_score ?? '—')}/10)</span></td>
  <td>${renderVisitBadge(patient)}</td>
</tr>`;
    }).join('');

  const bodyHtml = `
<section class="stats-grid" aria-label="District aggregates">
  <div class="stat-card">
    <div class="meta-note">Total Patients</div>
    <div class="stat-value" data-stat="total-patients">${escapeHtml(totalPatients)}</div>
  </div>
  <div class="stat-card">
    <div class="meta-note">By Visit Status</div>
    <p style="margin:8px 0 0;">Visited: <strong data-stat="visited-count">${escapeHtml(byStatus.visited ?? 0)}</strong><br/>Pending: <strong data-stat="pending-count">${escapeHtml(byStatus.pending ?? 0)}</strong></p>
  </div>
  <div class="stat-card">
    <div class="meta-note">By Risk Level</div>
    <ul style="list-style:none;padding:0;margin:8px 0 0;display:flex;flex-direction:column;gap:4px;">
      ${riskItems}
    </ul>
  </div>
</section>

<section class="card" aria-label="Counts by ASHA worker">
  <h2 style="margin-top:0;">Counts by ASHA Worker</h2>
  <table class="patient-table">
    <thead>
      <tr>
        <th>ASHA Worker</th>
        <th>Total Patients</th>
        <th>Visited</th>
        <th>Pending</th>
      </tr>
    </thead>
    <tbody>
      ${ashaRows}
    </tbody>
  </table>
</section>

<section class="card" aria-label="Full district patient list">
  <h2 style="margin-top:0;">All District Patients (${ranked.length})</h2>
  <table class="patient-table">
    <thead>
      <tr>
        <th>Patient</th>
        <th>ASHA Worker</th>
        <th>Vitals &amp; Symptoms</th>
        <th>Risk</th>
        <th>Visit Status</th>
      </tr>
    </thead>
    <tbody>
      ${patientRows}
    </tbody>
  </table>
</section>`;

  return renderPageShell({
    title: 'District Head Overview',
    subtitle: 'District-wide maternal triage aggregates, ASHA workload, and visit completion.',
    session,
    bodyHtml,
  });
}
