// Local SMTP delivery. Mailpit captures these messages instead of forwarding them.
import nodemailer from 'nodemailer';
import { HttpError } from '../errors.js';
import { createGmailMailer } from './gmail-mailer.js';

// Select the provider explicitly. A Gmail error must never silently fall back to Mailpit.
export function createMailer(env = process.env, settingsStore) {
  const provider = env.EMAIL_PROVIDER || 'mailpit';
  if (provider === 'disconnected') return {
    settings: () => ({ mode: 'disconnected', ready: false }),
    async send() { throw new HttpError(503, 'Connect a sender in System settings.'); },
  };
  if (provider === 'gmail') return createGmailMailer(env, settingsStore);
  if (provider === 'mailpit') return createTestMailer(env, settingsStore);
  throw new Error('EMAIL_PROVIDER must be mailpit or gmail.');
}

// Accept one plain address. Display names and extra email headers are not settings.
function senderAddress(value) {
  const address = typeof value === 'string' ? value.trim() : '';
  if (address.length > 254 || /[\r\n]/.test(value ?? '')
    || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(address)) {
    throw new HttpError(400, 'Enter one valid sender email address.');
  }
  return address;
}

export function createTestMailer(env = process.env, settingsStore) {
  const host = env.SMTP_HOST || 'mailpit';
  let from = senderAddress(env.EMAIL_FROM || 'stormwater@example.test');
  const to = env.EMAIL_TEST_TO || 'stormwater-test@example.test';
  if (!['mailpit', 'localhost', '127.0.0.1'].includes(host)
    || !/^[a-z0-9._+-]+@[a-z0-9.-]+\.test$/i.test(to)) {
    throw new Error('Test email requires a local SMTP host and a .test recipient.');
  }
  const transport = nodemailer.createTransport({
    host, port: 1025, secure: false, ignoreTLS: true,
    connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 10000,
    disableFileAccess: true, disableUrlAccess: true,
  });
  return {
    settings() { return { senderAddress: from, testRecipient: to, mode: 'local-test', ready: true }; },
    // Temporary settings are shared by this API instance and reset when it restarts.
    setSender(address) { from = senderAddress(address); },
    async send(message, savedSettings) {
      const settings = savedSettings ?? (settingsStore ? await settingsStore.load() : null);
      // Even real addresses are captured locally: this transport cannot use an external SMTP host.
      const result = await transport.sendMail({ ...message,
        from: settings?.senderAddress ?? from, to: settings?.recipientAddress ?? to,
        signal: AbortSignal.timeout(10000) });
      if (!result.accepted?.length || result.rejected?.length) {
        throw new Error('The test inbox did not accept the message.');
      }
      return result.messageId;
    },
  };
}
