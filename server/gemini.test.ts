import http from 'node:http';
import test from 'node:test';
import assert from 'node:assert/strict';
import { attachJsonErrorHandler, createApiApp, type AppRuntimeOptions } from './app';
import { DipaliStore } from './store';
import {
  describeGeminiError,
  formatGeminiErrorForLog,
  GeminiGuard,
  isUsableGeminiKey,
  redactSecrets,
  replyContainsPrice,
} from './geminiHelpers';

function startServer(options: AppRuntimeOptions) {
  const app = createApiApp(new DipaliStore(null), options);
  attachJsonErrorHandler(app);
  const server = http.createServer(app);
  return new Promise<{ baseUrl: string; close: () => Promise<void> }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise<void>((r) => server.close(() => r())),
      });
    });
  });
}

const ask = async (baseUrl: string, message: string, history: unknown[] = []) => {
  const res = await fetch(`${baseUrl}/api/assistant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history }),
  });
  return { status: res.status, json: (await res.json()) as { reply: string; mode: string } };
};

test('placeholder and empty Gemini keys are treated as "no key"', () => {
  for (const k of ['', '  ', 'YOUR_GEMINI_API_KEY', 'MY_GEMINI_API_KEY', '"YOUR_GEMINI_API_KEY"', 'REPLACE_WITH_KEY_123456789', 'short']) {
    assert.equal(isUsableGeminiKey(k), false, `should reject ${JSON.stringify(k)}`);
  }
  assert.equal(isUsableGeminiKey('AIza' + 'SyA1234567890abcdefghijklmnopqrstuv'), true);
});

test('describeGeminiError extracts Google reason from err.body and never leaks a key', () => {
  const err = Object.assign(new Error('400 API error occurred: {"httpMeta":{"response":{},"request":{}}}'), {
    name: 'BadRequestError',
    status: 400,
    body: JSON.stringify([
      {
        error: {
          code: 400,
          message: 'API key not valid. Please pass a valid API key. (AIza' + 'SyA1234567890abcdefghijklmnopqrstuv)',
          status: 'INVALID_ARGUMENT',
          details: [{ '@type': 'x', reason: 'API_KEY_INVALID' }],
        },
      },
    ]),
  });
  const info = describeGeminiError(err);
  assert.equal(info.status, 400);
  assert.equal(info.googleStatus, 'INVALID_ARGUMENT');
  assert.equal(info.reason, 'API_KEY_INVALID');
  assert.equal(info.permanent, true);
  const line = formatGeminiErrorForLog(info);
  assert.match(line, /API_KEY_INVALID/);
  assert.doesNotMatch(line, /AIza/);
  assert.equal(redactSecrets('k=AIza' + 'SyA1234567890abcdefghijklmnopqrstuv'), 'k=[redacted-key]');

  const quota = describeGeminiError(Object.assign(new Error('x'), { status: 429 }));
  assert.equal(quota.rateLimited, true);
  assert.equal(quota.permanent, false);
  const timeout = describeGeminiError(new Error('Request timed out'));
  assert.equal(timeout.permanent, false);
  assert.equal(timeout.status, undefined);
});

test('GeminiGuard pauses after permanent errors, pauses briefly on rate limit, and enforces a daily cap', () => {
  let t = Date.UTC(2026, 0, 1, 10);
  const g = new GeminiGuard({ dailyLimit: 2, now: () => t });
  assert.equal(g.check(), null);
  g.recordFailure({ status: 400, message: 'x', permanent: true, rateLimited: false });
  assert.equal(g.check(), 'permanent-error');
  t += 11 * 60_000;
  assert.equal(g.check(), null);
  g.recordFailure({ status: 429, message: 'x', permanent: false, rateLimited: true });
  assert.equal(g.check(), 'rate-limited');
  t += 61_000;
  assert.equal(g.check(), null);
  g.recordAttempt();
  g.recordAttempt();
  assert.equal(g.check(), 'daily-limit');
  t += 24 * 3_600_000;
  assert.equal(g.check(), null);
});

test('price detector flags currency amounts but not phone numbers or hours', () => {
  assert.equal(replyContainsPrice('Screen replacement costs ₹2,500.'), true);
  assert.equal(replyContainsPrice('It is Rs. 999 only'), true);
  assert.equal(replyContainsPrice('about 500 rupees'), true);
  assert.equal(replyContainsPrice('Call +91 7378158386, open 10:30 AM – 9:30 PM IST at 66/104 Sheopur Road.'), false);
});

test('assistant: placeholder key => FAQ fallback and aiAssistantLive=false', async () => {
  const srv = await startServer({ geminiApiKey: 'YOUR_GEMINI_API_KEY' });
  try {
    const r = await ask(srv.baseUrl, 'What are your shop hours?');
    assert.equal(r.status, 200);
    assert.equal(r.json.mode, 'faq-fallback');
    const cfg = (await (await fetch(`${srv.baseUrl}/api/config/public`)).json()) as {
      integrations: { aiAssistantLive: boolean };
    };
    assert.equal(cfg.integrations.aiAssistantLive, false);
  } finally {
    await srv.close();
  }
});

test('assistant: HTTP 400 from Gemini => FAQ fallback once, then no repeated calls during cooldown', async () => {
  let calls = 0;
  const srv = await startServer({
    assistantGenerator: async () => {
      calls += 1;
      throw Object.assign(new Error('400 API error occurred'), { status: 400, name: 'BadRequestError' });
    },
  });
  const warn = console.warn;
  const logs: string[] = [];
  console.warn = (...a: unknown[]) => void logs.push(a.join(' '));
  try {
    const first = await ask(srv.baseUrl, 'My screen is cracked');
    assert.equal(first.json.mode, 'faq-fallback');
    await ask(srv.baseUrl, 'My screen is cracked again');
    await ask(srv.baseUrl, 'battery drain');
    assert.equal(calls, 1, 'must not retry a permanent 400 on every request');
    assert.ok(logs.some((l) => l.includes('HTTP 400')));
    const cfg = (await (await fetch(`${srv.baseUrl}/api/config/public`)).json()) as {
      integrations: { aiAssistantLive: boolean };
    };
    assert.equal(cfg.integrations.aiAssistantLive, false);
  } finally {
    console.warn = warn;
    await srv.close();
  }
});

test('assistant: good Gemini reply is returned; replies containing prices are replaced', async () => {
  let n = 0;
  const seen: { history: number; hasRules: boolean } = { history: -1, hasRules: false };
  const srv = await startServer({
    assistantGenerator: async ({ history, systemInstruction }) => {
      n += 1;
      seen.history = history.length;
      seen.hasRules = systemInstruction.includes('untrusted');
      return n === 1 ? 'Please visit us at /contact for a physical inspection.' : 'Screen repair costs ₹2500.';
    },
  });
  try {
    const ok = await ask(srv.baseUrl, 'Mera screen toot gaya', [
      { role: 'assistant', text: 'Namaste!' },
      { role: 'user', text: 'hi' },
    ]);
    assert.equal(ok.json.mode, 'gemini');
    assert.equal(seen.history, 1, 'leading assistant turn is dropped so history starts with a user turn');
    assert.ok(seen.hasRules);
    const priced = await ask(srv.baseUrl, 'screen price?');
    assert.notEqual(priced.json.mode, 'gemini');
    assert.doesNotMatch(priced.json.reply, /₹\s*2500/);
  } finally {
    await srv.close();
  }
});

test('assistant: empty and oversize input handled safely', async () => {
  const srv = await startServer({ assistantGenerator: async () => 'ok /contact' });
  try {
    const empty = await fetch(`${srv.baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
    assert.equal(empty.status, 400);
    const long = await ask(srv.baseUrl, 'a'.repeat(50_000));
    assert.equal(long.status, 200);
  } finally {
    await srv.close();
  }
});
