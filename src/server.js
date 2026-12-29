// Zero-dependency HTTP server for MatriRaksha Copilot (Ponytail rung 3: built-in node:http ESM).
// Cloud Run health checks served on both /health and /healthz.
// shortcut: in-memory referral store only — replace with persistent DB (e.g. Firestore/Postgres) post-MVP.

import http from 'node:http';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

import { triagePatient } from './lib/gemini_client.js';
import { validateVitals } from './components/validateVitals.js';
import { renderVitalsFormMarkup } from './components/VitalsForm.js';
import { normalizeVitalsForTriage, renderTriageOutputMarkup } from './components/TriageOutput.js';
import {
  VALID_REFERRAL_STATUSES,
  rankReferrals,
  renderReferralQueueMarkup,
} from './components/ReferralQueue.js';
import {
  ROLE_HOME_PATH,
  authorizeRequest,
  clearSessionCookie,
  createSessionCookie,
  getSessionFromRequest,
  getSessionSecret,
} from './auth/session.js';
import { renderLoginPage } from './auth/loginView.js';
import {
  renderAshaView,
  renderDistrictView,
  renderDoctorView,
  renderForbiddenView,
} from './views/roleViews.js';
import { getPool } from './db/connection.js';
import { createRepository } from './db/repository.js';

const MAX_BODY_BYTES = 64 * 1024;
const VALID_VISIT_STATUSES = Object.freeze(['pending', 'visited']);

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendHtml(res, statusCode, html) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(html),
    'Cache-Control': 'no-store',
  });
  res.end(html);
}

function sendRedirect(res, location, setCookieHeader = null) {
  const headers = { Location: location, 'Cache-Control': 'no-store' };
  if (setCookieHeader) {
    headers['Set-Cookie'] = setCookieHeader;
  }
  res.writeHead(302, headers);
  res.end();
}

async function readRequestBody(req) {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_BODY_BYTES) {
      const err = new Error('Request body too large');
      err.statusCode = 413;
      throw err;
    }
    chunks.push(chunk);
  }

  return Buffer.concat(chunks).toString('utf8').trim();
}

async function readFormOrJsonBody(req) {
  const raw = await readRequestBody(req);
  if (!raw) return {};

  const contentType = String(req.headers['content-type'] ?? '').toLowerCase();
  if (contentType.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(raw).entries());
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      const err = new Error('JSON body must be an object');
      err.statusCode = 400;
      throw err;
    }
    return parsed;
  } catch (err) {
    if (err.statusCode) throw err;
    const parseErr = new Error('Invalid JSON request body');
    parseErr.statusCode = 400;
    throw parseErr;
  }
}

async function readJsonBody(req) {
  const raw = await readRequestBody(req);
  if (!raw) {
    return {};
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      const err = new Error('JSON body must be an object');
      err.statusCode = 400;
      throw err;
    }
    return parsed;
  } catch (err) {
    if (err.statusCode) throw err;
    const parseErr = new Error('Invalid JSON request body');
    parseErr.statusCode = 400;
    throw parseErr;
  }
}

export function renderAppPage(referrals = []) {
  const formHtml = renderVitalsFormMarkup();
  const outputHtml = renderTriageOutputMarkup({ status: 'idle' });
  const queueHtml = renderReferralQueueMarkup(referrals);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>MatriRaksha Copilot</title>
  <style>
    :root { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #16202a; background: #f4f7fa; }
    body { margin: 0; padding: 24px; max-width: 1120px; margin-inline: auto; }
    header.app-header { margin-bottom: 24px; }
    header.app-header h1 { margin: 0 0 6px; font-size: 1.75rem; }
    header.app-header p { margin: 0; color: #475569; }
    main.grid { display: grid; gap: 20px; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); align-items: start; }
    .card { background: #ffffff; border: 1px solid #dbe2ea; border-radius: 12px; padding: 20px; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04); }
    .vitals-form .field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px; }
    .vitals-form label { font-weight: 600; font-size: 0.92rem; }
    .vitals-form input, .vitals-form textarea { padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font: inherit; }
    .vitals-form button { padding: 10px 16px; border: 0; border-radius: 8px; background: #0f766e; color: #fff; font-weight: 600; cursor: pointer; }
    .field-error { color: #b91c1c; font-size: 0.85rem; min-height: 1em; }
    .triage-output { border-left: 4px solid #94a3b8; padding-left: 14px; }
    .triage-output--error { border-color: #dc2626; }
    .triage-header, .referral-header { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 10px; }
    .risk-badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-weight: 700; font-size: 0.8rem; background: #e2e8f0; color: #0f172a; }
    .risk-badge--low, .risk-low { background: #dcfce7; color: #166534; }
    .risk-badge--moderate, .risk-moderate { background: #fef3c7; color: #92400e; }
    .risk-badge--high, .risk-high { background: #fee2e2; color: #991b1b; }
    .risk-badge--critical, .risk-critical { background: #7f1d1d; color: #fef2f2; }
    .guideline-list, .referral-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }
    .guideline-list { flex-direction: row; flex-wrap: wrap; }
    .guideline-tag { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 2px 8px; font-size: 0.82rem; }
    .referral-item { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; }
    .status-controls { display: flex; gap: 6px; margin-top: 8px; }
    .status-btn { border: 1px solid #cbd5e1; background: #fff; border-radius: 6px; padding: 4px 10px; cursor: pointer; font-size: 0.82rem; }
    .status-btn.is-active { background: #0f766e; color: #fff; border-color: #0f766e; }
    .queue-wrap { margin-top: 20px; }
  </style>
</head>
<body>
  <header class="app-header">
    <h1>MatriRaksha Copilot</h1>
    <p>Live Gemini-powered maternal triage against WHO, ACOG, and IOM clinical thresholds. <a href="/login">Role Login</a></p>
  </header>
  <main class="grid">
    <section class="card" aria-label="Patient vitals input">
      ${formHtml}
    </section>
    <section id="triage-output-root" class="card" aria-label="Triage assessment output">
      ${outputHtml}
    </section>
  </main>
  <section id="referral-queue-root" class="card queue-wrap">
    ${queueHtml}
  </section>
  <script>
    (() => {
      const form = document.getElementById('vitals-form');
      const outputRoot = document.getElementById('triage-output-root');
      const queueRoot = document.getElementById('referral-queue-root');

      const esc = (v) => String(v ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');

      const clearErrors = () => {
        for (const el of form.querySelectorAll('[data-error-for]')) el.textContent = '';
        for (const input of form.querySelectorAll('input, textarea')) input.removeAttribute('aria-invalid');
      };

      const showErrors = (errors) => {
        for (const [field, message] of Object.entries(errors || {})) {
          const errorEl = form.querySelector('[data-error-for="' + field + '"]');
          const inputEl = form.querySelector('[name="' + field + '"]');
          if (errorEl) errorEl.textContent = message;
          if (inputEl) inputEl.setAttribute('aria-invalid', 'true');
        }
      };

      const renderTriage = (triage) => {
        const flag = String(triage.risk_flag || 'UNKNOWN').toUpperCase();
        const badgeCls = 'risk-badge--' + flag.toLowerCase().replace(/[^a-z0-9_-]/g, '');
        const tags = Array.isArray(triage.triggered_guidelines) && triage.triggered_guidelines.length
          ? triage.triggered_guidelines.map((g) => '<li class="guideline-tag">' + esc(g) + '</li>').join('')
          : '<li class="guideline-tag">None reported</li>';
        outputRoot.innerHTML =
          '<section class="triage-output triage-output--result" aria-live="polite" data-risk-flag="' + esc(flag) + '">' +
            '<header class="triage-header">' +
              '<span class="risk-badge ' + badgeCls + '">' + esc(flag) + '</span>' +
              '<span>Urgency: <strong>' + esc(triage.urgency_score) + '/10</strong></span>' +
            '</header>' +
            '<h3>Clinical Explanation</h3><p>' + esc(triage.explanation) + '</p>' +
            '<h3>Recommended Action</h3><p>' + esc(triage.recommended_action) + '</p>' +
            '<h3>Triggered Guidelines</h3><ul class="guideline-list">' + tags + '</ul>' +
          '</section>';
      };

      const renderQueue = (referrals) => {
        if (!Array.isArray(referrals) || referrals.length === 0) {
          queueRoot.innerHTML = '<section id="referral-queue" class="referral-queue"><h2>Referral Priority Queue</h2><p role="status">No referrals in the queue yet. Submit patient vitals to triage and rank referrals.</p></section>';
          return;
        }
        const items = referrals.map((entry, idx) => {
          const flag = String(entry.triage?.risk_flag || 'UNSCORED').toUpperCase();
          const flagCls = flag.toLowerCase().replace(/[^a-z0-9_-]/g, '');
          const buttons = ['pending', 'dispatched', 'arrived'].map((st) => {
            const active = entry.status === st;
            return '<button type="button" class="status-btn' + (active ? ' is-active' : '') + '" data-action="set-status" data-id="' + esc(entry.id) + '" data-status="' + st + '" aria-pressed="' + active + '">' + st + '</button>';
          }).join('');
          const sym = Array.isArray(entry.vitals?.symptoms) ? entry.vitals.symptoms.join(', ') : (entry.vitals?.symptom || 'none reported');
          return '<li class="referral-item">' +
            '<div class="referral-header">' +
              '<strong>#' + (idx + 1) + '</strong>' +
              '<span class="risk-badge risk-' + flagCls + '">' + esc(flag) + '</span>' +
              '<span>Urgency: ' + esc(entry.triage?.urgency_score ?? '—') + '/10</span>' +
              '<span>BP: ' + esc(entry.vitals?.bp ?? '—') + ' | ' + esc(entry.vitals?.weight_kg ?? entry.vitals?.weight ?? '—') + ' kg | Wk ' + esc(entry.vitals?.gestational_week ?? entry.vitals?.gestational ?? '—') + ' | ' + esc(sym || 'none') + '</span>' +
            '</div>' +
            '<p>' + esc(entry.triage?.explanation ?? '') + '</p>' +
            '<p><strong>Action:</strong> ' + esc(entry.triage?.recommended_action ?? '') + '</p>' +
            '<div class="status-controls">' + buttons + '</div>' +
          '</li>';
        }).join('');
        queueRoot.innerHTML = '<section id="referral-queue" class="referral-queue"><h2>Referral Priority Queue</h2><ul class="referral-list">' + items + '</ul></section>';
      };

      const loadQueue = async () => {
        const res = await fetch('/api/referrals');
        if (res.ok) {
          const data = await res.json();
          renderQueue(data.referrals);
        }
      };

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        clearErrors();
        const data = new FormData(form);
        outputRoot.innerHTML = '<section class="triage-output" aria-busy="true"><p role="status">Evaluating vitals against WHO/ACOG/IOM thresholds via Gemini...</p></section>';
        try {
          const res = await fetch('/api/triage', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              bp: data.get('bp'),
              weight: data.get('weight'),
              gestational: data.get('gestational'),
              symptom: data.get('symptom'),
            }),
          });
          const body = await res.json().catch(() => ({}));
          if (!res.ok) {
            if (body.errors) showErrors(body.errors);
            outputRoot.innerHTML = '<section class="triage-output triage-output--error" role="alert"><h2>Triage Unavailable</h2><p>' + esc(body.error || 'Triage request failed.') + '</p></section>';
            return;
          }
          renderTriage(body.triage);
          renderQueue(body.referrals);
        } catch (err) {
          outputRoot.innerHTML = '<section class="triage-output triage-output--error" role="alert"><h2>Triage Unavailable</h2><p>' + esc(err.message) + '</p></section>';
        }
      });

      queueRoot.addEventListener('click', async (event) => {
        const btn = event.target.closest('button[data-action="set-status"]');
        if (!btn) return;
        const id = btn.getAttribute('data-id');
        const status = btn.getAttribute('data-status');
        const res = await fetch('/api/referrals/' + encodeURIComponent(id), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        });
        if (res.ok) {
          const data = await res.json();
          renderQueue(data.referrals);
        }
      });

      loadQueue().catch(() => {});
    })();
  </script>
</body>
</html>`;
}

/**
 * Creates the MatriRaksha Copilot HTTP server.
 * Accepts optional triageFn, repository, and sessionSecret for wiring/testing
 * (defaults to live triagePatient; main module wires Postgres repository).
 */
export function createAppServer({
  triageFn = triagePatient,
  initialReferrals = [],
  repository = null,
  sessionSecret = getSessionSecret(),
} = {}) {
  const referrals = Array.isArray(initialReferrals) ? initialReferrals.slice() : [];

  return http.createServer(async (req, res) => {
    const method = (req.method ?? 'GET').toUpperCase();
    const url = new URL(req.url ?? '/', 'http://localhost');
    const pathname = url.pathname;

    try {
      if (method === 'GET' && (pathname === '/health' || pathname === '/healthz')) {
        return sendJson(res, 200, {
          status: 'ok',
          service: 'matriraksha-copilot',
          timestamp: new Date().toISOString(),
        });
      }

      if (method === 'GET' && pathname === '/') {
        return sendHtml(res, 200, renderAppPage(referrals));
      }

      if (method === 'GET' && pathname === '/login') {
        if (!repository) {
          return sendJson(res, 503, { error: 'Database repository is not configured for login.' });
        }
        const users = await repository.listUsers();
        const currentSession = getSessionFromRequest(req, { secret: sessionSecret });
        return sendHtml(res, 200, renderLoginPage({ users, currentSession }));
      }

      if (method === 'POST' && pathname === '/login') {
        if (!repository) {
          return sendJson(res, 503, { error: 'Database repository is not configured for login.' });
        }
        const body = await readFormOrJsonBody(req);
        const userId = String(body.user_id ?? '').trim();
        const user = userId ? await repository.getUserById(userId) : null;
        const wantsJson = String(req.headers.accept ?? '').toLowerCase().includes('application/json');

        if (!user) {
          if (wantsJson) {
            return sendJson(res, 400, { error: 'Valid user_id is required.' });
          }
          const users = await repository.listUsers();
          return sendHtml(
            res,
            400,
            renderLoginPage({ users, error: 'Please select a valid user account.' })
          );
        }

        const cookie = createSessionCookie(user, { secret: sessionSecret });
        const redirectTo = ROLE_HOME_PATH[user.role] ?? '/';
        if (wantsJson) {
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Set-Cookie': cookie,
            'Cache-Control': 'no-store',
          });
          return res.end(JSON.stringify({ user: { id: user.id, name: user.name, role: user.role }, redirectTo }));
        }
        return sendRedirect(res, redirectTo, cookie);
      }

      if (method === 'POST' && pathname === '/logout') {
        return sendRedirect(res, '/login', clearSessionCookie());
      }

      if (method === 'GET' && pathname === '/asha') {
        const auth = authorizeRequest(req, ['asha'], { secret: sessionSecret });
        if (!auth.ok) {
          if (auth.statusCode === 401) return sendRedirect(res, '/login');
          return sendHtml(res, 403, renderForbiddenView({ session: auth.session, requiredRoles: ['asha'] }));
        }
        if (!repository) {
          return sendJson(res, 503, { error: 'Database repository is not configured.' });
        }
        const patients = await repository.listPatients({ ashaId: auth.session.userId });
        return sendHtml(res, 200, renderAshaView({ session: auth.session, patients }));
      }

      if (method === 'GET' && pathname === '/doctor') {
        const auth = authorizeRequest(req, ['doctor'], { secret: sessionSecret });
        if (!auth.ok) {
          if (auth.statusCode === 401) return sendRedirect(res, '/login');
          return sendHtml(res, 403, renderForbiddenView({ session: auth.session, requiredRoles: ['doctor'] }));
        }
        if (!repository) {
          return sendJson(res, 503, { error: 'Database repository is not configured.' });
        }
        const patients = await repository.listPatients();
        return sendHtml(res, 200, renderDoctorView({ session: auth.session, patients }));
      }

      if (method === 'GET' && pathname === '/district') {
        const auth = authorizeRequest(req, ['district_head'], { secret: sessionSecret });
        if (!auth.ok) {
          if (auth.statusCode === 401) return sendRedirect(res, '/login');
          return sendHtml(res, 403, renderForbiddenView({ session: auth.session, requiredRoles: ['district_head'] }));
        }
        if (!repository) {
          return sendJson(res, 503, { error: 'Database repository is not configured.' });
        }
        const [aggregates, patients] = await Promise.all([
          repository.getDistrictAggregates(),
          repository.listPatients(),
        ]);
        return sendHtml(res, 200, renderDistrictView({ session: auth.session, aggregates, patients }));
      }

      const visitPatchMatch = pathname.match(/^\/api\/visits\/([^/]+)$/);
      if (method === 'PATCH' && visitPatchMatch) {
        const auth = authorizeRequest(req, ['asha'], { secret: sessionSecret });
        if (!auth.ok) {
          return sendJson(res, auth.statusCode, { error: auth.reason });
        }
        if (!repository) {
          return sendJson(res, 503, { error: 'Database repository is not configured.' });
        }

        const patientId = decodeURIComponent(visitPatchMatch[1]);
        const body = await readJsonBody(req);
        const nextStatus = typeof body.status === 'string' ? body.status.trim().toLowerCase() : '';
        if (!VALID_VISIT_STATUSES.includes(nextStatus)) {
          return sendJson(res, 400, {
            error: `Invalid visit status. Must be one of: ${VALID_VISIT_STATUSES.join(', ')}`,
          });
        }

        const patient = await repository.getPatientById(patientId);
        if (!patient) {
          return sendJson(res, 404, { error: `Patient not found: ${patientId}` });
        }
        if (patient.created_by_asha_id !== auth.session.userId) {
          return sendJson(res, 403, { error: 'Forbidden: ASHA worker can only update visits for assigned patients.' });
        }

        const visit = await repository.updateVisitStatus({
          patientId,
          status: nextStatus,
          ashaId: auth.session.userId,
        });
        if (!visit) {
          return sendJson(res, 404, { error: `Visit not found for patient: ${patientId}` });
        }
        return sendJson(res, 200, { visit });
      }

      if (method === 'GET' && pathname === '/api/referrals') {
        return sendJson(res, 200, { referrals: rankReferrals(referrals) });
      }

      if (method === 'POST' && pathname === '/api/triage') {
        const body = await readJsonBody(req);
        const validation = validateVitals({
          bp: body.bp,
          weight: body.weight ?? body.weight_kg,
          gestational: body.gestational ?? body.gestational_week,
          symptom: body.symptom ?? (Array.isArray(body.symptoms) ? body.symptoms.join(', ') || 'none' : body.symptoms),
        });

        if (!validation.valid) {
          return sendJson(res, 400, {
            error: 'Invalid vitals input',
            errors: validation.errors,
          });
        }

        const triagePayload = normalizeVitalsForTriage(validation.value);
        let triage;
        try {
          triage = await triageFn(triagePayload);
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          const statusCode = /GEMINI_API_KEY/i.test(message) ? 500 : 502;
          return sendJson(res, statusCode, { error: message });
        }

        const session = getSessionFromRequest(req, { secret: sessionSecret });
        const ownerAshaId = session?.role === 'asha'
          ? session.userId
          : (typeof body.created_by_asha_id === 'string' && body.created_by_asha_id.trim()
            ? body.created_by_asha_id.trim()
            : null);

        let savedRecord = null;
        if (repository && ownerAshaId) {
          const patientName = String(body.patient_name ?? '').trim() || `Patient ${validation.value.bp}`;
          savedRecord = await repository.createPatientWithVisit({
            patient_name: patientName,
            vitals: validation.value,
            triage_result: triage,
            created_by_asha_id: ownerAshaId,
          });
        }

        const entry = {
          id: savedRecord?.patient?.id ?? crypto.randomUUID(),
          patient_name: savedRecord?.patient?.patient_name ?? (String(body.patient_name ?? '').trim() || undefined),
          submitted_at: savedRecord?.patient?.created_at ?? new Date().toISOString(),
          status: 'pending',
          vitals: validation.value,
          triage,
        };
        referrals.push(entry);

        return sendJson(res, 200, {
          triage,
          referral: entry,
          saved: savedRecord,
          referrals: rankReferrals(referrals),
        });
      }

      const patchMatch = pathname.match(/^\/api\/referrals\/([^/]+)$/);
      if (method === 'PATCH' && patchMatch) {
        const referralId = decodeURIComponent(patchMatch[1]);
        const body = await readJsonBody(req);
        const nextStatus = typeof body.status === 'string' ? body.status.trim().toLowerCase() : '';

        if (!VALID_REFERRAL_STATUSES.includes(nextStatus)) {
          return sendJson(res, 400, {
            error: `Invalid status. Must be one of: ${VALID_REFERRAL_STATUSES.join(', ')}`,
          });
        }

        const target = referrals.find((entry) => entry.id === referralId);
        if (!target) {
          return sendJson(res, 404, { error: `Referral not found: ${referralId}` });
        }

        target.status = nextStatus;
        return sendJson(res, 200, {
          referral: target,
          referrals: rankReferrals(referrals),
        });
      }

      return sendJson(res, 404, { error: `Not found: ${method} ${pathname}` });
    } catch (err) {
      const statusCode = err?.statusCode ?? 500;
      return sendJson(res, statusCode, {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  const port = Number(process.env.PORT) || 8080;
  const host = '0.0.0.0';
  const repository = createRepository(getPool());
  const server = createAppServer({ repository });
  server.listen(port, host, () => {
    console.log(`MatriRaksha Copilot listening on http://${host}:${port}`);
  });
}
