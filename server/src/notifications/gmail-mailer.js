// Gmail credentials stay on the server. Changing the sender account requires its own app password.
import nodemailer from 'nodemailer';
import { HttpError } from '../errors.js';
import { emailAddress } from './settings-store.js';

export function createGmailMailer(env = process.env, settingsStore, createTransport = nodemailer.createTransport) {
  const user = emailAddress(env.GMAIL_USER, 'Gmail sender').toLowerCase();
  const password = (env.GMAIL_APP_PASSWORD || '').replace(/\s/g, '');
  const transport = password ? createTransport({
    host: 'smtp.gmail.com', port: 465, secure: true,
    auth: { user, pass: password },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    disableFileAccess: true, disableUrlAccess: true,
  }) : null;
  return {
    settings() { return { mode: 'gmail', ready: Boolean(transport), authenticatedSender: user }; },
    async verify() {
      if (!transport) throw new HttpError(503, 'Add GMAIL_APP_PASSWORD to the local .env file and recreate the API container.');
      try { await transport.verify(); }
      catch { throw new HttpError(503, 'Could not verify Gmail. Check the account, App Password, and network connection.'); }
    },
    async send(message, savedSettings) {
      if (!transport) throw new HttpError(503, 'Add GMAIL_APP_PASSWORD to the local .env file and recreate the API container.');
      const settings = savedSettings ?? await settingsStore.load();
      if (settings.senderAddress?.toLowerCase() !== user) {
        throw new HttpError(400, 'Save the sender address shown under Connected Gmail account before sending.');
      }
      const recipient = emailAddress(settings.recipientAddress, 'recipient');
      try {
        const result = await transport.sendMail({ ...message, from: user, to: recipient,
          signal: AbortSignal.timeout(20000) });
        if (!result.accepted?.length || result.rejected?.length) throw new Error('Recipient rejected');
        return result.messageId;
      } catch (error) {
        throw new HttpError(503, error.code === 'EAUTH'
          ? 'Gmail rejected the login. Check the sender account and its Google App Password, then recreate the API container.'
          : 'Gmail could not accept the email. Check the connection and recipient address, then retry.');
      }
    },
  };
}
