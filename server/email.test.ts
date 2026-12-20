import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import test from 'node:test';
import assert from 'node:assert/strict';
import { attachJsonErrorHandler, createApiApp, type AppRuntimeOptions } from './app';
import { DipaliStore } from './store';
import {
  getEmailProvider,
  isEmailConfigured,
  readResendConfig,
  scrubSecrets,
  sendEnquiryEmail,
} from './emailService';
import { buildEnquiryEmailPayload } from '../src/shared/domainLogic';

// A fake key that only LOOKS like a Resend key. Every email service call below is mocked - nothing touches the network.
const FAKE_KEY = 're_TESTONLY_fake_key_1234567890';
const resendEnv = {
  EMAIL_PROVIDER: 'resend',
  RESEND_API_KEY: FAKE_KEY,
  RESEND_FROM_EMAIL: 'notifications@mail.example.test',
  ENQUIRY_RECEIVER_EMAIL: 'owner@example.test',
} as unknown as NodeJS.ProcessEnv;

const payload = buildEnquiryEmailPayload({
  name: 'Riya Gupta',
  phone: '9876543210',
  email: 'riya@example.com',
  subject: 'Display enquiry',
  message: 'Cracked screen <script>alert(1)</script>',
  referenceId: 'enq-abcd1234',
});

type Call = { url: string; init: RequestInit };
function mockFetch(handler: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    const call = { url: String(url), init };
    calls.push(call);
    return handler(call);
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}
const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

test('resend: accepted request goes to the HTTPS API with the right sender, recipient, subject, body and idempotency key', async () => {
  const m = mockFetch(() => json(200, { id: 'msg_123' }));
  const out = await sendEnquiryEmail(payload, resendEnv, { fetchImpl: m.fetchImpl, idempotencyKey: 'dipali-enquiry-enq-abcd1234' });
  assert.deepEqual(out, { ok: true, messageId: 'msg_123' });
  assert.equal(m.calls.length, 1);
  assert.equal(m.calls[0].url, 'https://api.resend.com/emails');
  const headers = m.calls[0].init.headers as Record<string, string>;
  assert.equal(headers.Authorization, `Bearer ${FAKE_KEY}`);
  assert.equal(headers['Idempotency-Key'], 'dipali-enquiry-enq-abcd1234');
  const body = JSON.parse(String(m.calls[0].init.body));
  assert.match(body.from, /<notifications@mail\.example\.test>$/);
  assert.deepEqual(body.to, ['owner@example.test']);
  assert.deepEqual(body.reply_to, ['riya@example.com']);
  assert.equal(body.subject, payload.subject);
  assert.ok(body.subject.includes('Ref enq-abcd1234'));
  assert.ok(body.text.includes('Riya Gupta') && body.text.includes('9876543210'));
  // customer HTML is escaped in the html body
  assert.ok(!body.html.includes('<script>alert(1)</script>'));
  assert.ok(body.html.includes('&lt;script&gt;'));
});

test('resend: recipient and sender can never be changed by customer input (header injection, fake reply-to)', async () => {
  const evil = buildEnquiryEmailPayload({
    name: 'Eve\r\nBcc: attacker@evil.test',
    phone: '9876543210',
    email: 'eve@evil.test\r\nBcc: attacker@evil.test',
    category: 'Repair\r\nTo: attacker@evil.test',
    subject: 'x\r\nBcc: attacker@evil.test',
    message: 'hello',
    referenceId: 'enq-evil0001',
  });
  const m = mockFetch(() => json(200, { id: 'msg_x' }));
  await sendEnquiryEmail(evil, resendEnv, { fetchImpl: m.fetchImpl });
  const body = JSON.parse(String(m.calls[0].init.body));
  assert.deepEqual(body.to, ['owner@example.test']);
  assert.ok(!/[\r\n]/.test(body.subject));
  assert.ok(!body.reply_to || !JSON.stringify(body.reply_to).includes('attacker'));
});

test('resend: invalid API key, forbidden domain, bad request, rate limit, provider error give clear safe reasons', async () => {
  const cases: [number, unknown, RegExp][] = [
    [401, { name: 'invalid_api_key', message: `API key is invalid ${FAKE_KEY}` }, /rejected the API key \(401\)/],
    [403, { name: 'validation_error', message: 'domain is not verified' }, /403.*domain is not verified/],
    [422, { name: 'validation_error', message: 'Invalid `from` field' }, /422/],
    [429, { name: 'rate_limit_exceeded', message: 'Too many requests' }, /rate limit or quota.*429/],
    [500, { name: 'internal_server_error', message: 'oops' }, /service error \(500\)/],
  ];
  for (const [status, body, re] of cases) {
    const m = mockFetch(() => json(status, body, status === 429 ? { 'retry-after': '3' } : {}));
    const out = await sendEnquiryEmail(payload, resendEnv, { fetchImpl: m.fetchImpl });
    assert.equal(out.ok, false);
    if (out.ok) continue;
    assert.equal(out.reason, 'send_failed');
    assert.match(out.detail, re, `status ${status}`);
    assert.ok(!out.detail.includes(FAKE_KEY), 'API key must never appear in failure detail');
    assert.equal(m.calls.length, 1, 'no automatic second attempt / no SMTP fallback');
  }
});

test('resend: a 200 without a message id is NOT treated as success; non-JSON replies are handled', async () => {
  const m1 = mockFetch(() => json(200, {}));
  const a = await sendEnquiryEmail(payload, resendEnv, { fetchImpl: m1.fetchImpl });
  assert.equal(a.ok, false);
  const m2 = mockFetch(() => new Response('<html>Bad gateway</html>', { status: 502 }));
  const b = await sendEnquiryEmail(payload, resendEnv, { fetchImpl: m2.fetchImpl });
  assert.equal(b.ok, false);
  if (!b.ok) assert.match(b.detail, /502/);
});

test('resend: network failure and timeout return a failure (never throw) and never leak the key', async () => {
  const net = mockFetch(() => {
    throw new TypeError(`fetch failed for ${FAKE_KEY}`);
  });
  const a = await sendEnquiryEmail(payload, resendEnv, { fetchImpl: net.fetchImpl });
  assert.equal(a.ok, false);
  if (!a.ok) {
    assert.match(a.detail, /Network error/);
    assert.ok(!a.detail.includes(FAKE_KEY));
  }
  // The request must carry an abort signal (bounded timeout); simulate the abort firing.
  const hang = mockFetch(
    (call) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = call.init.signal as AbortSignal;
        assert.ok(signal, 'a timeout signal must be attached to every request');
        signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
      })
  );
  // Speed up the 10-second timer so the test does not wait.
  const realSetTimeout = globalThis.setTimeout;
  (globalThis as { setTimeout: unknown }).setTimeout = ((fn: () => void, ms?: number, ...rest: unknown[]) =>
    realSetTimeout(fn, ms === 10_000 ? 5 : ms, ...rest)) as typeof setTimeout;
  try {
    const b = await sendEnquiryEmail(payload, resendEnv, { fetchImpl: hang.fetchImpl });
    assert.equal(b.ok, false);
    if (!b.ok) assert.match(b.detail, /timed out after 10s/);
  } finally {
    globalThis.setTimeout = realSetTimeout;
  }
});

test('configuration: missing/placeholder Resend settings = not_configured, no network call; unknown provider sends nothing; no silent SMTP fallback', async () => {
  const m = mockFetch(() => json(200, { id: 'x' }));
  for (const env of [
    { EMAIL_PROVIDER: 'resend' },
    { EMAIL_PROVIDER: 'resend', RESEND_API_KEY: 'YOUR_RESEND_API_KEY', RESEND_FROM_EMAIL: 'notifications@mail.example.test' },
    { EMAIL_PROVIDER: 'resend', RESEND_API_KEY: FAKE_KEY },
    { EMAIL_PROVIDER: 'resend', RESEND_API_KEY: FAKE_KEY, RESEND_FROM_EMAIL: 'not-an-email' },
    // SMTP creds present, but provider is resend and resend is incomplete => still NOT configured (no fallback)
    { EMAIL_PROVIDER: 'resend', SMTP_USER: 'a@gmail.com', SMTP_APP_PASSWORD: 'dummy-test-value-1' },
  ] as unknown as NodeJS.ProcessEnv[]) {
    assert.equal(isEmailConfigured(env), false);
    const out = await sendEnquiryEmail(payload, env, { fetchImpl: m.fetchImpl });
    assert.equal(out.ok, false);
    if (!out.ok) assert.equal(out.reason, 'not_configured');
  }
  const unknown = { EMAIL_PROVIDER: 'mailgun', RESEND_API_KEY: FAKE_KEY, RESEND_FROM_EMAIL: 'a@b.example.test' } as unknown as NodeJS.ProcessEnv;
  assert.equal(getEmailProvider(unknown), null);
  assert.equal(isEmailConfigured(unknown), false);
  assert.equal(m.calls.length, 0);
  assert.equal(readResendConfig(resendEnv)?.receiver, 'owner@example.test');
  // default receiver stays the validated business address
  assert.equal(readResendConfig({ ...resendEnv, ENQUIRY_RECEIVER_EMAIL: '' } as unknown as NodeJS.ProcessEnv)?.receiver, 'dipalivarjani@gmail.com');
});

test('smtp: stays the default and an explicit legacy provider; its configuration rules are unchanged', async () => {
  assert.equal(getEmailProvider({} as NodeJS.ProcessEnv), 'smtp');
  assert.equal(getEmailProvider({ EMAIL_PROVIDER: 'SMTP' } as unknown as NodeJS.ProcessEnv), 'smtp');
  const good = { EMAIL_PROVIDER: 'smtp', SMTP_USER: 'shop@gmail.com', SMTP_APP_PASSWORD: 'dummy-test-value-1' } as unknown as NodeJS.ProcessEnv;
  assert.equal(isEmailConfigured(good), true);
  assert.equal(isEmailConfigured({ SMTP_USER: 'shop@gmail.com', SMTP_APP_PASSWORD: 'YOUR_GMAIL_APP_PASSWORD' } as unknown as NodeJS.ProcessEnv), false);
  const m = mockFetch(() => json(200, { id: 'x' }));
  const out = await sendEnquiryEmail(payload, { EMAIL_PROVIDER: 'smtp' } as unknown as NodeJS.ProcessEnv, { fetchImpl: m.fetchImpl });
  assert.equal(out.ok, false);
  if (!out.ok) assert.equal(out.reason, 'not_configured');
  assert.equal(m.calls.length, 0, 'SMTP provider must never call the Resend API');
});

test('scrubSecrets removes key-looking text', () => {
  assert.ok(!scrubSecrets(`bad key ${FAKE_KEY} here`).includes(FAKE_KEY));
  assert.ok(!scrubSecrets('custom-secret-value in text', ['custom-secret-value']).includes('custom-secret-value'));
});

// ---------- App-level behaviour (persistence, status tracking, retry, duplicates, admin resend) ----------

function startServer(options: AppRuntimeOptions) {
  const store = new DipaliStore(null);
  const app = createApiApp(store, options);
  attachJsonErrorHandler(app);
  const server = http.createServer(app);
  return new Promise<{ baseUrl: string; store: DipaliStore; app: ReturnType<typeof createApiApp>; close: () => Promise<void> }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`,
        store,
        app,
        close: () => new Promise<void>((r) => server.close(() => r())),
      });
    });
  });
}

const enquiryBody = {
  name: 'Riya Gupta',
  phone: '9876543210',
  email: 'riya@example.com',
  category: 'Mobile Repair Enquiry',
  subject: 'Display enquiry',
  message: 'Cracked screen, would like to visit shop today.',
};
const postEnquiry = (baseUrl: string, body: unknown = enquiryBody) =>
  fetch(`${baseUrl}/api/enquiries`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('enquiry is saved even when Resend fails; retry sweep and admin resend recover it; delivered enquiries are never re-sent', async () => {
  let mode: 'fail' | 'timeout' | 'ok' = 'fail';
  const m = mockFetch(() => {
    if (mode === 'fail') return json(401, { message: 'invalid' });
    if (mode === 'timeout') throw new TypeError('fetch failed');
    return json(200, { id: 'msg_ok' });
  });
  const srv = await startServer({
    adminPasscode: 'LongEnoughPasscode#1',
    emailConfiguredOverride: true,
    emailSender: (p, o) => sendEnquiryEmail(p, resendEnv, { ...o, fetchImpl: m.fetchImpl }),
  });
  try {
    const res = await postEnquiry(srv.baseUrl);
    assert.equal(res.status, 201);
    const data = (await res.json()) as { emailDelivered: boolean; referenceId: string };
    assert.equal(data.emailDelivered, false);
    const saved = srv.store.getAllEnquiries();
    assert.equal(saved.length, 1, 'enquiry must be persisted although email failed');
    assert.equal(saved[0].emailStatus, 'failed');
    assert.equal(saved[0].emailAttempts, 1);
    assert.match(saved[0].emailError ?? '', /rejected the API key/);
    assert.ok(!JSON.stringify(saved).includes(FAKE_KEY));

    // network failure on the second attempt (via sweep) is also tracked, enquiry still safe
    mode = 'timeout';
    saved[0].emailLastAttemptAt = new Date(Date.now() - 10 * 60_000).toISOString();
    const sweep = (srv.app.locals as { retryEnquiryEmails: () => Promise<number> }).retryEnquiryEmails;
    assert.equal(await sweep(), 0);
    assert.equal(srv.store.getAllEnquiries()[0].emailAttempts, 2);

    // admin resend (authenticated + CSRF-protected endpoint)
    const login = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'LongEnoughPasscode#1' }),
    });
    const cookie = login.headers.get('set-cookie')?.split(';')[0] || '';
    const id = saved[0].id;
    const anon = await fetch(`${srv.baseUrl}/api/admin/enquiries/${id}/resend-email`, { method: 'POST' });
    assert.equal(anon.status, 401);
    const noCsrf = await fetch(`${srv.baseUrl}/api/admin/enquiries/${id}/resend-email`, { method: 'POST', headers: { Cookie: cookie } });
    assert.equal(noCsrf.status, 403, 'resend needs the CSRF header');
    mode = 'ok';
    const resend = await fetch(`${srv.baseUrl}/api/admin/enquiries/${id}/resend-email`, { method: 'POST', headers: { Cookie: cookie, 'X-Requested-With': 'DipaliAdmin' } });
    assert.equal(resend.status, 200);
    const rj = (await resend.json()) as { delivered: boolean; enquiry: { emailStatus: string } };
    assert.equal(rj.delivered, true);
    assert.equal(rj.enquiry.emailStatus, 'sent');

    // duplicate prevention: a second resend click / sweep does not call Resend again
    const callsBefore = m.calls.length;
    const again = await fetch(`${srv.baseUrl}/api/admin/enquiries/${id}/resend-email`, { method: 'POST', headers: { Cookie: cookie, 'X-Requested-With': 'DipaliAdmin' } });
    assert.equal(((await again.json()) as { delivered: boolean }).delivered, true);
    assert.equal(await sweep(), 0);
    assert.equal(m.calls.length, callsBefore, 'no second API call after success');

    // every attempt for this enquiry used the SAME idempotency key (safe against "timed out but actually sent")
    const keys = new Set(m.calls.map((c) => (c.init.headers as Record<string, string>)['Idempotency-Key']));
    assert.deepEqual([...keys], [`dipali-enquiry-${id}`]);
  } finally {
    await srv.close();
  }
});

test('concurrent submissions of one enquiry never send two alerts at once (in-flight guard)', async () => {
  let release: (r: Response) => void = () => undefined;
  const m = mockFetch(() => new Promise<Response>((resolve) => (release = resolve)));
  const srv = await startServer({
    emailConfiguredOverride: true,
    emailSender: (p, o) => sendEnquiryEmail(p, resendEnv, { ...o, fetchImpl: m.fetchImpl }),
    adminPasscode: 'LongEnoughPasscode#1',
  });
  try {
    const first = postEnquiry(srv.baseUrl);
    await new Promise((r) => setTimeout(r, 100));
    const id = srv.store.getAllEnquiries()[0].id;
    const login = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'LongEnoughPasscode#1' }),
    });
    const cookie = login.headers.get('set-cookie')?.split(';')[0] || '';
    const second = fetch(`${srv.baseUrl}/api/admin/enquiries/${id}/resend-email`, { method: 'POST', headers: { Cookie: cookie, 'X-Requested-With': 'DipaliAdmin' } });
    await new Promise((r) => setTimeout(r, 100));
    release(json(200, { id: 'msg_1' }));
    await Promise.all([first, second]);
    assert.equal(m.calls.length, 1);
    assert.equal(srv.store.getAllEnquiries()[0].emailStatus, 'sent');
  } finally {
    await srv.close();
  }
});

test('public config reports email readiness without leaking any secret', async () => {
  const srv = await startServer({ emailConfiguredOverride: true });
  try {
    const text = await (await fetch(`${srv.baseUrl}/api/config/public`)).text();
    assert.ok(text.includes('emailEnquiryConfigured'));
    assert.ok(!text.includes(FAKE_KEY) && !/re_[A-Za-z0-9_]{12,}/.test(text));
  } finally {
    await srv.close();
  }
});

test('secret hygiene: the key is read only on the server; no VITE_ secret; .env.example holds placeholders only', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const walk = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  for (const f of walk(path.join(root, 'src')).filter((f) => /\.(ts|tsx)$/.test(f))) {
    const src = fs.readFileSync(f, 'utf8');
    assert.ok(!/RESEND_API_KEY|process\.env/.test(src), `${f} must not reference server secrets`);
  }
  const viteCfg = fs.readFileSync(path.join(root, 'vite.config.ts'), 'utf8');
  assert.ok(!/RESEND|define\s*:/.test(viteCfg), 'vite config must not inject secrets into the browser bundle');
  const example = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
  assert.ok(example.includes('RESEND_API_KEY'));
  assert.ok(!/VITE_[A-Z_]*(RESEND|SMTP|KEY|SECRET)/.test(example));
  assert.ok(!/re_[A-Za-z0-9_]{16,}/.test(example), '.env.example must contain placeholders only');
});
