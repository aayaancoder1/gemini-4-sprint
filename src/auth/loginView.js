// Server-rendered role switcher login view (Ponytail rung 3: plain HTML/JS ESM).
// shortcut: dropdown-only demo sign-in with no password field — NOT production authentication.

import { ROLE_HOME_PATH } from './session.js';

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
      return `        <option value="${id}"${selected}>${name} — ${roleLabel}</option>`;
    })
    .join('\n');

  const errorBanner = error
    ? `    <div class="login-error" role="alert">${escapeHtml(error)}</div>\n`
    : '';

  const currentHome = currentSession?.role ? ROLE_HOME_PATH[currentSession.role] ?? '/' : '/';
  const sessionBanner = currentSession
    ? `    <div class="session-banner" role="status">
      Signed in as <strong>${escapeHtml(currentSession.name)}</strong> (${escapeHtml(formatRoleLabel(currentSession.role))}).
      <a href="${escapeHtml(currentHome)}">Continue to workspace</a>
      <form method="POST" action="/logout" class="logout-form">
        <button type="submit" class="btn-secondary">Sign out</button>
      </form>
    </div>\n`
    : '';

  const emptyState =
    safeUsers.length === 0
      ? `    <p class="empty-users" role="status">No users are currently available. Seed the database and refresh.</p>\n`
      : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Sign in — MatriRaksha Copilot</title>
</head>
<body>
  <main class="login-page">
    <h1>MatriRaksha Copilot</h1>
    <p class="demo-notice"><strong>Sprint demo role switcher:</strong> select a user profile to continue. Minimal passwordless login (not production authentication).</p>
${sessionBanner}${errorBanner}${emptyState}    <form method="POST" action="/login" class="login-form">
      <label for="user_id">Select user account</label>
      <select id="user_id" name="user_id" required${safeUsers.length === 0 ? ' disabled' : ''}>
        <option value="" disabled${currentSession ? '' : ' selected'}>Choose a user...</option>
${optionsHtml}
      </select>
      <button type="submit"${safeUsers.length === 0 ? ' disabled' : ''}>Sign in</button>
    </form>
  </main>
</body>
</html>`;
}
