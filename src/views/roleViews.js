// Server-rendered multi-role views for MatriRaksha Copilot (T9 + Design System App Shell).
// Zero frontend frameworks (Ponytail rung 3); reuses VitalsForm, TriageOutput, and ReferralQueue.

import { escapeHtml, rankReferrals } from '../components/ReferralQueue.js';
import { renderVitalsFormMarkup } from '../components/VitalsForm.js';
import { renderTriageOutputMarkup } from '../components/TriageOutput.js';
import { FONT_LINK_TAGS, ICONS } from '../styles/designSystem.js';

const ROLE_LABELS = Object.freeze({
  asha: 'ASHA Worker',
  doctor: 'Doctor',
  district_head: 'District Head',
});

const ROLE_ICONS = Object.freeze({
  asha: ICONS.user,
  doctor: ICONS.stethoscope,
  district_head: ICONS.building,
});

const ROLE_HOME = Object.freeze({
  asha: '/asha',
  doctor: '/doctor',
  district_head: '/district',
});

function getPatientTriage(patient) {
  return patient?.triage_result ?? patient?.triage ?? {};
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

function formatVitalsCell(vitals = {}) {
  const bp = vitals.bp ?? '—';
  const weight = vitals.weight_kg ?? vitals.weight ?? '—';
  const week = vitals.gestational_week ?? vitals.gestational ?? '—';
  const symptoms = Array.isArray(vitals.symptoms)
    ? vitals.symptoms.join(', ')
    : (vitals.symptom ?? '');
  return `<div class="vitals-line">BP ${escapeHtml(bp)} &middot; ${escapeHtml(weight)} kg &middot; Wk ${escapeHtml(week)}</div><div class="meta-note">${escapeHtml(symptoms || 'none reported')}</div>`;
}

function renderRiskBadge(triage) {
  const flagRaw = String(triage?.risk_flag ?? 'UNSCORED').trim().toUpperCase();
  const flagClass = flagRaw.toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return `<span class="risk-badge risk-${escapeHtml(flagClass)}" data-risk-flag="${escapeHtml(flagRaw)}">${escapeHtml(flagRaw)}</span>`;
}

function renderVisitBadge(patient) {
  const isVisited = patient?.visit_status === 'visited';
  const status = isVisited ? 'visited' : 'pending';
  const icon = isVisited ? ICONS.check : ICONS.clock;
  const visitedAt = patient?.visited_at
    ? `<div class="meta-note tabular" style="margin-top:3px;">${escapeHtml(formatTimestamp(patient.visited_at))}</div>`
    : '';
  return `<span class="visit-badge visit-${status}" data-visit-status="${status}">${icon} ${status}</span>${visitedAt}`;
}

function serializePatientDetail(patient) {
  const triage = getPatientTriage(patient);
  const vitals = patient?.vitals ?? {};
  const symptoms = Array.isArray(vitals.symptoms)
    ? vitals.symptoms.join(', ')
    : (vitals.symptom ?? '');
  return escapeHtml(JSON.stringify({
    id: patient?.id ?? '',
    name: patient?.patient_name ?? 'Unnamed patient',
    asha: patient?.asha_name ?? patient?.created_by_asha_id ?? '—',
    bp: vitals.bp ?? '—',
    weight: vitals.weight_kg ?? vitals.weight ?? '—',
    week: vitals.gestational_week ?? vitals.gestational ?? '—',
    symptoms: symptoms || 'none reported',
    flag: String(triage?.risk_flag ?? 'UNSCORED').trim().toUpperCase(),
    score: triage?.urgency_score ?? '—',
    explanation: triage?.explanation ?? 'No clinical explanation recorded.',
    action: triage?.recommended_action ?? 'No recommended action recorded.',
    guidelines: Array.isArray(triage?.triggered_guidelines) ? triage.triggered_guidelines : [],
    visitStatus: patient?.visit_status === 'visited' ? 'visited' : 'pending',
    visitedAt: formatTimestamp(patient?.visited_at) || 'Not visited yet',
  }));
}

function renderDetailDialogAndScript() {
  return `
<dialog id="patient-detail-dialog" class="detail-dialog" aria-labelledby="detail-dialog-title">
  <div class="dialog-head">
    <h2 id="detail-dialog-title">Patient Clinical Record</h2>
    <button type="button" class="btn btn-sm btn-ghost" data-close-dialog aria-label="Close clinical record">${ICONS.close}</button>
  </div>
  <div id="detail-dialog-body" class="dialog-body"></div>
</dialog>
<div id="app-toast" class="toast" role="status" aria-live="polite"></div>`;
}

const SHARED_WORKSPACE_SCRIPT = `
(() => {
  const esc = (v) => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  const toastEl = document.getElementById('app-toast');
  let toastTimer = null;
  window.__mrShowToast = (msg) => {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2800);
  };

  // Accessible Patient Detail Dialog
  const dialog = document.getElementById('patient-detail-dialog');
  const dialogTitle = document.getElementById('detail-dialog-title');
  const dialogBody = document.getElementById('detail-dialog-body');
  if (dialog && dialogBody) {
    document.addEventListener('click', (event) => {
      const trigger = event.target.closest('button[data-patient-detail]');
      if (trigger) {
        try {
          const d = JSON.parse(trigger.getAttribute('data-patient-detail') || '{}');
          const flagCls = 'risk-' + String(d.flag || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
          const tags = Array.isArray(d.guidelines) && d.guidelines.length
            ? d.guidelines.map((g) => '<li class="guideline-tag">' + esc(g) + '</li>').join('')
            : '<li class="meta-note">None recorded</li>';
          if (dialogTitle) dialogTitle.textContent = d.name || 'Patient Clinical Record';
          dialogBody.innerHTML =
            '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">' +
              '<span class="risk-badge ' + flagCls + '">' + esc(d.flag) + '</span>' +
              '<span class="tabular">Urgency: <strong>' + esc(d.score) + '/10</strong></span>' +
              '<span class="visit-badge visit-' + esc(d.visitStatus) + '">' + esc(d.visitStatus) + '</span>' +
            '</div>' +
            '<dl class="detail-kv">' +
              '<div><dt>Blood Pressure</dt><dd>' + esc(d.bp) + ' mmHg</dd></div>' +
              '<div><dt>Weight &amp; Gestation</dt><dd>' + esc(d.weight) + ' kg &middot; Wk ' + esc(d.week) + '</dd></div>' +
              '<div><dt>Assigned ASHA</dt><dd>' + esc(d.asha) + '</dd></div>' +
              '<div><dt>Last Visit</dt><dd>' + esc(d.visitedAt) + '</dd></div>' +
            '</dl>' +
            '<div><strong>Reported Symptoms</strong><p style="margin:4px 0 0;">' + esc(d.symptoms) + '</p></div>' +
            '<div><strong>Clinical Explanation</strong><p style="margin:4px 0 0;">' + esc(d.explanation) + '</p></div>' +
            '<div><strong>Recommended Action</strong><p style="margin:4px 0 0;">' + esc(d.action) + '</p></div>' +
            '<div><strong>Triggered Guidelines</strong><ul class="guideline-list">' + tags + '</ul></div>';
          if (typeof dialog.showModal === 'function') dialog.showModal();
          else dialog.setAttribute('open', '');
        } catch {}
      }
      if (event.target.closest('button[data-close-dialog]') || event.target === dialog) {
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
      }
    });
  }

  // Client-side table search & filter toolbars
  for (const toolbar of document.querySelectorAll('[data-filter-toolbar]')) {
    const targetId = toolbar.getAttribute('data-target-tbody');
    const countId = toolbar.getAttribute('data-count-id');
    const tbody = document.getElementById(targetId);
    const countEl = countId ? document.getElementById(countId) : null;
    if (!tbody) continue;

    const searchInput = toolbar.querySelector('[data-filter-search]');
    let activeRisk = 'ALL';
    let activeVisit = 'ALL';

    const applyFilters = () => {
      const q = (searchInput?.value || '').trim().toLowerCase();
      const rows = Array.from(tbody.querySelectorAll('tr[data-search-text]'));
      let visible = 0;
      for (const row of rows) {
        const text = row.getAttribute('data-search-text') || '';
        const risk = row.getAttribute('data-row-risk') || '';
        const visit = row.getAttribute('data-row-visit') || '';
        const matchText = !q || text.includes(q);
        const matchRisk = activeRisk === 'ALL' || risk === activeRisk || (activeRisk === 'MODERATE' && risk === 'MEDIUM');
        const matchVisit = activeVisit === 'ALL' || visit === activeVisit;
        const show = matchText && matchRisk && matchVisit;
        row.hidden = !show;
        if (show) visible += 1;
      }
      if (countEl) countEl.textContent = String(visible);
    };

    if (searchInput) searchInput.addEventListener('input', applyFilters);
    toolbar.addEventListener('click', (event) => {
      const pill = event.target.closest('button[data-filter-type]');
      if (!pill) return;
      const type = pill.getAttribute('data-filter-type');
      const val = pill.getAttribute('data-filter-value');
      if (type === 'risk') activeRisk = val;
      if (type === 'visit') activeVisit = val;
      for (const sibling of toolbar.querySelectorAll('button[data-filter-type="' + type + '"]')) {
        const isCurrent = sibling === pill;
        sibling.classList.toggle('is-active', isCurrent);
        sibling.setAttribute('aria-pressed', String(isCurrent));
      }
      applyFilters();
    });
  }
})();`;

function renderFilterToolbar({ targetTbodyId, countId, showLow = true }) {
  const riskPills = ['ALL', 'CRITICAL', 'HIGH', 'MODERATE', ...(showLow ? ['LOW'] : [])]
    .map((flag) => `<button type="button" class="filter-pill${flag === 'ALL' ? ' is-active' : ''}" data-filter-type="risk" data-filter-value="${flag}" aria-pressed="${flag === 'ALL'}">${flag === 'ALL' ? 'All risks' : flag}</button>`)
    .join('');

  const visitPills = [
    { val: 'ALL', label: 'All visits' },
    { val: 'pending', label: 'Pending' },
    { val: 'visited', label: 'Visited' },
  ]
    .map((item) => `<button type="button" class="filter-pill${item.val === 'ALL' ? ' is-active' : ''}" data-filter-type="visit" data-filter-value="${item.val}" aria-pressed="${item.val === 'ALL'}">${item.label}</button>`)
    .join('');

  return `
<div class="toolbar" data-filter-toolbar data-target-tbody="${escapeHtml(targetTbodyId)}" data-count-id="${escapeHtml(countId)}">
  <div class="search-wrap">
    ${ICONS.search}
    <label class="sr-only" for="${escapeHtml(targetTbodyId)}-search">Filter patients</label>
    <input id="${escapeHtml(targetTbodyId)}-search" type="search" class="search-input" data-filter-search placeholder="Search patient, BP, symptom, or ASHA..." />
  </div>
  <div class="filter-pills" role="group" aria-label="Filter by risk level">
    ${riskPills}
  </div>
  <div class="filter-pills" role="group" aria-label="Filter by visit status">
    ${visitPills}
  </div>
</div>`;
}

function renderAppShell({ title, subtitle, session, activePath, bodyHtml, scriptHtml = '' }) {
  const userName = session?.name ? escapeHtml(session.name) : 'Guest';
  const roleKey = session?.role ?? '';
  const roleLabel = escapeHtml(ROLE_LABELS[roleKey] ?? roleKey ?? 'Unknown');
  const roleIcon = ROLE_ICONS[roleKey] ?? ICONS.user;
  const workspacePath = ROLE_HOME[roleKey] ?? '/login';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} — MatriRaksha Copilot</title>
  ${FONT_LINK_TAGS}
  <link rel="stylesheet" href="/assets/design-system.css" />
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <div class="app-shell">
    <aside class="sidebar" aria-label="Workspace navigation">
      <a href="${escapeHtml(workspacePath)}" class="brand-lockup">
        <span class="brand-mark">${ICONS.brand}</span>
        <span>
          <span class="brand-name">MatriRaksha</span>
          <span class="brand-sub">Maternal Triage Copilot</span>
        </span>
      </a>

      <nav class="nav-group" aria-label="Primary navigation">
        ${roleKey ? `<a href="${escapeHtml(workspacePath)}" class="nav-link${activePath === workspacePath ? ' is-active' : ''}">${roleIcon} ${roleLabel} Desk</a>` : ''}
        <a href="/" class="nav-link${activePath === '/' ? ' is-active' : ''}">${ICONS.activity} Quick Triage</a>
        <a href="/login" class="nav-link${activePath === '/login' ? ' is-active' : ''}">${ICONS.switchUser} Switch Role</a>
      </nav>

      <div class="sidebar-footer">
        <div class="session-card">
          <span class="session-name">${userName}</span>
          <span class="role-chip">${roleIcon} ${roleLabel}</span>
        </div>
        <form method="POST" action="/logout" style="margin:0;">
          <button type="submit" class="btn btn-block">${ICONS.logout} Log out</button>
        </form>
      </div>
    </aside>

    <main id="main-content" class="workspace-main">
      <header class="page-header">
        <div>
          <h1>${escapeHtml(title)}</h1>
          <p>${escapeHtml(subtitle)}</p>
        </div>
        <span class="live-pill" aria-label="Live Gemini triage engine active"><span class="live-dot" aria-hidden="true"></span> WHO / ACOG / IOM Live</span>
      </header>
      ${bodyHtml}
    </main>
  </div>
  ${renderDetailDialogAndScript()}
  <script>${SHARED_WORKSPACE_SCRIPT}${scriptHtml}</script>
</body>
</html>`;
}

export function renderForbiddenView({ session, requiredRoles = [] } = {}) {
  const required = requiredRoles.map((r) => ROLE_LABELS[r] ?? r).join(', ');
  const homePath = ROLE_HOME[session?.role] ?? '/login';

  return renderAppShell({
    title: '403 — Access Denied',
    subtitle: 'Your signed-in role does not have permission to view this clinical workspace.',
    session,
    activePath: '',
    bodyHtml: `
<section class="panel" role="alert" style="max-width:580px;">
  <div class="panel-head">
    <h2 style="display:flex;align-items:center;gap:8px;">${ICONS.shield} Forbidden</h2>
  </div>
  <p style="margin:0 0 16px;">This view requires role: <strong>${escapeHtml(required || 'authorized user')}</strong>. Patient records outside your role scope are protected.</p>
  <div class="row-actions">
    <a class="btn btn-primary" href="${escapeHtml(homePath)}">Return to your workspace</a>
    <a class="btn" href="/login">Switch user</a>
  </div>
</section>`,
  });
}

export function renderAshaView({ session, patients = [] } = {}) {
  const ownPatients = patients.filter(
    (p) => !session?.userId || p.created_by_asha_id === session.userId
  );
  const ranked = rankReferrals(ownPatients);
  const visitedCount = ranked.filter((p) => p.visit_status === 'visited').length;
  const pendingCount = ranked.length - visitedCount;
  const urgentCount = ranked.filter((p) => {
    const f = String(getPatientTriage(p).risk_flag ?? '').toUpperCase();
    return f === 'CRITICAL' || f === 'HIGH';
  }).length;

  const rowsHtml = ranked.length === 0
    ? '<tr><td colspan="5" class="empty-state">No patients assigned yet. Enter vitals above to run live Gemini triage and register a patient.</td></tr>'
    : ranked.map((patient) => {
      const triage = getPatientTriage(patient);
      const flagRaw = String(triage.risk_flag ?? 'UNSCORED').trim().toUpperCase();
      const isVisited = patient.visit_status === 'visited';
      const nextStatus = isVisited ? 'pending' : 'visited';
      const buttonLabel = isVisited ? 'Mark Not Visited' : 'Mark Visited';
      const idEsc = escapeHtml(patient.id);
      const searchBlob = escapeHtml(
        `${patient.patient_name ?? ''} ${patient.id ?? ''} ${patient.vitals?.bp ?? ''} ${Array.isArray(patient.vitals?.symptoms) ? patient.vitals.symptoms.join(' ') : (patient.vitals?.symptom ?? '')} ${flagRaw}`.toLowerCase()
      );
      const shortId = String(patient.id ?? '').length > 14 ? `${String(patient.id).slice(0, 12)}…` : String(patient.id ?? '');
      return `
<tr data-patient-row="${idEsc}" data-search-text="${searchBlob}" data-row-risk="${escapeHtml(flagRaw)}" data-row-visit="${isVisited ? 'visited' : 'pending'}">
  <td><strong>${escapeHtml(patient.patient_name)}</strong><div class="meta-note tabular" title="${idEsc}">${escapeHtml(shortId)}</div></td>
  <td>${formatVitalsCell(patient.vitals)}</td>
  <td>${renderRiskBadge(triage)}<div class="meta-note tabular" style="margin-top:3px;">Urgency ${escapeHtml(triage.urgency_score ?? '—')}/10</div></td>
  <td data-visit-cell="${idEsc}">${renderVisitBadge(patient)}</td>
  <td>
    <div class="row-actions">
      <button type="button" class="btn btn-sm ${isVisited ? '' : 'btn-primary'}" data-visit-toggle data-patient-id="${idEsc}" data-next-status="${nextStatus}">${buttonLabel}</button>
      <button type="button" class="btn btn-sm" data-patient-detail="${serializePatientDetail(patient)}" aria-label="View clinical details for ${escapeHtml(patient.patient_name)}">${ICONS.eye} Details</button>
    </div>
  </td>
</tr>`;
    }).join('');

  const formHtml = renderVitalsFormMarkup();
  const outputHtml = renderTriageOutputMarkup({ status: 'idle' });

  const bodyHtml = `
<section class="kpi-strip" aria-label="ASHA workload summary">
  <div class="kpi-item">
    <div class="kpi-label">Assigned Patients</div>
    <div class="kpi-value is-brand">${ranked.length}</div>
    <div class="kpi-sub">Scoped to your caseload</div>
  </div>
  <div class="kpi-item">
    <div class="kpi-label">Pending Visits</div>
    <div class="kpi-value">${pendingCount}</div>
    <div class="kpi-sub">Awaiting home follow-up</div>
  </div>
  <div class="kpi-item">
    <div class="kpi-label">Completed Visits</div>
    <div class="kpi-value is-ok">${visitedCount}</div>
    <div class="kpi-sub">Logged in Postgres</div>
  </div>
  <div class="kpi-item">
    <div class="kpi-label">Critical / High Risk</div>
    <div class="kpi-value is-alert">${urgentCount}</div>
    <div class="kpi-sub">Priority escalations</div>
  </div>
</section>

<section class="triage-grid" aria-label="Live patient triage desk">
  <div class="panel" style="margin-bottom:0;">
    <div class="panel-head">
      <div>
        <h2>Triage &amp; Register Patient</h2>
        <p class="panel-note">Evaluated live against WHO, ACOG, and IOM thresholds.</p>
      </div>
    </div>
    <div class="preset-row" aria-label="Quick clinical sample presets">
      <span class="preset-label">Sample vitals:</span>
      <button type="button" class="btn btn-sm" data-preset='{"name":"Kamla Devi","bp":"116/74","weight":"62","gestational":"24","symptom":"none"}'>Routine check</button>
      <button type="button" class="btn btn-sm" data-preset='{"name":"Savita Kumari","bp":"138/88","weight":"76","gestational":"30","symptom":"mild ankle swelling"}'>Moderate HTN</button>
      <button type="button" class="btn btn-sm" data-preset='{"name":"Nirmala Bai","bp":"164/106","weight":"79","gestational":"35","symptom":"severe headache, blurred vision"}'>Severe HTN</button>
    </div>
    <div class="field">
      <label for="patient-name-input">Patient name</label>
      <input id="patient-name-input" type="text" placeholder="e.g. Sunita Devi" />
    </div>
    ${formHtml}
  </div>

  <div id="triage-output-root" class="panel" aria-label="Live triage result" style="margin-bottom:0;">
    ${outputHtml}
  </div>
</section>

<section class="panel" aria-label="Assigned patients and visit tracking">
  <div class="panel-head">
    <div>
      <h2>My Assigned Patients (<span id="asha-visible-count" class="tabular">${ranked.length}</span>)</h2>
      <p class="panel-note">Toggle visit completion or inspect the full clinical assessment.</p>
    </div>
    <span id="visit-feedback" class="meta-note" role="status" aria-live="polite"></span>
  </div>
  ${renderFilterToolbar({ targetTbodyId: 'asha-patients-body', countId: 'asha-visible-count', showLow: true })}
  <div class="table-wrap">
    <table class="patient-table">
      <thead>
        <tr>
          <th scope="col">Patient</th>
          <th scope="col">Vitals &amp; Symptoms</th>
          <th scope="col">Risk &amp; Urgency</th>
          <th scope="col">Visit Status</th>
          <th scope="col">Actions</th>
        </tr>
      </thead>
      <tbody id="asha-patients-body">
        ${rowsHtml}
      </tbody>
    </table>
  </div>
</section>`;

  const scriptHtml = `
(() => {
  const tbody = document.getElementById('asha-patients-body');
  const feedback = document.getElementById('visit-feedback');
  const form = document.getElementById('vitals-form');
  const outputRoot = document.getElementById('triage-output-root');
  const nameInput = document.getElementById('patient-name-input');

  const esc = (v) => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

  // Quick clinical presets for rapid field testing
  document.addEventListener('click', (event) => {
    const presetBtn = event.target.closest('button[data-preset]');
    if (!presetBtn || !form) return;
    try {
      const p = JSON.parse(presetBtn.getAttribute('data-preset') || '{}');
      if (nameInput && p.name) nameInput.value = p.name;
      const setField = (n, val) => { const el = form.querySelector('[name="' + n + '"]'); if (el && val !== undefined) el.value = val; };
      setField('bp', p.bp);
      setField('weight', p.weight);
      setField('gestational', p.gestational);
      setField('symptom', p.symptom);
      window.__mrShowToast?.('Loaded sample vitals — click Assess Vitals to run live Gemini triage');
    } catch {}
  });

  if (tbody) {
    tbody.addEventListener('click', async (event) => {
      const btn = event.target.closest('button[data-visit-toggle]');
      if (!btn) return;
      const patientId = btn.getAttribute('data-patient-id');
      const nextStatus = btn.getAttribute('data-next-status');
      btn.disabled = true;
      if (feedback) feedback.textContent = 'Saving visit status...';
      try {
        const res = await fetch('/api/visits/' + encodeURIComponent(patientId), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: nextStatus }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (feedback) feedback.textContent = 'Error: ' + (body.error || 'Could not update visit status.');
          btn.disabled = false;
          return;
        }
        window.location.reload();
      } catch (err) {
        if (feedback) feedback.textContent = 'Error: ' + err.message;
        btn.disabled = false;
      }
    });
  }

  if (form) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      for (const el of form.querySelectorAll('[data-error-for]')) el.textContent = '';
      for (const input of form.querySelectorAll('input, textarea')) input.removeAttribute('aria-invalid');

      const data = new FormData(form);
      outputRoot.innerHTML =
        '<section class="triage-output" aria-busy="true">' +
          '<p class="meta-note" role="status" style="margin-bottom:10px;">Evaluating vitals against WHO/ACOG/IOM thresholds via Gemini...</p>' +
          '<div class="skeleton-stack" aria-hidden="true">' +
            '<div class="skeleton-line w-40"></div>' +
            '<div class="skeleton-line w-90"></div>' +
            '<div class="skeleton-line w-75"></div>' +
            '<div class="skeleton-line w-90"></div>' +
          '</div>' +
        '</section>';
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
          if (body.errors) {
            for (const [field, msg] of Object.entries(body.errors)) {
              const errEl = form.querySelector('[data-error-for="' + field + '"]');
              const inEl = form.querySelector('[name="' + field + '"]');
              if (errEl) errEl.textContent = msg;
              if (inEl) inEl.setAttribute('aria-invalid', 'true');
            }
          }
          outputRoot.innerHTML = '<section class="triage-output triage-output--error" role="alert"><h2>Triage Unavailable</h2><p>' + esc(body.error || 'Triage request failed.') + '</p></section>';
          return;
        }
        const t = body.triage || {};
        const flag = String(t.risk_flag || 'UNKNOWN').toUpperCase();
        const badgeCls = 'risk-' + flag.toLowerCase().replace(/[^a-z0-9_-]/g, '');
        const tags = Array.isArray(t.triggered_guidelines) && t.triggered_guidelines.length
          ? t.triggered_guidelines.map((g) => '<li class="guideline-tag">' + esc(g) + '</li>').join('')
          : '<li class="meta-note">None reported</li>';
        outputRoot.innerHTML =
          '<section class="triage-output triage-output--result" aria-live="polite" data-risk-flag="' + esc(flag) + '">' +
            '<div class="triage-header">' +
              '<span class="risk-badge ' + badgeCls + '">' + esc(flag) + '</span>' +
              '<span class="tabular">Urgency: <strong>' + esc(t.urgency_score) + '/10</strong></span>' +
              '<span class="visit-badge visit-visited">Saved to Postgres</span>' +
            '</div>' +
            '<h3>Clinical Explanation</h3><p>' + esc(t.explanation) + '</p>' +
            '<h3>Recommended Action</h3><p>' + esc(t.recommended_action) + '</p>' +
            '<h3>Triggered Guidelines</h3><ul class="guideline-list">' + tags + '</ul>' +
          '</section>';
        form.reset();
        if (nameInput) nameInput.value = '';
        window.__mrShowToast?.('Patient triaged (' + flag + ') and saved to Postgres');
        const pageRes = await fetch('/asha');
        if (pageRes.ok) {
          const html = await pageRes.text();
          const doc = new DOMParser().parseFromString(html, 'text/html');
          const nextBody = doc.getElementById('asha-patients-body');
          const nextCount = doc.getElementById('asha-visible-count');
          const curCount = document.getElementById('asha-visible-count');
          if (nextBody && tbody) tbody.innerHTML = nextBody.innerHTML;
          if (nextCount && curCount) curCount.textContent = nextCount.textContent;
        }
      } catch (err) {
        outputRoot.innerHTML = '<section class="triage-output triage-output--error" role="alert"><h2>Triage Unavailable</h2><p>' + esc(err.message) + '</p></section>';
      }
    });
  }
})();`;

  return renderAppShell({
    title: 'ASHA Worker Workspace',
    subtitle: 'Track your assigned mothers, record home visits, and run live Gemini maternal triage.',
    session,
    activePath: '/asha',
    bodyHtml,
    scriptHtml,
  });
}

export function renderDoctorView({ session, patients = [] } = {}) {
  const prioritized = rankReferrals(patients, {
    riskFlags: ['CRITICAL', 'HIGH', 'MODERATE', 'MEDIUM'],
    sortBy: 'urgency',
  });

  const criticalCount = prioritized.filter((p) => String(getPatientTriage(p).risk_flag ?? '').toUpperCase() === 'CRITICAL').length;
  const highCount = prioritized.filter((p) => String(getPatientTriage(p).risk_flag ?? '').toUpperCase() === 'HIGH').length;
  const moderateCount = prioritized.length - criticalCount - highCount;
  const pendingVisitCount = prioritized.filter((p) => p.visit_status !== 'visited').length;

  const rowsHtml = prioritized.length === 0
    ? '<tr><td colspan="6" class="empty-state">No elevated-risk (CRITICAL / HIGH / MODERATE) patients currently in queue.</td></tr>'
    : prioritized.map((patient, idx) => {
      const triage = getPatientTriage(patient);
      const flagRaw = String(triage.risk_flag ?? '').trim().toUpperCase();
      const visitStatus = patient.visit_status === 'visited' ? 'visited' : 'pending';
      const searchBlob = escapeHtml(
        `${patient.patient_name ?? ''} ${patient.asha_name ?? ''} ${patient.vitals?.bp ?? ''} ${Array.isArray(patient.vitals?.symptoms) ? patient.vitals.symptoms.join(' ') : (patient.vitals?.symptom ?? '')} ${flagRaw} ${triage.explanation ?? ''}`.toLowerCase()
      );
      return `
<tr data-doctor-row="${escapeHtml(patient.id)}" data-risk-flag="${escapeHtml(flagRaw)}" data-search-text="${searchBlob}" data-row-risk="${escapeHtml(flagRaw)}" data-row-visit="${visitStatus}">
  <td class="tabular"><strong>#${idx + 1}</strong></td>
  <td><strong>${escapeHtml(patient.patient_name)}</strong><div class="meta-note">ASHA: ${escapeHtml(patient.asha_name ?? patient.created_by_asha_id ?? '—')}</div></td>
  <td>${formatVitalsCell(patient.vitals)}</td>
  <td>${renderRiskBadge(triage)}<div class="meta-note tabular" style="margin-top:3px;">Urgency: <strong>${escapeHtml(triage.urgency_score ?? '—')}/10</strong></div></td>
  <td style="max-width:340px;">
    <div>${escapeHtml(triage.explanation ?? '—')}</div>
    <div class="meta-note" style="margin-top:4px;"><strong>Action:</strong> ${escapeHtml(triage.recommended_action ?? '—')}</div>
  </td>
  <td>
    ${renderVisitBadge(patient)}
    <div style="margin-top:6px;">
      <button type="button" class="btn btn-sm" data-patient-detail="${serializePatientDetail(patient)}" aria-label="Inspect full clinical record for ${escapeHtml(patient.patient_name)}">${ICONS.eye} Details</button>
    </div>
  </td>
</tr>`;
    }).join('');

  const bodyHtml = `
<section class="kpi-strip" aria-label="Escalation queue metrics">
  <div class="kpi-item">
    <div class="kpi-label">Escalated Queue</div>
    <div class="kpi-value is-brand">${prioritized.length}</div>
    <div class="kpi-sub">LOW-risk excluded</div>
  </div>
  <div class="kpi-item">
    <div class="kpi-label">Critical Emergencies</div>
    <div class="kpi-value is-alert">${criticalCount}</div>
    <div class="kpi-sub">Immediate referral</div>
  </div>
  <div class="kpi-item">
    <div class="kpi-label">High Risk</div>
    <div class="kpi-value">${highCount}</div>
    <div class="kpi-sub">Expedited obstetric review</div>
  </div>
  <div class="kpi-item">
    <div class="kpi-label">Moderate Risk</div>
    <div class="kpi-value">${moderateCount}</div>
    <div class="kpi-sub">Closer follow-up</div>
  </div>
  <div class="kpi-item">
    <div class="kpi-label">Pending Field Visit</div>
    <div class="kpi-value">${pendingVisitCount}</div>
    <div class="kpi-sub">Awaiting ASHA check-in</div>
  </div>
</section>

<section class="panel" aria-label="Doctor prioritized review queue">
  <div class="panel-head">
    <div>
      <h2>Prioritized Patients — CRITICAL / HIGH / MODERATE (<span id="doctor-visible-count" class="tabular">${prioritized.length}</span>)</h2>
      <p class="panel-note">Ranked by urgency score descending across all ASHA workers.</p>
    </div>
  </div>
  ${renderFilterToolbar({ targetTbodyId: 'doctor-patients-body', countId: 'doctor-visible-count', showLow: false })}
  <div class="table-wrap">
    <table class="patient-table">
      <thead>
        <tr>
          <th scope="col">Rank</th>
          <th scope="col">Patient &amp; ASHA</th>
          <th scope="col">Vitals &amp; Symptoms</th>
          <th scope="col">Risk &amp; Urgency</th>
          <th scope="col">Clinical Rationale &amp; Action</th>
          <th scope="col">Visit Status</th>
        </tr>
      </thead>
      <tbody id="doctor-patients-body">
        ${rowsHtml}
      </tbody>
    </table>
  </div>
</section>`;

  return renderAppShell({
    title: 'Doctor Escalation Queue',
    subtitle: 'All elevated-risk maternal referrals ranked by urgency score across ASHA workers.',
    session,
    activePath: '/doctor',
    bodyHtml,
  });
}

export function renderDistrictView({ session, aggregates = {}, patients = [] } = {}) {
  const totalPatients = Number(aggregates.total_patients ?? patients.length) || 0;
  const byRisk = aggregates.by_risk_level ?? {};
  const byStatus = aggregates.by_visit_status ?? { pending: 0, visited: 0 };
  const visitedCount = Number(byStatus.visited ?? 0);
  const pendingCount = Number(byStatus.pending ?? 0);
  const completionPct = totalPatients > 0 ? Math.round((visitedCount / totalPatients) * 100) : 0;
  const byAsha = Array.isArray(aggregates.by_asha_worker) ? aggregates.by_asha_worker : [];
  const ranked = rankReferrals(patients);

  const RISK_ORDER = ['CRITICAL', 'HIGH', 'MODERATE', 'MEDIUM', 'LOW'];
  const riskEntries = Object.entries(byRisk).sort(([a], [b]) => {
    const ia = RISK_ORDER.indexOf(String(a).toUpperCase());
    const ib = RISK_ORDER.indexOf(String(b).toUpperCase());
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  const criticalAndHigh = Number(byRisk.CRITICAL ?? 0) + Number(byRisk.HIGH ?? 0);

  const riskBarSegments = totalPatients > 0
    ? riskEntries.map(([flag, count]) => {
      const pct = Math.max(0, (Number(count) / totalPatients) * 100);
      const cls = String(flag).toLowerCase() === 'medium' ? 'moderate' : String(flag).toLowerCase();
      return `<div class="bar-seg-${escapeHtml(cls)}" style="width:${pct.toFixed(1)}%" title="${escapeHtml(flag)}: ${escapeHtml(count)}"></div>`;
    }).join('')
    : '';

  const riskItems = riskEntries.length === 0
    ? '<li class="meta-note">No records</li>'
    : riskEntries
      .map(([flag, count]) => {
        const pct = totalPatients > 0 ? Math.round((Number(count) / totalPatients) * 100) : 0;
        return `<li>${renderRiskBadge({ risk_flag: flag })} <strong>${escapeHtml(count)}</strong> <span class="meta-note">(${pct}%)</span></li>`;
      })
      .join('');

  const ashaRows = byAsha.length === 0
    ? '<tr><td colspan="5" class="empty-state">No ASHA workers found.</td></tr>'
    : byAsha.map((row) => {
      const total = Number(row.patient_count ?? 0);
      const visited = Number(row.visited_count ?? 0);
      const pending = Number(row.pending_count ?? 0);
      const pct = total > 0 ? Math.round((visited / total) * 100) : 0;
      return `
<tr>
  <td><strong>${escapeHtml(row.asha_name ?? row.asha_id)}</strong></td>
  <td class="tabular"><strong>${escapeHtml(total)}</strong></td>
  <td class="tabular">${escapeHtml(visited)}</td>
  <td class="tabular">${escapeHtml(pending)}</td>
  <td>
    <div class="progress-cell">
      <div class="progress-mini" aria-hidden="true"><div class="progress-fill" style="width:${pct}%"></div></div>
      <span class="meta-note tabular">${pct}%</span>
    </div>
  </td>
</tr>`;
    }).join('');

  const patientRows = ranked.length === 0
    ? '<tr><td colspan="6" class="empty-state">No patients registered in district yet.</td></tr>'
    : ranked.map((patient) => {
      const triage = getPatientTriage(patient);
      const flagRaw = String(triage.risk_flag ?? 'UNSCORED').trim().toUpperCase();
      const visitStatus = patient.visit_status === 'visited' ? 'visited' : 'pending';
      const searchBlob = escapeHtml(
        `${patient.patient_name ?? ''} ${patient.asha_name ?? ''} ${patient.vitals?.bp ?? ''} ${Array.isArray(patient.vitals?.symptoms) ? patient.vitals.symptoms.join(' ') : (patient.vitals?.symptom ?? '')} ${flagRaw}`.toLowerCase()
      );
      return `
<tr data-search-text="${searchBlob}" data-row-risk="${escapeHtml(flagRaw)}" data-row-visit="${visitStatus}">
  <td><strong>${escapeHtml(patient.patient_name)}</strong></td>
  <td>${escapeHtml(patient.asha_name ?? patient.created_by_asha_id ?? '—')}</td>
  <td>${formatVitalsCell(patient.vitals)}</td>
  <td>${renderRiskBadge(triage)} <span class="meta-note tabular">(${escapeHtml(triage.urgency_score ?? '—')}/10)</span></td>
  <td>${renderVisitBadge(patient)}</td>
  <td><button type="button" class="btn btn-sm" data-patient-detail="${serializePatientDetail(patient)}" aria-label="View clinical details for ${escapeHtml(patient.patient_name)}">${ICONS.eye} Details</button></td>
</tr>`;
    }).join('');

  const bodyHtml = `
<section class="kpi-strip" aria-label="District aggregates">
  <div class="kpi-item">
    <div class="kpi-label">Total Patients</div>
    <div class="kpi-value is-brand" data-stat="total-patients">${escapeHtml(totalPatients)}</div>
    <div class="kpi-sub">Active maternal cohort</div>
  </div>
  <div class="kpi-item">
    <div class="kpi-label">By Visit Status</div>
    <div class="kpi-value is-ok">${completionPct}%</div>
    <div class="kpi-sub">Visited: <strong data-stat="visited-count">${escapeHtml(visitedCount)}</strong> &middot; Pending: <strong data-stat="pending-count">${escapeHtml(pendingCount)}</strong></div>
  </div>
  <div class="kpi-item">
    <div class="kpi-label">Critical &amp; High Risk</div>
    <div class="kpi-value is-alert">${escapeHtml(criticalAndHigh)}</div>
    <div class="kpi-sub">Require doctor oversight</div>
  </div>
  <div class="kpi-item">
    <div class="kpi-label">Active ASHA Workers</div>
    <div class="kpi-value">${byAsha.length}</div>
    <div class="kpi-sub">Reporting across district</div>
  </div>
</section>

<section class="panel" aria-label="District risk distribution">
  <div class="panel-head">
    <div>
      <h2>By Risk Level</h2>
      <p class="panel-note">Ordered from highest clinical urgency (CRITICAL) to routine (LOW).</p>
    </div>
  </div>
  <div class="bar-track" role="img" aria-label="Proportion of patients by clinical risk level">${riskBarSegments}</div>
  <ul class="risk-legend">
    ${riskItems}
  </ul>
</section>

<section class="panel" aria-label="Counts by ASHA worker">
  <div class="panel-head">
    <div>
      <h2>Counts by ASHA Worker</h2>
      <p class="panel-note">Caseload balance and home-visit completion rate per worker.</p>
    </div>
  </div>
  <div class="table-wrap">
    <table class="patient-table">
      <thead>
        <tr>
          <th scope="col">ASHA Worker</th>
          <th scope="col">Total Patients</th>
          <th scope="col">Visited</th>
          <th scope="col">Pending</th>
          <th scope="col">Completion</th>
        </tr>
      </thead>
      <tbody>
        ${ashaRows}
      </tbody>
    </table>
  </div>
</section>

<section class="panel" aria-label="Full district patient list">
  <div class="panel-head">
    <div>
      <h2>All District Patients (<span id="district-visible-count" class="tabular">${ranked.length}</span>)</h2>
      <p class="panel-note">Search across all ASHAs or filter by risk flag and visit completion.</p>
    </div>
  </div>
  ${renderFilterToolbar({ targetTbodyId: 'district-patients-body', countId: 'district-visible-count', showLow: true })}
  <div class="table-wrap">
    <table class="patient-table">
      <thead>
        <tr>
          <th scope="col">Patient</th>
          <th scope="col">ASHA Worker</th>
          <th scope="col">Vitals &amp; Symptoms</th>
          <th scope="col">Risk</th>
          <th scope="col">Visit Status</th>
          <th scope="col">Record</th>
        </tr>
      </thead>
      <tbody id="district-patients-body">
        ${patientRows}
      </tbody>
    </table>
  </div>
</section>`;

  return renderAppShell({
    title: 'District Head Overview',
    subtitle: 'District-wide maternal triage aggregates, ASHA workload, and visit completion.',
    session,
    activePath: '/district',
    bodyHtml,
  });
}
