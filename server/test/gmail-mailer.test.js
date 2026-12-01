// Use a fake SMTP transport so Gmail configuration tests never send real messages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGmailMailer } from '../src/notifications/gmail-mailer.js';
import { createMailer } from '../src/notifications/mailer.js';

const env = { GMAIL_USER: 'sender@gmail.com', GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop' };
const saved = { senderAddress: 'sender@gmail.com', recipientAddress: 'recipient@example.test' };

test('Gmail uses TLS, server credentials, and the saved envelope without exposing its password', async () => {
  let options, message, verified = false;
  const mailer = createGmailMailer(env, { load: async () => saved }, (config) => {
    options = config;
    return { async verify() { verified = true; },
      async sendMail(input) { message = input; return { accepted: [input.to], messageId: 'gmail-id' }; } };
  });
  assert.equal(options.host, 'smtp.gmail.com');
  assert.equal(options.port, 465);
  assert.equal(options.secure, true);
  assert.equal(options.auth.user, env.GMAIL_USER);
  assert.equal(options.auth.pass, 'abcdefghijklmnop');
  assert.equal(options.tls?.rejectUnauthorized, undefined);
  assert.equal(mailer.settings().ready, true);
  assert.doesNotMatch(JSON.stringify(mailer.settings()), /password|abcdefghijklmnop/i);
  await mailer.verify();
  assert.equal(verified, true);
  assert.equal(message, undefined, 'Verifying credentials sends no email');
  assert.equal(await mailer.send({ subject: 'Example', text: 'Test', to: 'ignored@example.test', from: 'ignored@example.test' }), 'gmail-id');
  assert.equal(message.to, saved.recipientAddress);
  assert.equal(message.from, env.GMAIL_USER);
  await assert.rejects(mailer.send({}, { ...saved, senderAddress: 'different@gmail.com' }), /Save the sender/);
});

test('missing Gmail credentials keep the API usable and fail sending clearly', async () => {
  const mailer = createGmailMailer({ GMAIL_USER: 'sender@gmail.com' }, {}, () => { throw new Error('Must not connect'); });
  assert.equal(mailer.settings().ready, false);
  await assert.rejects(mailer.send({}), /Add GMAIL_APP_PASSWORD/);
  await assert.rejects(mailer.verify(), /Add GMAIL_APP_PASSWORD/);
  assert.throws(() => createMailer({ EMAIL_PROVIDER: 'unknown' }), /EMAIL_PROVIDER/);
});

test('Gmail login and recipient errors are sanitized and do not fall back to local delivery', async () => {
  for (const code of ['EAUTH', 'ECONNECTION', 'rejected']) {
    const mailer = createGmailMailer(env, { load: async () => saved }, () => ({
      async sendMail() {
        if (code === 'rejected') return { accepted: [], rejected: [saved.recipientAddress] };
        throw Object.assign(new Error('private password details'), { code });
      },
    }));
    await assert.rejects(mailer.send({}), (error) => {
      assert.equal(error.status, 503);
      assert.doesNotMatch(error.message, /private password details/);
      assert.match(error.message, code === 'EAUTH' ? /Gmail rejected the login/ : /Gmail could not accept/);
      return true;
    });
  }
});
