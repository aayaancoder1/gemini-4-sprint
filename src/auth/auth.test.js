import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  VALID_ROLES,
  SESSION_COOKIE_NAME,
  ROLE_HOME_PATH,
  getSessionSecret,
  signSessionToken,
  verifySessionToken,
  parseCookies,
  createSessionCookie,
  clearSessionCookie,
  getSessionFromRequest,
  authorizeRequest,
} from './session.js';
import { renderLoginPage } from './loginView.js';

const TEST_SECRET = 'unit-test-hmac-secret-not-for-prod';

describe('session token signing & verification', () => {
  it('exposes expected role constants and home paths', () => {
    assert.deepEqual(VALID_ROLES, ['asha', 'doctor', 'district_head']);
    assert.equal(SESSION_COOKIE_NAME, 'mr_session');
    assert.deepEqual(ROLE_HOME_PATH, {
      asha: '/asha',
      doctor: '/doctor',
      district_head: '/district',
    });
    assert.ok(getSessionSecret().length > 0);
  });

  it('signs and verifies a valid session token roundtrip', () => {
    const now = Math.floor(Date.now() / 1000);
    const token = signSessionToken(
      { userId: 'asha-anita', name: 'Anita Devi', role: 'asha', iat: now, exp: now + 3600 },
      TEST_SECRET
    );

    const session = verifySessionToken(token, TEST_SECRET);
    assert.deepEqual(session, { userId: 'asha-anita', name: 'Anita Devi', role: 'asha' });
  });

  it('rejects tampered payload, tampered signature, and wrong secret', () => {
    const now = Math.floor(Date.now() / 1000);
    const token = signSessionToken(
      { userId: 'asha-anita', name: 'Anita Devi', role: 'asha', iat: now, exp: now + 3600 },
      TEST_SECRET
    );
    const [payloadB64, sigB64] = token.split('.');

    const escalatedPayload = Buffer.from(
      JSON.stringify({ userId: 'asha-anita', name: 'Anita Devi', role: 'district_head', iat: now, exp: now + 3600 }),
      'utf8'
    ).toString('base64url');

    assert.equal(verifySessionToken(`${escalatedPayload}.${sigB64}`, TEST_SECRET), null);
    assert.equal(verifySessionToken(`${payloadB64}.${sigB64}x`, TEST_SECRET), null);
    assert.equal(verifySessionToken(token, 'different-secret'), null);
    assert.equal(verifySessionToken('malformed-token', TEST_SECRET), null);
  });

  it('rejects expired tokens and invalid roles', () => {
    const past = Math.floor(Date.now() / 1000) - 60;
    const expired = signSessionToken(
      { userId: 'doc-sharma', name: 'Dr. Sharma', role: 'doctor', iat: past - 60, exp: past },
      TEST_SECRET
    );
    assert.equal(verifySessionToken(expired, TEST_SECRET), null);

    assert.throws(
      () => signSessionToken({ userId: 'u1', name: 'Bad Role', role: 'admin' }, TEST_SECRET),
      /Invalid session role/
    );
  });
});

describe('cookies & request authorization', () => {
  it('parses cookie headers safely', () => {
    const cookies = parseCookies(`foo=bar; ${SESSION_COOKIE_NAME}=abc.def; encoded=hello%20world`);
    assert.equal(cookies.foo, 'bar');
    assert.equal(cookies[SESSION_COOKIE_NAME], 'abc.def');
    assert.equal(cookies.encoded, 'hello world');
    assert.deepEqual(parseCookies(''), {});
  });

  it('creates HttpOnly SameSite=Lax session cookie and clears it', () => {
    const setCookie = createSessionCookie(
      { id: 'dh-patel', name: 'Dr. Patel', role: 'district_head' },
      { secret: TEST_SECRET, maxAgeSeconds: 1800, secure: true }
    );

    assert.match(setCookie, new RegExp(`^${SESSION_COOKIE_NAME}=`));
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Lax/);
    assert.match(setCookie, /Path=\//);
    assert.match(setCookie, /Max-Age=1800/);
    assert.match(setCookie, /Secure/);

    const cookiePair = setCookie.split(';')[0];
    const req = { headers: { cookie: cookiePair } };
    assert.deepEqual(getSessionFromRequest(req, { secret: TEST_SECRET }), {
      userId: 'dh-patel',
      name: 'Dr. Patel',
      role: 'district_head',
    });

    const cleared = clearSessionCookie();
    assert.match(cleared, new RegExp(`^${SESSION_COOKIE_NAME}=;`));
    assert.match(cleared, /Max-Age=0/);
    assert.match(cleared, /HttpOnly/);
  });

  it('authorizes matching roles, returns 401 when unauthenticated, and 403 for wrong role', () => {
    const unauth = authorizeRequest({ headers: {} }, ['district_head'], { secret: TEST_SECRET });
    assert.equal(unauth.ok, false);
    assert.equal(unauth.statusCode, 401);
    assert.equal(unauth.redirectTo, '/login');

    const ashaCookie = createSessionCookie(
      { id: 'asha-anita', name: 'Anita Devi', role: 'asha' },
      { secret: TEST_SECRET }
    ).split(';')[0];
    const ashaReq = { headers: { cookie: ashaCookie } };

    const forbidden = authorizeRequest(ashaReq, ['district_head'], { secret: TEST_SECRET });
    assert.equal(forbidden.ok, false);
    assert.equal(forbidden.statusCode, 403);
    assert.match(forbidden.reason, /asha/);

    const allowed = authorizeRequest(ashaReq, ['asha', 'doctor'], { secret: TEST_SECRET });
    assert.equal(allowed.ok, true);
    assert.equal(allowed.session.userId, 'asha-anita');
  });
});

describe('renderLoginPage', () => {
  it('renders users dropdown with no password field and minimal-auth notice', () => {
    const html = renderLoginPage({
      users: [
        { id: 'asha-anita', name: 'Anita Devi', role: 'asha' },
        { id: 'doc-sharma', name: 'Dr. Sharma', role: 'doctor' },
      ],
    });

    assert.match(html, /<form method="POST" action="\/login"/);
    assert.match(html, /<select id="user_id" name="user_id" required>/);
    assert.match(html, /<option value="asha-anita">Anita Devi — ASHA Worker<\/option>/);
    assert.match(html, /<option value="doc-sharma">Dr\. Sharma — Doctor<\/option>/);
    assert.doesNotMatch(html, /type="password"/i);
    assert.match(html, /not production authentication/i);
  });

  it('escapes untrusted HTML in user names, error messages, and active session', () => {
    const html = renderLoginPage({
      users: [{ id: 'u"><script>', name: '<img src=x onerror=alert(1)>', role: 'asha' }],
      error: '<script>evil()</script>',
      currentSession: { userId: 'u"><script>', name: '<b>Bob</b>', role: 'asha' },
    });

    assert.doesNotMatch(html, /<script>/);
    assert.doesNotMatch(html, /<img /);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.match(html, /&lt;script&gt;evil\(\)&lt;\/script&gt;/);
    assert.match(html, /&lt;b&gt;Bob&lt;\/b&gt;/);
  });
});
