/**
 * Safe Gemini diagnostic. Run:  bun run diagnose:gemini
 *
 * - Reads GEMINI_API_KEY / GEMINI_MODEL from your local .env (or the environment).
 * - NEVER prints the key. It prints only length / shape hints and Google's error reason.
 * - Costs almost nothing (3 tiny requests, <= 20 output tokens each).
 */
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { describeGeminiError, formatGeminiErrorForLog, isUsableGeminiKey, redactSecrets } from '../server/geminiHelpers';

dotenv.config();

const API = 'https://generativelanguage.googleapis.com/v1beta';
const rawKey = process.env.GEMINI_API_KEY ?? '';
const key = rawKey.trim().replace(/^["']|["']$/g, '');
const model = (process.env.GEMINI_MODEL ?? '').trim() || 'gemini-3.5-flash-lite';

const line = (label: string, value: string) => console.log(`${label.padEnd(34)} ${value}`);
const ok = (s: string) => `PASS  ${s}`;
const bad = (s: string) => `FAIL  ${s}`;

async function rawCall(path: string, init: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not json */
  }
  return { status: res.status, json, text };
}

function googleReason(json: any, text: string): string {
  const e = json?.error;
  const reason = Array.isArray(e?.details) ? e.details.find((d: any) => d?.reason)?.reason : undefined;
  return redactSecrets(`${e?.status ?? ''} ${reason ?? ''} ${e?.message ?? text.slice(0, 200)}`.replace(/\s+/g, ' ').trim());
}

async function main() {
  console.log('=== Dipali Tech Assistant - Gemini diagnostic ===\n');

  console.log('[0] Local configuration (key value is NOT shown)');
  line('GEMINI_API_KEY present:', rawKey ? 'yes' : 'NO (empty or missing in .env)');
  line('Key length:', String(key.length));
  line('Looks like a template placeholder:', isUsableGeminiKey(key) ? 'no' : 'YES -> replace it with your real key');
  line('Starts with "AIza":', key.startsWith('AIza') ? 'yes' : 'no (newer AI Studio keys can differ; not an error by itself)');
  line('Had surrounding spaces/quotes:', rawKey !== key ? 'yes (handled automatically)' : 'no');
  line('Model used by the app:', model);
  if (!isUsableGeminiKey(key)) {
    console.log('\nStop: no usable key in .env. Create a key in Google AI Studio, paste it as GEMINI_API_KEY in .env, run again.');
    process.exitCode = 1;
    return;
  }

  console.log('\n[1] Is the API key accepted?  (GET /models)');
  let listOk = false;
  try {
    const r = await rawCall('/models?pageSize=200');
    if (r.status === 200) {
      listOk = true;
      const names: string[] = (r.json?.models ?? []).map((m: any) => String(m.name).replace(/^models\//, ''));
      line('Result:', ok(`HTTP 200, ${names.length} models visible to this key`));
      line(`"${model}" in list:`, names.includes(model) ? 'yes' : 'not listed (Interactions-only models may not appear; step 3 decides)');
      console.log('   Flash-family models for this key:', names.filter((n) => /flash/.test(n)).slice(0, 12).join(', ') || '(none)');
    } else {
      line('Result:', bad(`HTTP ${r.status}  ${googleReason(r.json, r.text)}`));
      if (r.status === 400 || r.status === 401 || r.status === 403) {
        console.log('   -> The KEY itself is rejected. Create a fresh key in Google AI Studio and update .env.');
      }
    }
  } catch (e) {
    line('Result:', bad(`network error: ${redactSecrets(String((e as Error).message))}`));
  }

  console.log('\n[2] Classic generateContent with the same model');
  try {
    const r = await rawCall(`/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Reply with the single word: ok' }] }],
        generationConfig: { maxOutputTokens: 20 },
      }),
    });
    if (r.status === 200) line('Result:', ok('HTTP 200, model answered'));
    else line('Result:', bad(`HTTP ${r.status}  ${googleReason(r.json, r.text)}`));
  } catch (e) {
    line('Result:', bad(`network error: ${redactSecrets(String((e as Error).message))}`));
  }

  console.log('\n[3] The exact call the website makes (SDK interactions.create)');
  const ai = new GoogleGenAI({ apiKey: key });
  const shapes: Array<[string, any]> = [
    ['plain text input', 'Reply with the single word: ok'],
    [
      'multi-turn input (history)',
      [
        { type: 'user_input', content: [{ type: 'text', text: 'Hello' }] },
        { type: 'model_output', content: [{ type: 'text', text: 'Hi! How can I help?' }] },
        { type: 'user_input', content: [{ type: 'text', text: 'Reply with the single word: ok' }] },
      ],
    ],
  ];
  const results: boolean[] = [];
  for (const [label, input] of shapes) {
    try {
      await ai.interactions.create(
        {
          model,
          input,
          system_instruction: 'You are a test. Be extremely brief.',
          generation_config: { max_output_tokens: 20 },
          store: false,
        },
        { timeout: 20_000, maxRetries: 0 },
      );
      line(label + ':', ok('accepted'));
      results.push(true);
    } catch (e) {
      line(label + ':', bad(formatGeminiErrorForLog(describeGeminiError(e))));
      results.push(false);
    }
  }

  console.log('\n=== What this means ===');
  if (!listOk) console.log('- Step 1 failed: fix the API key (or network) first. The model/payload cannot be judged until the key works.');
  else if (results.every(Boolean)) console.log('- Everything works. If the website still shows fallback, restart the server after editing .env.');
  else console.log('- Key is valid but the Interactions call failed: read the reason above (wrong model id, region/billing restriction, or payload). Send me the FAIL lines (they contain no secrets).');
}

main().catch((e) => {
  console.error('Diagnostic crashed:', redactSecrets(String(e?.message ?? e)));
  process.exitCode = 1;
});
