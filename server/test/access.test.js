// Exercise the real auth middleware with controlled ArcGIS identities, never real accounts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { HttpError } from '../src/errors.js';
import { rolePermissions } from '../src/access.js';

// No accounts have been granted access through the UI in these middleware tests.
const emptyAccounts = { query: async () => ({ rows: [] }) };

test('the server assigns app roles and rejects client-supplied administrator claims', async () => {
  const arcgis = { async inspector(token) {
    if (token === 'expired') throw new HttpError(401, 'Session expired.');
    if (token === 'outside') throw new HttpError(403, 'Wrong organization.');
    return { username: token, name: 'Test user', orgId: 'umbc', role: 'administrator' };
  } };
  let writes = 0;
  const settingsStore = { load: async () => ({ defaultSubject: 'Test', defaultMessage: 'Example' }),
    save: async () => { writes++; return {}; } };
  const mailer = { send: async () => { throw new Error('Tests must not send mail'); } };
  const server = createApp({ query: async (_, values) => ({ rows: [{ is_admin: values[1] === 'owner' }] }) }, arcgis, { settingsStore, mailer }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function request(path, token, method = 'GET', body) {
    const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}), 'X-Role': 'administrator', 'X-Username': 'owner' },
    body: body ? JSON.stringify(body) : undefined });
    return { status: response.status, body: await response.json(), cache: response.headers.get('cache-control') };
  }
  try {
    assert.equal((await request('/api/session')).status, 401);
    assert.equal((await request('/api/session', 'expired')).status, 401);
    assert.equal((await request('/api/session', 'outside')).status, 403);
    const inspector = await request('/api/session', 'member');
    assert.equal(inspector.body.user.role, 'inspector');
    assert.equal(inspector.body.user.username, 'member');
    assert.equal(inspector.cache, 'no-store');
    assert.deepEqual(inspector.body.user.permissions, rolePermissions.inspector);
    assert.equal((await request('/api/session', 'Owner')).body.user.role, 'inspector', 'Usernames match exactly');
    const admin = await request('/api/session', 'owner');
    assert.equal(admin.body.user.role, 'administrator');
    assert.deepEqual(admin.body.user.permissions, rolePermissions.administrator);
    for (const [method, path] of [['GET', '/api/email-settings'], ['PUT', '/api/email-settings'], ['POST', '/api/email-settings/test']]) {
      assert.equal((await request(path, 'member', method, method === 'GET' ? undefined : { role: 'administrator', username: 'owner' })).status, 403);
      assert.equal((await request(path, 'outside', method)).status, 403);
    }
    assert.equal(writes, 0);
    assert.equal((await request('/api/email-settings', 'owner')).status, 200);
    assert.equal((await request('/api/email-settings', 'owner', 'PUT', {})).status, 200);
    assert.equal(writes, 1);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('an installation with no configured admins gives nobody admin access', async () => {
  const server = createApp(emptyAccounts, { inspector: async () => ({ username: 'owner', orgId: 'umbc' }) })
    .listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const headers = { Authorization: 'Bearer valid' };
    assert.equal((await (await fetch(base + '/api/session', { headers })).json()).user.role, 'inspector');
    assert.equal((await fetch(base + '/api/email-settings', { headers })).status, 403);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
