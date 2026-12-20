import nodemailer from 'nodemailer';
import {
  stripEmailHeaderChars,
  type EnquiryEmailPayload,
} from '../src/shared/domainLogic';

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  receiver: string;
}

export interface EmailSendResult {
  ok: true;
  /** Provider message id. "ok" means the provider ACCEPTED the email for sending - not that it reached the inbox. */
  messageId: string;
}

export interface EmailSendFailure {
  ok: false;
  reason: 'not_configured' | 'send_failed';
  detail: string;
}

export interface SendEmailOptions {
  /** Stable per-enquiry key. Resend ignores a second request with the same key, so a retry after a timeout cannot double-send. */
  idempotencyKey?: string;
  /** Test hook: replaces the global fetch so tests never touch the network. */
  fetchImpl?: typeof fetch;
}

export type EmailProvider = 'smtp' | 'resend';

export interface ResendConfig {
  apiKey: string;
  fromAddress: string;
  receiver: string;
}

export type EmailDeliveryOutcome = EmailSendResult | EmailSendFailure;

const DEFAULT_RECEIVER_EMAIL = 'dipalivarjani@gmail.com';
const PLACEHOLDER_TOKENS = new Set([
  'YOUR_GMAIL_APP_PASSWORD',
  'REPLACE_WITH_APP_PASSWORD',
  'MY_SMTP_APP_PASSWORD',
]);

export function readSmtpConfig(env: NodeJS.ProcessEnv = process.env): SmtpConfig | null {
  const host = stripEmailHeaderChars(env.SMTP_HOST) || 'smtp.gmail.com';
  const rawPort = Number(stripEmailHeaderChars(env.SMTP_PORT) || '465');
  const port = Number.isInteger(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 465;
  const user = stripEmailHeaderChars(env.SMTP_USER);
  const pass = (env.SMTP_APP_PASSWORD ?? '').replace(/\s+/g, '').trim();
  const receiver = stripEmailHeaderChars(env.ENQUIRY_RECEIVER_EMAIL) || DEFAULT_RECEIVER_EMAIL;

  if (!user || !pass || PLACEHOLDER_TOKENS.has(pass)) {
    return null;
  }

  return { host, port, user, pass, receiver };
}

export function isSmtpConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return readSmtpConfig(env) !== null;
}

/**
 * Which provider is selected. Default (variable missing) stays "smtp" so existing local setups keep working.
 * An unknown value returns null = nothing is sent. We never silently switch providers.
 */
export function getEmailProvider(env: NodeJS.ProcessEnv = process.env): EmailProvider | null {
  const raw = stripEmailHeaderChars(env.EMAIL_PROVIDER).toLowerCase();
  if (raw === '' || raw === 'smtp') return 'smtp';
  if (raw === 'resend') return 'resend';
  return null;
}

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const RESEND_TIMEOUT_MS = 10_000;
const SIMPLE_EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/;

/** Accepts "notifications@mail.example.com" or "Name <notifications@mail.example.com>"; returns the bare address or null. */
function parseAddress(raw: string | undefined): string | null {
  const clean = stripEmailHeaderChars(raw);
  const angle = clean.match(/<([^<>]+)>\s*$/);
  const candidate = (angle ? angle[1] : clean).trim();
  return SIMPLE_EMAIL.test(candidate) ? candidate : null;
}

export function readResendConfig(env: NodeJS.ProcessEnv = process.env): ResendConfig | null {
  const apiKey = (env.RESEND_API_KEY ?? '').trim();
  const fromAddress = parseAddress(env.RESEND_FROM_EMAIL);
  const receiver = parseAddress(env.ENQUIRY_RECEIVER_EMAIL) || DEFAULT_RECEIVER_EMAIL;
  // Real Resend keys start with "re_". Anything else (empty, placeholder, pasted text) is treated as not configured.
  if (!/^re_[A-Za-z0-9_\-]{8,}$/.test(apiKey) || !fromAddress) return null;
  return { apiKey, fromAddress, receiver };
}

export function isEmailConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  const provider = getEmailProvider(env);
  if (provider === 'resend') return readResendConfig(env) !== null;
  if (provider === 'smtp') return isSmtpConfigured(env);
  return false;
}

/** Short, human reason for "not configured" that names the provider but never prints a secret. */
export function describeEmailNotConfigured(env: NodeJS.ProcessEnv = process.env): string {
  const provider = getEmailProvider(env);
  if (provider === 'resend') return 'EMAIL_PROVIDER=resend but RESEND_API_KEY or RESEND_FROM_EMAIL is missing or invalid on the server.';
  if (provider === 'smtp') return 'SMTP_USER or SMTP_APP_PASSWORD is not configured on the server.';
  return 'EMAIL_PROVIDER must be "resend" or "smtp".';
}

/** Removes anything that looks like an API key from text that may be logged or stored. */
export function scrubSecrets(text: string, extra: string[] = []): string {
  let out = text.replace(/re_[A-Za-z0-9_\-]{8,}/g, '[redacted]');
  for (const secret of extra) if (secret && secret.length >= 6) out = out.split(secret).join('[redacted]');
  return out;
}

export async function sendEnquiryEmail(
  payload: EnquiryEmailPayload,
  env: NodeJS.ProcessEnv = process.env,
  options: SendEmailOptions = {}
): Promise<EmailDeliveryOutcome> {
  const provider = getEmailProvider(env);
  if (provider === 'resend') return sendViaResend(payload, env, options);
  if (provider === 'smtp') return sendViaSmtp(payload, env);
  return { ok: false, reason: 'not_configured', detail: describeEmailNotConfigured(env) };
}

/**
 * Resend over HTTPS (port 443). Chosen: native fetch instead of the Resend SDK - one endpoint, no new dependency,
 * and we control the timeout, the idempotency header and exactly what gets logged.
 */
export async function sendViaResend(
  payload: EnquiryEmailPayload,
  env: NodeJS.ProcessEnv = process.env,
  options: SendEmailOptions = {}
): Promise<EmailDeliveryOutcome> {
  const config = readResendConfig(env);
  if (!config) return { ok: false, reason: 'not_configured', detail: describeEmailNotConfigured(env) };

  const doFetch = options.fetchImpl ?? fetch;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${config.apiKey}`,
    'Content-Type': 'application/json',
    'User-Agent': 'dipali-telecom-website/1.0',
  };
  if (options.idempotencyKey) headers['Idempotency-Key'] = stripEmailHeaderChars(options.idempotencyKey).slice(0, 200);

  const body: Record<string, unknown> = {
    from: `Dipali Telecom Website <${config.fromAddress}>`,
    // Recipient comes ONLY from server configuration, never from the customer.
    to: [config.receiver],
    subject: stripEmailHeaderChars(payload.subject),
    text: payload.text,
    html: payload.html,
  };
  if (payload.replyTo) body.reply_to = [payload.replyTo];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RESEND_TIMEOUT_MS);
  try {
    const res = await doFetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
      redirect: 'error',
    });
    let data: { id?: unknown; message?: unknown; name?: unknown } = {};
    try {
      data = (await res.json()) as typeof data;
    } catch {
      data = {};
    }
    if (res.ok && typeof data.id === 'string' && data.id) {
      return { ok: true, messageId: data.id.slice(0, 100) };
    }
    const providerMsg = scrubSecrets(typeof data.message === 'string' ? data.message : '', [config.apiKey]).replace(/\s+/g, ' ').slice(0, 100);
    return { ok: false, reason: 'send_failed', detail: describeResendHttpError(res.status, res.headers.get('retry-after'), providerMsg, res.ok) };
  } catch (err) {
    const aborted = err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError');
    const detail = aborted
      ? `Resend request timed out after ${RESEND_TIMEOUT_MS / 1000}s`
      : `Network error reaching Resend: ${scrubSecrets(err instanceof Error ? err.message : 'unknown', [config.apiKey]).slice(0, 80)}`;
    return { ok: false, reason: 'send_failed', detail };
  } finally {
    clearTimeout(timer);
  }
}

function describeResendHttpError(status: number, retryAfter: string | null, providerMsg: string, httpOk: boolean): string {
  const suffix = providerMsg ? ` (${providerMsg})` : '';
  if (httpOk) return `Resend answered ${status} without a message id`;
  if (status === 401) return `Resend rejected the API key (401). Check RESEND_API_KEY${suffix}`;
  if (status === 403) return `Resend refused the request (403): key lacks permission or the sending domain is not verified${suffix}`;
  if (status === 422 || status === 400) return `Resend rejected the email content or sender (${status})${suffix}`;
  if (status === 409) return `Resend idempotency conflict (409)${suffix}`;
  if (status === 429) return `Resend rate limit or quota reached (429)${retryAfter ? `, retry after ${retryAfter.slice(0, 10)}s` : ''}${suffix}`;
  if (status >= 500) return `Resend service error (${status}), will retry later`;
  return `Resend returned HTTP ${status}${suffix}`;
}

async function sendViaSmtp(
  payload: EnquiryEmailPayload,
  env: NodeJS.ProcessEnv
): Promise<EmailDeliveryOutcome> {
  const config = readSmtpConfig(env);
  if (!config) {
    return {
      ok: false,
      reason: 'not_configured',
      detail: 'SMTP_USER or SMTP_APP_PASSWORD is not configured on the server.',
    };
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    // Port 587 (STARTTLS): refuse to send credentials unless the connection is upgraded to TLS.
    requireTLS: config.port !== 465,
    tls: { minVersion: 'TLSv1.2' },
    auth: {
      user: config.user,
      pass: config.pass,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });

  try {
    const info = await transporter.sendMail({
      from: {
        name: 'Dipali Telecom Website',
        address: config.user,
      },
      to: config.receiver,
      replyTo: payload.replyTo,
      subject: stripEmailHeaderChars(payload.subject),
      text: payload.text,
      html: payload.html,
    });

    const accepted = Array.isArray(info.accepted)
      ? info.accepted.map((addr) => String(addr).toLowerCase())
      : [];
    if (!accepted.includes(config.receiver.toLowerCase())) {
      return {
        ok: false,
        reason: 'send_failed',
        detail: 'SMTP server did not confirm recipient acceptance.',
      };
    }

    return {
      ok: true,
      messageId: String(info.messageId || 'accepted'),
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unknown SMTP error';
    return {
      ok: false,
      reason: 'send_failed',
      detail: errMsg,
    };
  } finally {
    transporter.close();
  }
}
