import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { createApp } from '../src/app.js';
import { installSchema } from '../src/install-schema.js';

test('multiple private photos persist as inspection references with authorized previews', async () => {
  const admin = new pg.Pool();
  const schema = `photo_test_${randomUUID().replaceAll('-', '')}`;
  const storageDir = await mkdtemp(join(tmpdir(), 'inspection-photos-'));
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new pg.Pool({ options: `-c search_path=${schema}` });
  let server;
  try {
    await installSchema(pool);
    const inspectionId = randomUUID();
    await pool.query(`INSERT INTO inspections (id, facility_source, facility_id, facility,
      inspector_username, inspector_org_id, inspector_name, inspection_date)
      VALUES ($1,'test','BMP-1','{}','alice','umbc','Alice','2026-10-22')`, [inspectionId]);
    server = createApp(pool, { inspector: async (token) => ({ username: token, orgId: 'umbc' }) },
      { photoStorageDir: storageDir }).listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api/inspections/${inspectionId}/photos`;
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Zl2VHMAAAAASUVORK5CYII=', 'base64');
    const call = (path = '', options = {}, user = 'alice') => fetch(base + path, {
      ...options, headers: { Authorization: `Bearer ${user}`, ...options.headers },
    });
    assert.equal((await call('', { method: 'POST', headers: { 'Content-Type': 'image/png', 'X-File-Name': 'fake.png' },
      body: Buffer.from('not a real png') })).status, 400);
    assert.equal((await call('', { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: png }, 'bob')).status, 404);
    const created = [];
    for (const name of ['first.png', 'second.png']) {
      const response = await call('', { method: 'POST', headers: { 'Content-Type': 'image/png',
        'X-File-Name': encodeURIComponent(name) }, body: png });
      assert.equal(response.status, 201);
      created.push((await response.json()).photo);
    }
    assert.notEqual(created[0].id, created[1].id);
    assert.deepEqual(created.map((item) => item.inspectionId), [inspectionId, inspectionId]);
    assert.equal((await call('', {}, 'bob')).status, 404);
    const listed = (await (await call()).json()).photos;
    assert.equal(listed.length, 2);
    assert.deepEqual(new Set(listed.map((item) => item.name)), new Set(['first.png', 'second.png']));
    const preview = await call(`/${created[0].id}`);
    assert.equal(preview.headers.get('content-type'), 'image/png');
    assert.deepEqual(Buffer.from(await preview.arrayBuffer()), png);
    assert.equal((await call(`/${created[0].id}`, {}, 'bob')).status, 404);
    assert.equal((await call(`/${randomUUID()}`)).status, 404);
    const rows = await admin.query(`SELECT inspection_id, storage_key FROM ${schema}.inspection_photos`);
    assert.equal(rows.rowCount, 2);
    assert.ok(rows.rows.every((row) => row.inspection_id === inspectionId));
    assert.equal((await readdir(storageDir)).length, 2);
    await pool.query("UPDATE inspections SET status='submitted' WHERE id=$1", [inspectionId]);
    assert.equal((await call('', { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: png })).status, 409);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await pool.end();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
    await rm(storageDir, { recursive: true, force: true });
  }
});
