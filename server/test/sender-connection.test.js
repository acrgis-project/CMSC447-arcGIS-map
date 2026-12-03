import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { managedMailer } from '../src/notifications/sender-connection.js';

test('only a verified replacement takes over; disconnect stays disconnected', async () => {
  let row, delivered;
  const pool = { async query(sql, args) {
    if (sql.startsWith('SELECT')) return { rows: row ? [row] : [] };
    row = { address: args?.[0] ?? null, credential: args?.[1] ?? null, verified_at: args ? new Date() : null };
  } };
  const env = { SENDER_ENCRYPTION_KEY: randomBytes(32).toString('base64') };
  const fallback = { settings: () => ({ mode: 'local-test' }) };
  const password = 'abcdefghijklmnop';
  const gmail = config => ({
    async verify() { assert.equal(config.GMAIL_APP_PASSWORD, password); },
    async send(_, settings) { assert.equal(config.GMAIL_APP_PASSWORD, password); delivered = settings.senderAddress; },
  });
  const mailer = managedMailer(pool, fallback, env, gmail);
  assert.equal((await mailer.settings()).mode, 'local-test');
  await mailer.connect({ address: 'sender@example.test', password });
  assert.equal(row.credential.includes(Buffer.from(password)), false);
  assert.equal(JSON.stringify(await mailer.settings()).includes(password), false);
  await assert.rejects(mailer.connect({ address: 'other@example.test', password: 'x'.repeat(16) }));
  await mailer.send({}, {});
  assert.equal(delivered, 'sender@example.test');
  await mailer.disconnect();
  await assert.rejects(mailer.send({}, {}), { status: 503 });
  assert.equal(row.credential, null);
  const locked = managedMailer(pool, fallback, { ...env, MAILPIT_ONLY: 'true' }, gmail);
  await assert.rejects(locked.connect({ address: delivered, password }), { status: 503 });
});
