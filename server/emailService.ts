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
  messageId: string;
}

export interface EmailSendFailure {
  ok: false;
  reason: 'not_configured' | 'send_failed';
  detail: string;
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

export async function sendEnquiryEmail(
  payload: EnquiryEmailPayload,
  env: NodeJS.ProcessEnv = process.env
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
