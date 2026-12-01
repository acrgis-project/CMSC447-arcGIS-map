import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestMailer } from '../src/notifications/mailer.js';
import { createInspectionEmail } from '../src/notifications/inspection-email.js';

test('test email accepts only local hosts and a single .test recipient', () => {
  assert.ok(createTestMailer({}).send);
  for (const env of [
    { SMTP_HOST: 'smtp.example.com' }, { EMAIL_TEST_TO: 'someone@umbc.edu' },
    { EMAIL_TEST_TO: 'one@example.test,two@example.test' },
    { EMAIL_TEST_TO: 'one@example.test\r\nBcc: two@example.test' },
  ]) assert.throws(() => createTestMailer(env), /local SMTP host and a .test recipient/);
});

test('the sender can be configured without changing the local test recipient', () => {
  const mailer = createTestMailer({});
  mailer.setSender('  sender@umbc.edu  ');
  assert.equal(mailer.settings().senderAddress, 'sender@umbc.edu');
  assert.equal(mailer.settings().testRecipient, 'stormwater-test@example.test');
  for (const value of ['', null, 'bad address', 'one@example.test,two@example.test', 'Name <one@example.test>',
    'one@example.test\r\nBcc: two@example.test', 'x'.repeat(255) + '@example.test']) {
    assert.throws(() => mailer.setSender(value), /valid sender email/);
    assert.equal(mailer.settings().senderAddress, 'sender@umbc.edu');
  }
  assert.equal(createTestMailer({}).settings().senderAddress, 'stormwater@example.test');
});

test('a notification storage failure returns a delivery error without throwing away the submission', async () => {
  const notification = createInspectionEmail({ connect: async () => { throw new Error('Database offline'); } }, {});
  assert.deepEqual(await notification.send({ id: 'test', status: 'submitted', result: { status: 'fail' } }), { status: 'failed' });
  assert.deepEqual(await notification.send({ status: 'draft', result: { status: 'fail' } }), { status: 'skipped' });
});
