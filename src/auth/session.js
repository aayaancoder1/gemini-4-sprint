// Minimal role-based session layer (Ponytail rung 3: Node built-in node:crypto ESM).
// shortcut: passwordless users-table dropdown login + HMAC-signed cookie is intentionally minimal
// to gate role access for this sprint demo. This is NOT production authentication (no OAuth/passwords/MFA/revocation).

import crypto from 'node:crypto';

export const VALID_ROLES = Object.freeze(['asha', 'doctor', 'district_head']);
export const SESSION_COOKIE_NAME = 'mr_session';
export const ROLE_HOME_PATH = Object.freeze({
  asha: '/asha',
  doctor: '/doctor',
  district_head: '/district',
});

const DEFAULT_MAX_AGE_SECONDS = 28800; // 8 hours

// shortcut: process-local ephemeral fallback secret when SESSION_SECRET is unset (invalidates cookies on restart).
// Set SESSION_SECRET in production/Cloud Run for persistent signing across instances.
let fallbackSecret = null;

export function getSessionSecret() {
  const configured = typeof process.env.SESSION_SECRET === 'string' ? process.env.SESSION_SECRET.trim() : '';
  if (configured) return configured;
  if (!fallbackSecret) {
    fallbackSecret = crypto.randomBytes(32).toString('hex');
  }
  return fallbackSecret;
}

function hmacSign(payloadB64, secret) {
  return crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

function normalizeUserPayload(input = {}, nowSeconds = Math.floor(Date.now() / 1000)) {
  const userId = String(input.userId ?? input.id ?? '').trim();
  const name = String(input.name ?? '').trim();
  const role = String(input.role ?? '').trim().toLowerCase();

  if (!userId) throw new Error('Session userId is required.');
  if (!name) throw new Error('Session name is required.');
  if (!VALID_ROLES.includes(role)) {
    throw new Error(`Invalid session role "${role}". Expected one of: ${VALID_ROLES.join(', ')}.`);
  }

  const iat = Number.isInteger(input.iat) ? input.iat : nowSeconds;
  const exp = Number.isInteger(input.exp) ? input.exp : iat + DEFAULT_MAX_AGE_SECONDS;
  return { userId, name, role, iat, exp };
}

export function signSessionToken(payload, secret = getSessionSecret()) {
  if (!secret || typeof secret !== 'string') {
    throw new Error('A non-empty session signing secret is required.');
  }
  const normalized = normalizeUserPayload(payload);
  const payloadB64 = Buffer.from(JSON.stringify(normalized), 'utf8').toString('base64url');
  const signatureB64 = hmacSign(payloadB64, secret);
  return `${payloadB64}.${signatureB64}`;
}

export function verifySessionToken(token, secret = getSessionSecret()) {
  if (typeof token !== 'string' || !token || typeof secret !== 'string' || !secret) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, signatureB64] = parts;
  if (!payloadB64 || !signatureB64) return null;

  const expectedSig = hmacSign(payloadB64, secret);
  const sigBuf = Buffer.from(signatureB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') return null;

  const userId = typeof parsed.userId === 'string' ? parsed.userId.trim() : '';
  const name = typeof parsed.name === 'string' ? parsed.name.trim() : '';
  const role = typeof parsed.role === 'string' ? parsed.role.trim().toLowerCase() : '';
  const exp = Number(parsed.exp);
  const nowSeconds = Math.floor(Date.now() / 1000);

  if (!userId || !name || !VALID_ROLES.includes(role)) return null;
  if (!Number.isFinite(exp) || exp <= nowSeconds) return null;

  return { userId, name, role };
}

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader.trim()) {
    return cookies;
  }

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }
  return cookies;
}

export function createSessionCookie(
  user,
  { secret = getSessionSecret(), maxAgeSeconds = DEFAULT_MAX_AGE_SECONDS, secure = false } = {}
) {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const ttl = Number.isInteger(maxAgeSeconds) && maxAgeSeconds > 0 ? maxAgeSeconds : DEFAULT_MAX_AGE_SECONDS;
  const token = signSessionToken(
    {
      userId: user?.userId ?? user?.id,
      name: user?.name,
      role: user?.role,
      iat: nowSeconds,
      exp: nowSeconds + ttl,
    },
    secret
  );

  const attributes = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${ttl}`,
  ];
  if (secure) attributes.push('Secure');
  return attributes.join('; ');
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

export function getSessionFromRequest(req, { secret = getSessionSecret() } = {}) {
  const cookieHeader = req?.headers?.cookie ?? '';
  const cookies = parseCookies(cookieHeader);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;
  return verifySessionToken(token, secret);
}

export function authorizeRequest(req, allowedRoles, { secret = getSessionSecret() } = {}) {
  const session = getSessionFromRequest(req, { secret });
  if (!session) {
    return {
      ok: false,
      statusCode: 401,
      reason: 'Authentication required',
      redirectTo: '/login',
    };
  }

  const allowed = Array.isArray(allowedRoles) ? allowedRoles : [];
  if (!allowed.includes(session.role)) {
    return {
      ok: false,
      statusCode: 403,
      reason: `Forbidden for role ${session.role}`,
      session,
    };
  }

  return { ok: true, session };
}
