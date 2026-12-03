// Exercise the app and ArcGIS adapter together without sending edits to the campus layer.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { createApp } from '../src/app.js';
import { createArcgis } from '../src/arcgis.js';

test('verified users read records and only authorized administrators can update approved GIS attributes', async () => {
  const pool = new pg.Pool();
  const textField = (name, extra = {}) => ({ name, alias: name, type: 'esriFieldTypeString', editable: true, length: 255, ...extra });
  const metadata = { objectIdField: 'OBJECTID', capabilities: 'Query,Update', globalIdField: 'GlobalID',
    fields: [textField('MS4__BMP_ID'), textField('BMP_Name', { length: 25 }), textField('SWM_Tracki', { editable: false }),
      textField('SiteCondition', { type: 'esriFieldTypeSmallInteger', domain: { codedValues: [{ code: 1, name: 'OK' }, { code: 2, name: 'Needs attention' }] } }),
      textField('Plan_URL'), textField('GlobalID'), textField('Other')] };
  const attributes = { OBJECTID: 20, GlobalID: 'unique', MS4__BMP_ID: 'TEST-FACILITY', BMP_Name: 'Example pond', SiteCondition: 1, Plan_URL: null };
  let writes = 0;
  const config = { orgId: 'test-facilities', layerUrl: 'https://example.test/FeatureServer/10', statusField: 'SiteCondition' };
  const arcgis = createArcgis(config, async (url, options) => {
    const token = options.body.get('token');
    let data = metadata;
    if (url.endsWith('/self')) data = { username: token, orgId: token === 'outside' ? 'other' : config.orgId };
    if (url.endsWith('/query')) data = { features: [{ attributes: { ...attributes } }] };
    if (options.body.get('returnIdsOnly') === 'true') data = { objectIds: [20] };
    if (url.endsWith('/updateFeatures')) {
      assert.equal(token, 'owner');
      const [feature] = JSON.parse(options.body.get('features'));
      assert.deepEqual(Object.keys(feature), ['attributes']);
      assert.equal(feature.attributes.OBJECTID, 20);
      writes++;
      if (feature.attributes.BMP_Name === 'GIS denied') data = { updateResults: [{ success: false, error: { code: 403 } }] };
      else {
        Object.assign(attributes, feature.attributes);
        data = { updateResults: [{ success: true, objectId: 20 }] };
      }
    }
    return { ok: true, json: async () => data };
  });
  // Application-role reads are stubbed. Use real database locks for concurrent edits.
  const accessPool = { query: async (_, values) => ({ rows: [{ is_admin: values[1] === 'owner' }] }), connect: () => pool.connect() };
  const server = createApp(accessPool, arcgis).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}/api/facilities/TEST-FACILITY`;
  const request = (token, body) => fetch(url, {
    method: body ? 'PATCH' : 'GET', headers: { ...(token && { Authorization: 'Bearer ' + token }), 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  try {
    const directory = url.slice(0, url.lastIndexOf('/'));
    assert.equal((await fetch(directory)).status, 401);
    assert.deepEqual(await (await fetch(directory, { headers: { Authorization: 'Bearer member' } })).json(),
      [{ bmpId: 'TEST-FACILITY', bmpName: 'Example pond' }]);
    assert.equal((await request('')).status, 401);
    assert.equal((await request('outside')).status, 403);
    const original = await (await request('member')).json();
    const edit = changes => ({ changes, revision: original.revision });
    assert.equal(original.fields.find(f => f.kind === 'status').options[1].label, 'Needs attention');
    assert.equal((await request('member', edit({ BMP_Name: 'test' }))).status, 403);
    for (const key of ['MS4__BMP_ID', 'OBJECTID', 'GlobalID', 'SWM_Tracki', 'Other', 'geometry']) {
      assert.equal((await request('owner', edit({ [key]: 'changed' }))).status, 403);
    }
    for (const changes of [{ BMP_Name: ' ' }, { BMP_Name: 'X'.repeat(26) }, { SiteCondition: '9' },
      { Plan_URL: 'javascript:alert(1)' }, { Plan_URL: 'https://user:password@example.test' }]) {
      assert.equal((await request('owner', edit(changes))).status, 400);
    }
    assert.equal(writes, 0);
    assert.equal((await request('owner', edit({ BMP_Name: 'GIS denied' }))).status, 403);
    const changes = { BMP_Name: 'Updated pond', SiteCondition: '2', Plan_URL: 'https://example.test/plan' };
    const concurrent = await Promise.all([request('owner', edit(changes)), request('owner', edit(changes))]);
    assert.deepEqual(concurrent.map(r => r.status).sort(), [204, 409]);
    assert.equal(writes, 2);
    const updated = await (await request('member')).json();
    assert.equal(updated.facility.bmpName, 'Updated pond');
    assert.equal(attributes.SiteCondition, 2);
    assert.equal(updated.fields.find(f => f.kind === 'link').value, changes.Plan_URL);
    assert.equal((await request('owner', { revision: updated.revision, changes: { Plan_URL: '' } })).status, 204);
    assert.equal(attributes.Plan_URL, null);
    metadata.capabilities = 'Query';
    const readOnly = await (await request('owner')).json();
    assert.ok(readOnly.fields.every(f => !f.editable));
    assert.equal((await request('owner', { revision: readOnly.revision, changes })).status, 403);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await pool.end();
  }
});
