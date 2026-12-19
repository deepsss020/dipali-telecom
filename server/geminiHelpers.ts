/**
 * Small, dependency-free helpers for the Dipali Tech Assistant's Gemini calls.
 * Kept separate from app.ts so they can be unit-tested without a network.
 */

const PLACEHOLDER_KEYS = new Set([
  'YOUR_GEMINI_API_KEY',
  'MY_GEMINI_API_KEY',
  'REPLACE_WITH_GEMINI_API_KEY',
  'GEMINI_API_KEY',
]);

/** True only for a value that looks like a real key (not empty / not a template placeholder). */
export function isUsableGeminiKey(raw: string | undefined | null): boolean {
  const key = (raw ?? '').trim().replace(/^["']|["']$/g, '');
  if (key.length < 20) return false;
  if (PLACEHOLDER_KEYS.has(key.toUpperCase())) return false;
  if (/^(YOUR|MY|REPLACE)[_-]/i.test(key)) return false;
  return true;
}

/** Remove anything that looks like a Google API key from text before it is logged. */
export function redactSecrets(text: string): string {
  return text.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[redacted-key]');
}

export interface GeminiErrorInfo {
  /** HTTP status when the API answered, otherwise undefined (timeout / network). */
  status?: number;
  /** Google's error status, e.g. INVALID_ARGUMENT, RESOURCE_EXHAUSTED. */
  googleStatus?: string;
  /** Google's machine reason, e.g. API_KEY_INVALID. */
  reason?: string;
  /** Short human message (truncated, secrets redacted). */
  message: string;
  /** Errors a retry can never fix (bad key, bad request, no permission). */
  permanent: boolean;
  /** Quota / rate limit. */
  rateLimited: boolean;
}

/**
 * The Gemini SDK hides Google's real error text inside `err.body` (a JSON string),
 * while `err.message` can be just "API error occurred: {httpMeta...}". Dig it out safely.
 */
export function describeGeminiError(err: unknown): GeminiErrorInfo {
  const e = (err ?? {}) as {
    name?: unknown;
    message?: unknown;
    status?: unknown;
    statusCode?: unknown;
    body?: unknown;
    error?: unknown;
  };
  const statusRaw = typeof e.status === 'number' ? e.status : typeof e.statusCode === 'number' ? e.statusCode : undefined;

  let googleStatus: string | undefined;
  let reason: string | undefined;
  let message: string | undefined;

  const candidates: unknown[] = [];
  if (typeof e.body === 'string') {
    try {
      candidates.push(JSON.parse(e.body));
    } catch {
      /* body was not JSON; ignore */
    }
  }
  if (e.error && typeof e.error === 'object') candidates.push(e.error);

  for (const c of candidates) {
    const obj = (Array.isArray(c) ? c[0] : c) as
      | { error?: { status?: unknown; message?: unknown; details?: unknown } }
      | undefined;
    const inner = obj?.error;
    if (!inner || typeof inner !== 'object') continue;
    if (typeof inner.status === 'string') googleStatus = inner.status;
    if (typeof inner.message === 'string') message = inner.message;
    if (Array.isArray(inner.details)) {
      for (const d of inner.details) {
        const r = (d as { reason?: unknown })?.reason;
        if (typeof r === 'string') {
          reason = r;
          break;
        }
      }
    }
    if (googleStatus || message) break;
  }

  const name = typeof e.name === 'string' ? e.name : 'Error';
  const rawMessage = typeof e.message === 'string' ? e.message : String(err);
  const finalMessage = redactSecrets((message ?? rawMessage).replace(/\s+/g, ' ')).slice(0, 240);
  const rateLimited = statusRaw === 429 || googleStatus === 'RESOURCE_EXHAUSTED';
  const permanent =
    !rateLimited && (statusRaw === 400 || statusRaw === 401 || statusRaw === 403 || statusRaw === 404);

  return {
    status: statusRaw,
    googleStatus,
    reason,
    message: statusRaw || reason ? finalMessage : `${name}: ${finalMessage}`,
    permanent,
    rateLimited,
  };
}

/** One-line, secret-free log text for a Gemini failure. */
export function formatGeminiErrorForLog(info: GeminiErrorInfo): string {
  const parts = [
    info.status !== undefined ? `HTTP ${info.status}` : 'no-http-status',
    info.googleStatus,
    info.reason,
  ].filter(Boolean);
  return `${parts.join(' ')} - ${info.message}`;
}

export interface GeminiGuardOptions {
  /** Max Gemini calls per UTC day (cost control). */
  dailyLimit?: number;
  /** How long to stop calling Gemini after a permanent error (ms). */
  permanentCooldownMs?: number;
  /** How long to stop calling Gemini after a rate-limit / quota error (ms). */
  rateLimitCooldownMs?: number;
  now?: () => number;
}

/**
 * Circuit breaker + daily budget. Stops us from hammering Gemini with requests that
 * can never succeed (HTTP 400/401/403) and caps total calls per day.
 */
export class GeminiGuard {
  private blockedUntil = 0;
  private blockedReason = '';
  private day = '';
  private used = 0;
  private readonly dailyLimit: number;
  private readonly permanentCooldownMs: number;
  private readonly rateLimitCooldownMs: number;
  private readonly now: () => number;

  constructor(opts: GeminiGuardOptions = {}) {
    this.dailyLimit = opts.dailyLimit ?? 400;
    this.permanentCooldownMs = opts.permanentCooldownMs ?? 10 * 60_000;
    this.rateLimitCooldownMs = opts.rateLimitCooldownMs ?? 60_000;
    this.now = opts.now ?? Date.now;
  }

  private rollDay() {
    const today = new Date(this.now()).toISOString().slice(0, 10);
    if (today !== this.day) {
      this.day = today;
      this.used = 0;
    }
  }

  /** Returns null when a call is allowed, otherwise a short reason. */
  check(): string | null {
    this.rollDay();
    if (this.now() < this.blockedUntil) return this.blockedReason || 'cooldown';
    if (this.used >= this.dailyLimit) return 'daily-limit';
    return null;
  }

  isBlocked(): boolean {
    return this.check() !== null;
  }

  recordAttempt() {
    this.rollDay();
    this.used += 1;
  }

  recordFailure(info: GeminiErrorInfo) {
    if (info.permanent) {
      this.blockedUntil = this.now() + this.permanentCooldownMs;
      this.blockedReason = 'permanent-error';
    } else if (info.rateLimited) {
      this.blockedUntil = this.now() + this.rateLimitCooldownMs;
      this.blockedReason = 'rate-limited';
    }
  }

  recordSuccess() {
    this.blockedUntil = 0;
    this.blockedReason = '';
  }
}

/**
 * The assistant must never state prices. If a model reply contains a currency amount,
 * the caller replaces it with the safe "call us" fallback.
 */
export function replyContainsPrice(reply: string): boolean {
  return /(₹|\brs\.?|\binr\b|\brupees?\b)\s*\d|\d[\d,]*\s*(₹|\brs\b\.?|\binr\b|\brupees?\b)/i.test(reply);
}
