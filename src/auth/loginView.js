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
  <style>
    :root { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #16202a; background: #f4f7fa; }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; }
    .login-page { width: 100%; max-width: 460px; background: #fff; border: 1px solid #dbe2ea; border-radius: 14px; padding: 28px; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06); }
    .login-page h1 { margin: 0 0 8px; font-size: 1.6rem; color: #0f172a; }
    .demo-notice { margin: 0 0 18px; padding: 10px 12px; border-radius: 8px; background: #f0fdfa; border: 1px solid #99f6e4; color: #115e59; font-size: 0.88rem; line-height: 1.45; }
    .session-banner { margin-bottom: 16px; padding: 12px; border-radius: 8px; background: #eff6ff; border: 1px solid #bfdbfe; color: #1e3a8a; font-size: 0.9rem; display: flex; flex-direction: column; gap: 8px; }
    .session-banner a { color: #0f766e; font-weight: 600; }
    .logout-form { margin: 0; }
    .login-error { margin-bottom: 16px; padding: 10px 12px; border-radius: 8px; background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; font-size: 0.9rem; }
    .empty-users { color: #64748b; font-style: italic; }
    .login-form { display: flex; flex-direction: column; gap: 12px; }
    .login-form label { font-weight: 600; font-size: 0.92rem; color: #1e293b; }
    .login-form select { padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font: inherit; background: #fff; }
    .login-form button[type="submit"] { padding: 11px 16px; border: 0; border-radius: 8px; background: #0f766e; color: #fff; font-weight: 600; font-size: 0.95rem; cursor: pointer; }
    .login-form button[type="submit"]:hover:not(:disabled) { background: #115e59; }
    .login-form button:disabled, .login-form select:disabled { opacity: 0.6; cursor: not-allowed; }
    .btn-secondary { padding: 6px 12px; border: 1px solid #cbd5e1; border-radius: 6px; background: #fff; color: #0f172a; font-weight: 600; font-size: 0.85rem; cursor: pointer; }
  </style>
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
