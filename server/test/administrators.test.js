// Use a separate schema so access changes never touch real accounts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { createApp } from '../src/app.js';
import { installSchema } from '../src/install-schema.js';

test('admins can manage verified teammates and revoked access takes effect on the next request', async () => {
  const db = new pg.Pool();
  const schema = 'admins_' + randomUUID().replaceAll('-', '');
  await db.query(`CREATE SCHEMA ${schema}`);
  const pool = new pg.Pool({ options: `-c search_path=${schema}` });
  let server;
  try {
    await installSchema(pool, 'umbc', 'owner');
    const arcgis = { memberUsername: async name => {
      if (name === 'newperson') return 'NewPerson';
      throw Object.assign(new Error('Unknown UMBC member'), { status: 404 });
    }, inspector: async username => ({ username, orgId: 'umbc' }) };
    server = createApp(pool, arcgis).listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api`;
    function request(user, path, body) {
      return fetch(base + path, {
        method: body ? 'PUT' : 'GET',
        headers: { Authorization: `Bearer ${user}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
    }
    const change = (actor, username, isAdmin) => request(actor, '/administrators', { username, isAdmin });
    assert.equal((await fetch(base + '/administrators')).status, 401);
    assert.equal((await request('alice', '/administrators')).status, 403);
    assert.equal((await change('alice', 'alice', true)).status, 403);
    assert.equal((await change('owner', 'unknown', true)).status, 404);
    await pool.query("INSERT INTO app_accounts VALUES ('other', 'elsewhere', true)");
    assert.equal((await change('owner', 'elsewhere', true)).status, 404);
    for (const user of ['alice', 'bob']) assert.equal((await request(user, '/session')).status, 200);
    const list = await (await request('owner', '/administrators')).json();
    assert.deepEqual(list, { admins: [{ username: 'owner' }], inspectors: ['alice', 'bob'] });
    assert.equal((await change('owner', 'alice', 'yes')).status, 400);
    assert.equal((await change('owner', 'alice', true)).status, 204);
    assert.equal((await (await request('alice', '/session')).json()).user.role, 'administrator');
    assert.equal((await change('alice', 'owner', false)).status, 204);
    await installSchema(pool, 'umbc', 'owner');
    assert.equal((await request('owner', '/administrators')).status, 403);
    assert.equal((await change('alice', 'newperson', true)).status, 204);
    assert.equal((await (await request('NewPerson', '/session')).json()).user.role, 'administrator');
    assert.equal((await change('alice', 'alice', false)).status, 409);
    assert.equal((await change('alice', 'bob', true)).status, 204);
    const results = await Promise.all([change('alice', 'bob', false), change('bob', 'alice', false)]);
    assert.deepEqual(results.map(r => r.status).sort(), [204, 403]);
    const revoked = results[0].status === 204 ? 'bob' : 'alice';
    assert.equal((await request(revoked, '/administrators')).status, 403);
    assert.equal((await request(revoked, '/email-settings')).status, 403);
    assert.equal((await (await request(revoked, '/session')).json()).user.role, 'inspector');
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    await pool.end();
    await db.query(`DROP SCHEMA ${schema} CASCADE`);
    await db.end();
  }
});
