import http from 'node:http';
import test from 'node:test';
import assert from 'node:assert/strict';
import { attachJsonErrorHandler, createApiApp, type AppRuntimeOptions } from './app';
import { DipaliStore } from './store';
import {
  enquirySavedWithoutEmailMessage,
  ENQUIRY_SUCCESS_MESSAGE,
  type EnquiryEmailPayload,
} from '../src/shared/domainLogic';

function startTestServer(options: AppRuntimeOptions = {}) {
  const store = new DipaliStore(null);
  const app = createApiApp(store, options);
  attachJsonErrorHandler(app);
  const server = http.createServer(app);
  return new Promise<{ baseUrl: string; store: DipaliStore; app: ReturnType<typeof createApiApp>; close: () => Promise<void> }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        store,
        app,
        close: () =>
          new Promise<void>((res) => {
            server.close(() => res());
          }),
      });
    });
  });
}

test('health, public catalog without prices, JSON 400 malformed body, 404 removed routes, and assistant fallbacks', async () => {
  const srv = await startTestServer({ geminiApiKey: '' });
  try {
    const health = await fetch(`${srv.baseUrl}/health`);
    assert.equal(health.status, 200);
    const healthJson = (await health.json()) as { status: string };
    assert.equal(healthJson.status, 'ok');

    const cfg = await fetch(`${srv.baseUrl}/api/config/public`);
    assert.equal(cfg.status, 200);
    const cfgJson = (await cfg.json()) as {
      demonstrationMode: boolean;
      integrations: { whatsappConfigured: boolean; emailEnquiryConfigured?: boolean };
      settings: { phone: string; email: string; address: string; whatsappNumber: string };
    };
    assert.equal(cfgJson.demonstrationMode, false);
    assert.equal(cfgJson.integrations.whatsappConfigured, false);
    assert.equal(cfgJson.settings.phone, '+91 7378158386');
    assert.equal(cfgJson.settings.email, 'dipalivarjani@gmail.com');
    assert.equal(
      cfgJson.settings.address,
      '66/104, Dipali Telecom, Sheopur Road, Near Delonix School'
    );
    assert.equal(cfgJson.settings.whatsappNumber, '');

    // Public catalog strips prices and repair pricing matrix
    const catRes = await fetch(`${srv.baseUrl}/api/catalog`);
    assert.equal(catRes.status, 200);
    const catJson = (await catRes.json()) as {
      products: { price: number; originalPrice: number | null }[];
      pricing?: unknown;
    };
    assert.equal(catJson.pricing, undefined);
    assert.ok(catJson.products.length > 0);
    for (const p of catJson.products) {
      assert.equal(p.price, 0);
      assert.equal(p.originalPrice, null);
    }

    // Removed e-commerce & booking public API routes return 404
    for (const removedRoute of ['/api/bookings', '/api/bookings/track', '/api/bookings/quote-response', '/api/orders']) {
      const res = await fetch(`${srv.baseUrl}${removedRoute}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      assert.equal(res.status, 404);
    }

    // Malformed JSON returns 400
    const malformed = await fetch(`${srv.baseUrl}/api/enquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"bad": json',
    });
    assert.equal(malformed.status, 400);
    const malJson = (await malformed.json()) as { error: string };
    assert.equal(malJson.error, 'Malformed JSON request body.');

    // Assistant without Gemini key answers known FAQ topics grounded to valid routes
    const assistant = await fetch(`${srv.baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'My screen cracked' }),
    });
    assert.equal(assistant.status, 200);
    const assistJson = (await assistant.json()) as {
      mode: string;
      reply: string;
      suggestedRoute?: string;
    };
    assert.equal(assistJson.mode, 'faq-fallback');
    assert.equal(assistJson.suggestedRoute, '/repair');
    assert.ok(!assistJson.reply.includes('₹'));

    // Assistant pricing question clarifies no online prices and routes to /contact
    const priceQ = await fetch(`${srv.baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'How much does a battery cost?' }),
    });
    assert.equal(priceQ.status, 200);
    const priceJson = (await priceQ.json()) as {
      mode: string;
      reply: string;
      suggestedRoute?: string;
    };
    assert.equal(priceJson.mode, 'faq-fallback');
    assert.equal(priceJson.suggestedRoute, '/contact');
    assert.ok(priceJson.reply.includes('+91 7378158386'));

    // Unmatched query without Gemini key returns honest unavailable fallback
    const unmatched = await fetch(`${srv.baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Can you explain quantum processor lithography?' }),
    });
    assert.equal(unmatched.status, 200);
    const unmatchedJson = (await unmatched.json()) as {
      mode: string;
      reply: string;
      suggestedRoute?: string;
    };
    assert.equal(unmatchedJson.mode, 'unavailable');
    assert.equal(unmatchedJson.suggestedRoute, '/contact');
    assert.ok(unmatchedJson.reply.includes('+91 7378158386'));
  } finally {
    await srv.close();
  }
});

test('contact enquiry: saved first, honest message when email is unconfigured/failing, retry + resend recover, 429 duplicate guard', async () => {
  const validPayload = {
    name: 'Riya Gupta',
    phone: '9876543210',
    email: 'riya@example.com',
    category: 'Mobile Repair Enquiry',
    item: 'Screen Replacement',
    brand: 'Lava',
    model: 'Agni 3 5G',
    subject: 'Display enquiry',
    message: 'Cracked screen, would like to visit shop today.',
  };
  type EnqResponse = { referenceId: string; emailDelivered: boolean; message: string; error?: string };
  const post = (baseUrl: string, body: unknown) =>
    fetch(`${baseUrl}/api/enquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  // 1) SMTP not configured: enquiry is SAVED (never lost), response says email was not delivered, no false "success"
  const unconfiguredSrv = await startTestServer({ emailConfiguredOverride: false });
  try {
    const cfg = (await (await fetch(`${unconfiguredSrv.baseUrl}/api/config/public`)).json()) as {
      integrations: { emailEnquiryConfigured?: boolean };
    };
    assert.equal(cfg.integrations.emailEnquiryConfigured, false);

    const res = await post(unconfiguredSrv.baseUrl, validPayload);
    assert.equal(res.status, 201);
    const data = (await res.json()) as EnqResponse;
    assert.equal(data.emailDelivered, false);
    assert.equal(data.message, enquirySavedWithoutEmailMessage(data.referenceId));
    assert.match(data.message, /could not be delivered/);
    const saved = unconfiguredSrv.store.getAllEnquiries();
    assert.equal(saved.length, 1);
    assert.equal(saved[0].emailStatus, 'pending');
    // public response must not echo customer data back
    assert.equal((data as Record<string, unknown>).enquiry, undefined);
  } finally {
    await unconfiguredSrv.close();
  }

  // 2) SMTP failure: saved, marked failed with a short reason; admin retry sweep delivers it later
  let failNow = true;
  const sent: EnquiryEmailPayload[] = [];
  const flakySrv = await startTestServer({
    emailConfiguredOverride: true,
    emailSender: async (payload) => {
      if (failNow) return { ok: false, reason: 'send_failed', detail: 'Simulated SMTP rejection' };
      sent.push(payload);
      return { ok: true, messageId: 'retry-msg' };
    },
  });
  try {
    const res = await post(flakySrv.baseUrl, validPayload);
    assert.equal(res.status, 201);
    const data = (await res.json()) as EnqResponse;
    assert.equal(data.emailDelivered, false);
    const enq = flakySrv.store.getAllEnquiries()[0];
    assert.equal(enq.emailStatus, 'failed');
    assert.equal(enq.emailAttempts, 1);
    assert.match(enq.emailError ?? '', /Simulated SMTP rejection/);

    failNow = false;
    // too soon after the last attempt => sweep skips it (min gap), so force the gap by back-dating the attempt
    enq.emailLastAttemptAt = new Date(Date.now() - 10 * 60_000).toISOString();
    const sweep = (flakySrv.app.locals as { retryEnquiryEmails: () => Promise<number> }).retryEnquiryEmails;
    assert.equal(await sweep(), 1);
    assert.equal(flakySrv.store.getEnquiryById(enq.id)?.emailStatus, 'sent');
    assert.equal(sent.length, 1);
    assert.ok(sent[0].subject.includes(`Ref ${enq.id}`));
    assert.equal(await sweep(), 0, 'already delivered enquiries are not re-sent');
  } finally {
    await flakySrv.close();
  }

  // 3) Success: 201, saved, email payload has all details + reference ID; duplicate guard; honeypot
  let capturedPayload: EnquiryEmailPayload | null = null;
  const okSrv = await startTestServer({
    emailConfiguredOverride: true,
    emailSender: async (payload) => {
      capturedPayload = payload;
      return { ok: true, messageId: 'test-msg-1' };
    },
  });
  try {
    const res = await post(okSrv.baseUrl, validPayload);
    assert.equal(res.status, 201);
    const data = (await res.json()) as EnqResponse;
    assert.equal(data.emailDelivered, true);
    assert.equal(data.message, `${ENQUIRY_SUCCESS_MESSAGE} (Reference: ${data.referenceId})`);
    const stored = okSrv.store.getAllEnquiries();
    assert.equal(stored.length, 1);
    assert.equal(stored[0].phone, '+919876543210');
    assert.equal(stored[0].category, 'Mobile Repair Enquiry');
    assert.equal(stored[0].item, 'Screen Replacement');
    assert.equal(stored[0].brand, 'Lava');
    assert.equal(stored[0].model, 'Agni 3 5G');
    assert.equal(stored[0].emailStatus, 'sent');

    assert.ok(capturedPayload);
    const emailPayload = capturedPayload as EnquiryEmailPayload;
    assert.equal(
      emailPayload.subject,
      `New Website Enquiry | Dipali Telecom | Mobile Repair Enquiry | Ref ${data.referenceId}`
    );
    assert.equal(emailPayload.replyTo, 'riya@example.com');
    assert.ok(emailPayload.text.includes('NEW CUSTOMER ENQUIRY'));
    assert.ok(emailPayload.text.includes('Product/Service: Screen Replacement'));
    assert.ok(emailPayload.text.includes(`Reference ID: ${data.referenceId}`));
    assert.ok(emailPayload.text.includes('IST'));

    const dupRes = await post(okSrv.baseUrl, validPayload);
    assert.equal(dupRes.status, 429);
    assert.equal(okSrv.store.getAllEnquiries().length, 1);

    const botRes = await post(okSrv.baseUrl, { ...validPayload, subject: 'Bot spam', website: 'https://spam.example' });
    assert.equal(botRes.status, 400);
    assert.equal(okSrv.store.getAllEnquiries().length, 1);

    // header-injection attempt in subject/name cannot add mail headers
    const inj = await post(okSrv.baseUrl, {
      ...validPayload,
      phone: '9123456780',
      name: 'Eve\r\nBcc: attacker@example.com',
      subject: 'Hello\r\nBcc: attacker@example.com',
    });
    assert.equal(inj.status, 201);
    const injPayload = capturedPayload as unknown as EnquiryEmailPayload;
    assert.doesNotMatch(injPayload.subject, /[\r\n]/);
    assert.doesNotMatch(injPayload.text.split('\n').slice(0, 1).join(''), /Bcc/);
  } finally {
    await okSrv.close();
  }

  // 4) Concurrent identical submissions create only one enquiry
  const raceSrv = await startTestServer({ emailConfiguredOverride: true, emailSender: async () => ({ ok: true, messageId: 'm' }) });
  try {
    const results = await Promise.all([post(raceSrv.baseUrl, validPayload), post(raceSrv.baseUrl, validPayload)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 429]);
    assert.equal(raceSrv.store.getAllEnquiries().length, 1);
  } finally {
    await raceSrv.close();
  }

  // 5) Per-IP rate limit: 6th request within a minute is refused
  const rlSrv = await startTestServer({ emailConfiguredOverride: true, emailSender: async () => ({ ok: true, messageId: 'm' }) });
  try {
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) {
      const r = await post(rlSrv.baseUrl, { ...validPayload, phone: `98765432${10 + i}`, subject: `Subject ${i}` });
      codes.push(r.status);
    }
    assert.deepEqual(codes, [201, 201, 201, 201, 201, 429]);
  } finally {
    await rlSrv.close();
  }
});

test('enforces admin authentication, first-run passcode claim, CSRF header checks, admin enquiries, and Zod hardening', async () => {
  const srv = await startTestServer({ adminPasscode: '' });
  try {
    const unauthDash = await fetch(`${srv.baseUrl}/api/admin/dashboard`);
    assert.equal(unauthDash.status, 401);

    const sessionBefore = (await (await fetch(`${srv.baseUrl}/api/admin/session`)).json()) as {
      authenticated: boolean;
      needsSetup: boolean;
    };
    assert.equal(sessionBefore.authenticated, false);
    assert.equal(sessionBefore.needsSetup, true);

    const claimRes = await fetch(`${srv.baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'DipaliAudit#2026' }),
    });
    assert.equal(claimRes.status, 201);
    const cookieHeader = claimRes.headers.get('set-cookie')?.split(';')[0] || '';
    assert.ok(cookieHeader.startsWith('dt_admin_session='));

    const adminEnq = await fetch(`${srv.baseUrl}/api/admin/enquiries`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(adminEnq.status, 200);
    const enqJson = (await adminEnq.json()) as { enquiries: unknown[]; reviews: unknown[]; auditLogs: unknown[] };
    assert.ok(Array.isArray(enqJson.enquiries) && Array.isArray(enqJson.reviews) && Array.isArray(enqJson.auditLogs));

    // Removed back-office routes must stay gone, even for a signed-in admin
    for (const gone of ['/api/admin/bookings', '/api/admin/orders', '/api/admin/pricing', '/api/admin/customers']) {
      const r = await fetch(`${srv.baseUrl}${gone}`, { headers: { Cookie: cookieHeader } });
      assert.equal(r.status, 404, gone);
    }

    const secondClaim = await fetch(`${srv.baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'AnotherPass#2026' }),
    });
    assert.equal(secondClaim.status, 409);

    const csrfBlocked = await fetch(`${srv.baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
      },
      body: JSON.stringify({ name: 'Test Adapter', brand: 'Volt', price: 499, stock: 5 }),
    });
    assert.equal(csrfBlocked.status, 403);

    const badSettings = await fetch(`${srv.baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        'X-Requested-With': 'DipaliAdmin',
      },
      body: JSON.stringify({ googleMapsUrl: 'javascript:alert(1)' }),
    });
    assert.equal(badSettings.status, 400);

    const okProduct = await fetch(`${srv.baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        'X-Requested-With': 'DipaliAdmin',
      },
      body: JSON.stringify({
        name: 'Audit 65W Charger',
        brand: 'VoltCore',
        category: 'Chargers',
        price: 1999,
        stock: 8,
      }),
    });
    assert.equal(okProduct.status, 201);

    const wrongLogin = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'WrongPasscode123' }),
    });
    assert.equal(wrongLogin.status, 401);
  } finally {
    await srv.close();
  }
});

test('production mode: strict security headers, first-run admin claim disabled, placeholder passcode ignored', async () => {
  const srv = await startTestServer({ production: true, adminPasscode: 'REPLACE_WITH_STRONG_PASSCODE' });
  try {
    const home = await fetch(`${srv.baseUrl}/api/config/public`);
    assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(home.headers.get('x-frame-options'), 'DENY');
    assert.equal(home.headers.get('x-powered-by'), null);
    const csp = home.headers.get('content-security-policy') || '';
    assert.ok(csp.includes("default-src 'self'") && csp.includes("frame-ancestors 'none'") && csp.includes("object-src 'none'"));
    assert.ok(!csp.includes("script-src 'self' 'unsafe"));

    const sess = (await (await fetch(`${srv.baseUrl}/api/admin/session`)).json()) as { needsSetup: boolean; adminAuthConfigured: boolean };
    assert.equal(sess.adminAuthConfigured, false); // placeholder rejected
    assert.equal(sess.needsSetup, false);

    const claim = await fetch(`${srv.baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'AttackerPass#2026' }),
    });
    assert.equal(claim.status, 403);
    assert.equal(srv.store.hasClaimedAdminCredential(), false);

    const login = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'REPLACE_WITH_STRONG_PASSCODE' }),
    });
    assert.equal(login.status, 503);

    const dash = await fetch(`${srv.baseUrl}/api/admin/dashboard`);
    assert.equal(dash.status, 401);
    assert.equal(dash.headers.get('cache-control'), 'no-store');
  } finally {
    await srv.close();
  }
});

test('production mode: a real env passcode logs in, and login is rate limited', async () => {
  const srv = await startTestServer({ production: true, adminPasscode: 'RealPasscode#2026' });
  try {
    const ok = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'RealPasscode#2026' }),
    });
    assert.equal(ok.status, 200);
    let last = 0;
    for (let i = 0; i < 12; i++) {
      const r = await fetch(`${srv.baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: `wrong-${i}-passcode` }),
      });
      last = r.status;
    }
    assert.equal(last, 429);
  } finally {
    await srv.close();
  }
});

test('SEO: per-route meta, real 404 status, noindex for admin, absolute sitemap, correct tagline in JSON-LD', async () => {
  const { renderPage, buildSitemap, buildRobots } = await import('./seo');
  const store = new DipaliStore(null);
  const tpl = `<html><head><title>x</title><meta\n name="description"\n content="old" /><meta property="og:title" content="old" /><meta property="og:description" content="old" /><meta name="twitter:title" content="old" /><meta name="twitter:description" content="old" />\n<script type="application/ld+json">{}</script></head><body></body></html>`;
  const settings = store.getPublicSettings();
  const products = store.getPublicProducts();
  const base = { siteUrl: 'https://example.test/', settings, products };

  const home = renderPage(tpl, { ...base, pathname: '/' });
  assert.equal(home.status, 200);
  assert.ok(home.html.includes('<link rel="canonical" href="https://example.test/" />'));
  assert.ok(home.html.includes('"slogan": "Your Phone. Our Expertise."'));
  assert.ok(!home.html.includes('Repair. Upgrade. Connect.'));
  assert.ok(!home.html.includes('content="old"'));

  const repair = renderPage(tpl, { ...base, pathname: '/repair/' });
  assert.equal(repair.status, 200);
  assert.ok(repair.html.includes('<title>Repair Services | Dipali Telecom</title>'));

  const admin = renderPage(tpl, { ...base, pathname: '/admin' });
  assert.ok(admin.html.includes('noindex'));

  const missing = renderPage(tpl, { ...base, pathname: '/definitely-not-a-page' });
  assert.equal(missing.status, 404);
  assert.ok(missing.html.includes('noindex'));

  const prod = renderPage(tpl, { ...base, pathname: `/product/${products[0].id}` });
  assert.equal(prod.status, 200);
  assert.ok(prod.html.includes(products[0].name.replace(/&/g, '&amp;')));
  assert.equal(renderPage(tpl, { ...base, pathname: '/product/nope' }).status, 404);

  const evil = renderPage(tpl, { ...base, pathname: '/product/%3Cscript%3E' });
  assert.equal(evil.status, 404);
  assert.ok(!evil.html.includes('<script>alert'));

  const sm = buildSitemap('https://example.test', products);
  assert.ok(sm.includes('<loc>https://example.test/shop</loc>'));
  assert.ok(!sm.includes('<loc>/'));
  assert.ok(!sm.includes('privacy-policy'));
  assert.ok(buildRobots('https://example.test').includes('Sitemap: https://example.test/sitemap.xml'));
});

test('security: logout really ends the session, repeated wrong passcodes lock sign-in, no CORS, oversized bodies rejected', async () => {
  const srv = await startTestServer({ adminPasscode: 'LongEnoughPasscode#1' });
  try {
    const login = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'LongEnoughPasscode#1' }),
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie')?.split(';')[0] || '';
    assert.equal((await fetch(`${srv.baseUrl}/api/admin/dashboard`, { headers: { Cookie: cookie } })).status, 200);

    // Logout invalidates the cookie on the server, not just in the browser.
    await fetch(`${srv.baseUrl}/api/admin/logout`, { method: 'POST', headers: { Cookie: cookie } });
    assert.equal((await fetch(`${srv.baseUrl}/api/admin/dashboard`, { headers: { Cookie: cookie } })).status, 401);

    // Forged / tampered cookies never work.
    assert.equal(
      (await fetch(`${srv.baseUrl}/api/admin/dashboard`, { headers: { Cookie: 'dt_admin_session=abc.def' } })).status,
      401
    );

    // CORS: no cross-origin permission is ever granted.
    const cross = await fetch(`${srv.baseUrl}/api/catalog`, { headers: { Origin: 'https://evil.example' } });
    assert.equal(cross.headers.get('access-control-allow-origin'), null);
    const pre = await fetch(`${srv.baseUrl}/api/admin/settings`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'PUT' },
    });
    assert.equal(pre.headers.get('access-control-allow-origin'), null);

    // Cross-origin state change is refused even with a valid session.
    const login2 = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'LongEnoughPasscode#1' }),
    });
    const cookie2 = login2.headers.get('set-cookie')?.split(';')[0] || '';
    const csrf = await fetch(`${srv.baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie2, Origin: 'https://evil.example' },
      body: JSON.stringify({ name: 'Evil product', brand: 'x', price: 1, stock: 1 }),
    });
    assert.equal(csrf.status, 403);

    // Oversized JSON is rejected with 413, not processed.
    const big = await fetch(`${srv.baseUrl}/api/enquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'x'.repeat(150_000) }),
    });
    assert.equal(big.status, 413);

    // Brute force: 5 wrong passcodes lock this address, even for the right passcode.
    for (let i = 0; i < 5; i++) {
      const bad = await fetch(`${srv.baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: `wrong-guess-${i}-xx` }),
      });
      assert.equal(bad.status, 401);
    }
    const locked = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'LongEnoughPasscode#1' }),
    });
    assert.equal(locked.status, 429);
  } finally {
    await srv.close();
  }
});

test('security: global API rate limit and stored-XSS payloads stay inert', async () => {
  const srv = await startTestServer({ geminiApiKey: '', emailConfiguredOverride: false });
  try {
    const payload = '<img src=x onerror=alert(1)>';
    const rev = await fetch(`${srv.baseUrl}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerName: payload, deviceOrItem: 'Phone', rating: 5, comment: `${payload} great service really` }),
    });
    assert.ok([200, 201, 400].includes(rev.status));
    const cat = await fetch(`${srv.baseUrl}/api/catalog`);
    assert.equal(cat.headers.get('content-type')?.includes('application/json'), true); // JSON, never rendered as HTML
    assert.equal(cat.headers.get('x-content-type-options'), 'nosniff');
    let last = 0;
    for (let i = 0; i < 305; i++) last = (await fetch(`${srv.baseUrl}/api/config/public`)).status;
    assert.equal(last, 429);
  } finally {
    await srv.close();
  }
});
