// Server-rendered role switcher login view (Ponytail rung 3: plain HTML/JS ESM).
// shortcut: dropdown-only demo sign-in with no password field — NOT production authentication.

import { ROLE_HOME_PATH } from './session.js';
import { FONT_LINK_TAGS, ICONS } from '../styles/designSystem.js';

const HTML_ESCAPES = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

const ROLE_LABELS = Object.freeze({
  asha: 'ASHA Worker',
  doctor: 'Doctor',
  district_head: 'District Head',
});

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

function formatRoleLabel(role) {
  const key = typeof role === 'string' ? role.trim().toLowerCase() : '';
  return ROLE_LABELS[key] ?? role ?? 'Unknown role';
}

export function renderLoginPage({ users = [], error = null, currentSession = null } = {}) {
  const safeUsers = Array.isArray(users) ? users.filter((u) => u && u.id && u.name && u.role) : [];

  const optionsHtml = safeUsers
    .map((user) => {
      const id = escapeHtml(user.id);
      const name = escapeHtml(user.name);
      const roleLabel = escapeHtml(formatRoleLabel(user.role));
      const selected = currentSession?.userId === user.id ? ' selected' : '';
      return `          <option value="${id}"${selected}>${name} — ${roleLabel}</option>`;
    })
    .join('\n');

  const quickPickHtml = safeUsers.length > 0
    ? `      <div class="quick-picks">
        <span class="meta-note"><strong>Quick switch:</strong> jump directly into a seeded role</span>
        <div class="quick-pick-grid">
          ${safeUsers.map((user) => `<form method="POST" action="/login" style="margin:0;"><input type="hidden" name="user_id" value="${escapeHtml(user.id)}" /><button type="submit" class="btn btn-sm">${escapeHtml(user.name)} <span class="meta-note">(${escapeHtml(formatRoleLabel(user.role))})</span></button></form>`).join('\n          ')}
        </div>
      </div>`
    : '';

  const errorBanner = error
    ? `      <div class="login-error" role="alert">${ICONS.alert} ${escapeHtml(error)}</div>\n`
    : '';

  const currentHome = currentSession?.role ? ROLE_HOME_PATH[currentSession.role] ?? '/' : '/';
  const sessionBanner = currentSession
    ? `      <div class="session-banner" role="status">
        <div>Signed in as <strong>${escapeHtml(currentSession.name)}</strong> <span class="role-chip">${escapeHtml(formatRoleLabel(currentSession.role))}</span></div>
        <div class="row-actions">
          <a class="btn btn-sm btn-primary" href="${escapeHtml(currentHome)}">Continue to workspace</a>
          <form method="POST" action="/logout" class="logout-form" style="margin:0;">
            <button type="submit" class="btn btn-sm btn-secondary">Sign out</button>
          </form>
        </div>
      </div>\n`
    : '';

  const emptyState =
    safeUsers.length === 0
      ? `      <p class="empty-users meta-note" role="status">No users are currently available. Seed the database and refresh.</p>\n`
      : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Sign in — MatriRaksha Copilot</title>
  ${FONT_LINK_TAGS}
  <link rel="stylesheet" href="/assets/design-system.css" />
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to sign in</a>
  <div class="login-shell">
    <div class="login-layout">
      <aside class="login-aside" aria-label="Platform roles overview">
        <a href="/" class="brand-lockup" style="padding:0;">
          <span class="brand-mark">${ICONS.brand}</span>
          <span>
            <span class="brand-name">MatriRaksha Copilot</span>
            <span class="brand-sub">Maternal Clinical Triage Platform</span>
          </span>
        </a>
        <div>
          <h1>Role-scoped clinical workspaces</h1>
          <p>Live Gemini triage grounded in WHO, ACOG, and IOM maternal guidelines, backed by PostgreSQL visit tracking.</p>
        </div>
        <div class="role-list" style="padding:12px;">
          <div class="role-item">
            <span class="role-icon-box">${ICONS.user}</span>
            <div>
              <strong>ASHA Field Worker</strong>
              <span>Register vitals, run live triage, and track home visits for assigned mothers.</span>
            </div>
          </div>
          <div class="role-item">
            <span class="role-icon-box">${ICONS.stethoscope}</span>
            <div>
              <strong>Escalation Doctor</strong>
              <span>Review CRITICAL, HIGH, and MODERATE referrals across ASHAs by urgency.</span>
            </div>
          </div>
          <div class="role-item">
            <span class="role-icon-box">${ICONS.building}</span>
            <div>
              <strong>District Health Officer</strong>
              <span>Monitor district-wide risk mix, ASHA workload, and visit completion rates.</span>
            </div>
          </div>
        </div>
        <div style="margin-top:auto;">
          <a href="/" class="btn btn-sm">${ICONS.activity} Open Quick Triage Desk</a>
        </div>
      </aside>

      <main id="main-content" class="login-page">
        <div>
          <h2>Sign in to workspace</h2>
          <p class="panel-note">Choose a seeded clinical profile to open your role-gated view.</p>
        </div>
        <p class="demo-notice"><strong>Sprint demo role switcher:</strong> select a user profile to continue. Minimal passwordless login (not production authentication).</p>
${sessionBanner}${errorBanner}${emptyState}        <form method="POST" action="/login" class="login-form">
          <label for="user_id">Select user account</label>
          <select id="user_id" name="user_id" required${safeUsers.length === 0 ? ' disabled' : ''}>
            <option value="" disabled${currentSession ? '' : ' selected'}>Choose a user...</option>
${optionsHtml}
          </select>
          <button type="submit"${safeUsers.length === 0 ? ' disabled' : ''}>Sign in</button>
        </form>
${quickPickHtml}
      </main>
    </div>
  </div>
</body>
</html>`;
}
