// Settings use an isolated schema; SMTP is mocked so these tests send no email.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { createApp } from '../src/app.js';
import { HttpError } from '../src/errors.js';
import { installSchema } from '../src/install-schema.js';
import { createSettingsStore } from '../src/notifications/settings-store.js';
import { createFailureEmail } from '../src/notifications/failure-email.js';

test('admins save durable notification settings, reject stale edits, and keep inspection preview protected', async () => {
  const admin = new pg.Pool();
  const schema = `settings_test_${randomUUID().replaceAll('-', '')}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new pg.Pool({ options: `-c search_path=${schema}` });
  let server;
  try {
    await installSchema(pool, 'umbc', 'admin_user');
    const settingsStore = createSettingsStore(pool, {});
    const arcgis = { async inspector(token) {
      if (token === 'outside') throw new HttpError(403, 'Account outside the organization.');
      return { username: token, orgId: 'umbc' };
    } };
    let lastMessage, fail = false;
    const mailer = { async send(message) {
      if (fail) throw new Error('SMTP offline: private details');
      lastMessage = message;
    } };
    server = createApp(pool, arcgis, { allowWrites: false, mailer, settingsStore }).listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    async function request(method, path = '', body, token = 'admin_user') {
      const response = await fetch(base + '/api/email-settings' + path, { method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: response.status, body: await response.json() };
    }
    for (const [method, path] of [['GET', ''], ['PUT', ''], ['POST', '/test'], ['PUT', '/sender'], ['DELETE', '/sender']]) {
      assert.equal((await request(method, path, undefined, '')).status, 401);
      assert.equal((await request(method, path, undefined, 'outside')).status, 403);
      assert.equal((await request(method, path, undefined, 'member')).status, 403);
    }
    const initial = (await request('GET')).body;
    assert.equal(initial.version, 0);
    assert.equal(initial.reportTitle, 'Inspection report');
    assert.equal(initial.reportFooter, '');
    assert.equal((await pool.query('SELECT count(*)::int AS total FROM notification_settings')).rows[0].total, 0);
    const input = { ...initial, senderAddress: 'sender@example.test', recipientAddress: 'azaghab2@umbc.edu',
      defaultSubject: 'BMP follow-up needed', defaultMessage: 'Please review this facility.\nThank you.',
      reportTitle: 'UMBC inspection summary', reportFooter: 'Reviewed by Facilities.' };
    for (const bad of [{ recipientAddress: 'invalid' }, { senderAddress: 'a@b.test\r\nBcc: c@d.test' },
      { defaultSubject: 'bad\nsubject' }, { defaultSubject: '' }, { defaultMessage: ' ' },
      { defaultMessage: 'x'.repeat(10001) }, { reportTitle: ' ' }, { reportTitle: 'two\nlines' },
      { reportTitle: 'x'.repeat(121) }, { reportFooter: null }, { reportFooter: 'x'.repeat(1001) }, { version: -1 }]) {
      assert.equal((await request('PUT', '', { ...input, ...bad })).status, 400);
    }
    const saved = await request('PUT', '', input);
    assert.equal(saved.status, 200);
    assert.equal(saved.body.version, 1);
    assert.equal(saved.body.updatedBy, 'admin_user');
    assert.equal(lastMessage, undefined, 'Saving does not send email');
    const reloaded = await createSettingsStore(pool, { EMAIL_FROM: 'changed@example.test' }).load();
    assert.equal(reloaded.recipientAddress, input.recipientAddress);
    assert.equal(reloaded.defaultMessage, input.defaultMessage);
    assert.equal(reloaded.senderAddress, input.senderAddress);
    assert.equal(reloaded.reportTitle, input.reportTitle);
    assert.equal(reloaded.reportFooter, input.reportFooter);
    assert.equal((await request('PUT', '', input)).status, 409);
    const concurrent = await Promise.all([
      request('PUT', '', { ...saved.body, defaultSubject: 'First edit' }),
      request('PUT', '', { ...saved.body, defaultSubject: 'Second edit' }),
    ]);
    assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 409]);
    const current = (await request('GET')).body;
    const { reportTitle, reportFooter, ...emailOnly } = current;
    const legacy = await request('PUT', '', emailOnly);
    assert.equal(legacy.body.reportTitle, reportTitle);
    assert.equal(legacy.body.reportFooter, reportFooter);
    const invalid = await request('PUT', '', { ...legacy.body, recipientAddress: 'other@example.test', reportTitle: '' });
    assert.equal(invalid.status, 400);
    assert.deepEqual((await request('GET')).body, legacy.body);
    assert.equal((await request('PUT', '', { ...legacy.body, reportFooter: '' })).body.reportFooter, '');
    const email = createFailureEmail({ id: 'EXAMPLE', status: 'submitted', inspectionDate: '2026-11-14',
      facility: { bmpId: 'BMP-1', assetTag: 'TAG-1' }, notes: 'Clear inlet.',
      result: { status: 'fail', reasons: ['Maintenance needed.'] } }, current);
    assert.ok(email.subject.startsWith(current.defaultSubject));
    assert.match(email.subject, /BMP-1 - 2026-11-14/);
    assert.ok(email.text.includes(input.defaultMessage));
    assert.match(email.text, /Asset tag: TAG-1/);
    assert.match(email.text, /Maintenance needed/);
    assert.equal((await request('POST', '/test')).status, 200);
    assert.equal(lastMessage.subject, `[TEST] ${current.defaultSubject}`);
    fail = true;
    const failed = await request('POST', '/test');
    assert.equal(failed.status, 503);
    assert.doesNotMatch(failed.body.message, /private details/);
    const blocked = await fetch(base + '/api/inspections', { method: 'POST' });
    assert.equal(blocked.status, 403);
    assert.equal((await pool.query('SELECT count(*)::int AS total FROM inspections')).rows[0].total, 0);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await pool.end();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
});
