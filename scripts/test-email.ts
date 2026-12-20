/**
 * Sends ONE test email using the SMTP settings in your local .env.
 * Run:  bun run test:email
 * Never prints the app password. Prints a plain-language diagnosis on failure.
 */
import dotenv from 'dotenv';
import {
  describeEmailNotConfigured,
  getEmailProvider,
  isEmailConfigured,
  readResendConfig,
  readSmtpConfig,
  sendEnquiryEmail,
} from '../server/emailService';
import { buildEnquiryEmailPayload } from '../src/shared/domainLogic';

dotenv.config();

async function testResend() {
  const cfg = readResendConfig();
  console.log('=== Dipali Telecom - Resend (HTTPS) email test ===\n');
  if (!cfg) {
    console.log(`FAIL  ${describeEmailNotConfigured()}`);
    console.log('      Set RESEND_API_KEY (starts with re_) and RESEND_FROM_EMAIL (an address on your verified Resend domain).');
    process.exitCode = 1;
    return;
  }
  // The key itself is never printed.
  console.log(`From: ${cfg.fromAddress}  To: ${cfg.receiver}  API key: set (${cfg.apiKey.length} characters, hidden)\n`);
  const payload = buildEnquiryEmailPayload({
    name: 'Test Customer (ignore)',
    phone: '+919999999999',
    category: 'General Enquiry',
    subject: 'Resend test from Dipali Telecom website',
    message: 'This is a test email sent by "bun run test:email". It does not create an enquiry.',
    referenceId: 'enq-test0000',
  });
  const result = await sendEnquiryEmail(payload);
  if (result.ok) {
    console.log(`PASS  Resend ACCEPTED the email (id ${result.messageId}) for ${cfg.receiver}.`);
    console.log('      "Accepted" is not "delivered": open the inbox (also Spam) and the Resend dashboard > Emails to confirm Delivered.');
    return;
  }
  console.log(`FAIL  ${result.reason}: ${result.detail}`);
  process.exitCode = 1;
}

async function main() {
  if (getEmailProvider() === 'resend') return testResend();
  if (getEmailProvider() === null || !isEmailConfigured() && getEmailProvider() !== 'smtp') {
    console.log(`FAIL  ${describeEmailNotConfigured()}`);
    process.exitCode = 1;
    return;
  }
  const cfg = readSmtpConfig();
  console.log('=== Dipali Telecom - SMTP (legacy, local only) email test ===\n');
  if (!cfg) {
    console.log('FAIL  SMTP_USER or SMTP_APP_PASSWORD is missing / still a placeholder in .env.');
    console.log('      Fill SMTP_USER (your Gmail) and SMTP_APP_PASSWORD (16-character Google App Password).');
    process.exitCode = 1;
    return;
  }
  console.log(`Host: ${cfg.host}:${cfg.port}  User: ${cfg.user}  Receiver: ${cfg.receiver}`);
  console.log(`App password length: ${cfg.pass.length} (a Google App Password has exactly 16 characters)\n`);
  if (cfg.pass.length !== 16) console.log('WARN  App password is not 16 characters. Re-copy it from Google (spaces are fine, they are removed).\n');

  const payload = buildEnquiryEmailPayload({
    name: 'Test Customer (ignore)',
    phone: '+919999999999',
    category: 'General Enquiry',
    subject: 'SMTP test from Dipali Telecom website',
    message: 'This is a test email sent by "bun run test:email". If you can read this, enquiry emails will reach you.',
    referenceId: 'enq-test0000',
  });
  const result = await sendEnquiryEmail(payload);
  if (result.ok) {
    console.log(`PASS  Email accepted by the SMTP server for ${cfg.receiver}.`);
    console.log('      Now open that Gmail inbox (also check Spam) and confirm the email arrived.');
    return;
  }
  console.log(`FAIL  ${result.reason}: ${result.detail}\n`);
  const d = result.detail.toLowerCase();
  if (d.includes('535') || d.includes('invalid login') || d.includes('username and password'))
    console.log('Meaning: Gmail rejected the login. Use a Google *App Password* (not your normal password), with 2-Step Verification ON, for the same Gmail as SMTP_USER.');
  else if (d.includes('econnrefused') || d.includes('etimedout') || d.includes('timeout') || d.includes('greeting'))
    console.log('Meaning: could not reach the SMTP server. Check internet/firewall; try SMTP_PORT=465 (default) or 587. Some hosting providers block SMTP ports.');
  else if (d.includes('certificate') || d.includes('tls') || d.includes('ssl'))
    console.log('Meaning: TLS problem. Antivirus/proxy may intercept HTTPS/SMTP. Try another network.');
  process.exitCode = 1;
}

main().catch((e) => {
  console.error('Crashed:', e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
