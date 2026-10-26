// Run against an isolated PostgreSQL schema; ArcGIS responses are controlled test data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createApp } from '../src/app.js';
import { createArcgis } from '../src/arcgis.js';
import { installSchema } from '../src/install-schema.js';

test('preview mode blocks writes before authentication or database access', async () => {
  const fail = () => { throw new Error('Preview must not reach the database or ArcGIS.'); };
  const server = createApp({ query: fail }, { inspector: fail }, { allowWrites: false }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    for (const method of ['POST', 'PATCH', 'DELETE']) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api/inspections`, { method });
      assert.equal(response.status, 403);
    }
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('ArcGIS rejects expired tokens and accounts outside our organization', async () => {
  const config = { orgId: 'umbc', appOrigin: 'http://localhost:5173/' };
  const reply = (data) => async () => ({ ok: true, json: async () => data });
  await assert.rejects(createArcgis(config, reply({ error: { code: 498 } })).inspector('expired'), { status: 401 });
  await assert.rejects(createArcgis(config, reply({ username: 'other', orgId: 'elsewhere' })).inspector('other'), { status: 403 });
  await assert.rejects(createArcgis(config, reply({})).inspector('app-token'), { status: 401 });
  assert.equal((await createArcgis(config, reply({ username: 'inspector', orgId: 'umbc' })).inspector('valid')).username, 'inspector');
});

test('facility location comes from the ArcGIS field or WGS84 geometry', async () => {
  const metadata = { globalIdField: 'GlobalID', fields: [
    { name: 'MS4__BMP_ID' }, { name: 'BMP_Name' }, { name: 'Facility_T' },
    { name: 'Asset_Tag' }, { name: 'Site_Address', alias: 'Site Address' },
  ] };
  let address = 'Campus entrance';
  const requests = [];
  const arcgis = createArcgis({ layerUrl: 'https://example.test/FeatureServer/16' }, async (url, options) => {
    requests.push({ url, params: new URLSearchParams(options.body) });
    return { ok: true, json: async () => url.endsWith('/query')
      ? { features: [{ attributes: {
        GlobalID: 'global-id', MS4__BMP_ID: 'TEST-BMP', BMP_Name: 'Test BMP',
        Facility_T: 'Rain Garden', Asset_Tag: 'TAG-1', Site_Address: address,
      }, geometry: { rings: [[[-76.72, 39.25], [-76.70, 39.25], [-76.70, 39.27], [-76.72, 39.27]]] } }] }
      : metadata };
  });
  const fromAddress = await arcgis.facility('TEST-BMP', 'test-token');
  assert.equal(fromAddress.snapshot.location, 'Campus entrance');
  address = '';
  const fromGeometry = await arcgis.facility('TEST-BMP', 'test-token');
  assert.equal(fromGeometry.snapshot.location, 'Approx. 39.26000, -76.71000 (lat, lon)');
  assert.equal(requests.at(-1).params.get('outSR'), '4326');
  assert.equal(requests.at(-1).params.get('returnGeometry'), 'true');
});

test('draft ownership, retries, validation, persistence, and conflicting edits', async () => {
  const admin = new pg.Pool();
  const schema = `inspection_test_${randomUUID().replaceAll('-', '')}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new pg.Pool({ options: `-c search_path=${schema}` });
  let server;
  try {
    await installSchema(pool);
    await installSchema(pool);
    const snapshot = { bmpId: 'TEST-BMP', bmpName: 'Test BMP', assetTag: null, type: 'Rain Garden',
      trackingNumber: 'TEST-SWM', location: 'Campus entrance' };
    const arcgis = {
      inspector: async (token) => ({ username: token, name: `Inspector ${token}`, orgId: 'umbc' }),
      facility: async () => ({ source: 'https://example.test/FeatureServer/16', globalId: 'gis-global-id', snapshot }),
    };
    server = createApp(pool, arcgis).listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const url = `http://127.0.0.1:${server.address().port}/api/inspections`;
    async function call(method, path = '', body, user = 'alice') {
      const response = await fetch(url + path, {
        method, headers: { 'Content-Type': 'application/json', ...(user ? { Authorization: `Bearer ${user}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: response.status, body: await response.json() };
    }
    const input = { bmpId: snapshot.bmpId, confirmedFacility: snapshot, inspectionDate: '2026-10-12', inspector: 'forged-name' };
    assert.equal((await call('POST', '', input, '')).status, 401);
    assert.equal((await call('POST', '', { ...input, inspectionDate: '2026-02-30' })).status, 400);
    assert.equal((await call('POST', '', { ...input, confirmedFacility: { ...snapshot, bmpName: 'Old GIS name' } })).status, 409);
    const starts = await Promise.all([
      call('POST', '', input),
      call('POST', '', { ...input, confirmedFacility: { ...snapshot, location: 'Old map location' } }),
    ]);
    assert.deepEqual(starts.map((r) => r.status).sort(), [200, 201]);
    const draft = starts[0].body.inspection;
    assert.equal(draft.id, starts[1].body.inspection.id);
    assert.equal(draft.inspector.username, 'alice');
    assert.equal(draft.facility.assetTag, null);
    assert.equal(draft.facility.location, 'Campus entrance');
    assert.equal(draft.inspectionDate, '2026-10-12');
    assert.equal((await call('GET', `/${draft.id}`, undefined, 'bob')).status, 404);
    const edits = { inspectionDate: '2026-10-13', notes: 'Saved observation', version: 1 };
    assert.equal((await call('PATCH', `/${draft.id}`, edits, 'bob')).status, 409);
    assert.equal((await call('PATCH', `/${draft.id}`, { ...edits, notes: 'x'.repeat(10001) })).status, 400);
    const saved = await call('PATCH', `/${draft.id}`, edits);
    assert.equal(saved.status, 200);
    assert.equal(saved.body.inspection.version, 2);
    assert.equal((await call('PATCH', `/${draft.id}`, edits)).status, 409);
    assert.equal((await call('GET', `/${draft.id}`)).body.inspection.notes, edits.notes);
    const catalog = JSON.parse(await readFile(new URL('../src/checklist-templates.json', import.meta.url), 'utf8'));
    const template = catalog.templates.find((item) => item.id === 'vegetated');
    const partial = { templateId: template.id, version: catalog.version, answers: { isPresent: 'yes' } };
    const partialSave = await call('PATCH', `/${draft.id}`, { ...edits, version: 2, checklist: partial });
    assert.equal(partialSave.status, 200);
    assert.equal(partialSave.body.inspection.checklist.answers.isPresent, 'yes');
    const incomplete = await call('PATCH', `/${draft.id}`,
      { ...edits, version: 3, checklist: partial, requireComplete: true });
    assert.equal(incomplete.status, 422);
    assert.ok(incomplete.body.fields['s.drainage.issuesObserved']);
    const answers = { inspectionType: 'first', bmpCategory: 'retrofit', isPresent: 'yes', outcome: 'functioning' };
    for (const section of template.sections) {
      if (section.issues) answers[`s.${section.id}.issuesObserved`] = 'no';
      for (const verification of section.verifications ?? []) {
        answers[`s.${section.id}.v.${verification.id}`] = 'yes';
      }
    }
    const complete = { ...partial, answers };
    const checked = await call('PATCH', `/${draft.id}`,
      { ...edits, version: 3, checklist: complete, requireComplete: true });
    assert.equal(checked.status, 200);
    assert.equal(checked.body.checklistValidated, true);
    assert.equal(checked.body.inspection.result.status, 'pass');
    assert.equal((await call('GET', `/${draft.id}`)).body.inspection.checklist.answers.outcome, 'functioning');
    const reopened = await call('POST', '', input);
    assert.equal(reopened.body.inspection.notes, edits.notes);
    assert.equal(reopened.body.resumed, true);
    // A fresh database connection sees the saved record, independently of React or the API pool.
    const stored = await admin.query(`SELECT * FROM ${schema}.inspections WHERE id=$1`, [draft.id]);
    assert.equal(stored.rows[0].notes, edits.notes);
    assert.equal(stored.rows[0].facility_global_id, 'gis-global-id');
    assert.equal(stored.rows[0].checklist.templateId, 'vegetated');
    assert.equal(stored.rows[0].facility.location, 'Campus entrance');
    assert.equal(stored.rows[0].failed_flag, false);
    const maintenance = { ...complete, answers: { ...answers, outcome: 'maintenance',
      maintenanceActions: 'Clean the inlet and restore flow.' } };
    const failed = await call('PATCH', `/${draft.id}`,
      { ...edits, version: 4, checklist: maintenance, requireComplete: true });
    assert.equal(failed.status, 200);
    assert.equal(failed.body.inspection.result.status, 'fail');
    assert.equal(failed.body.inspection.result.flagged, true);
    assert.equal((await call('GET', `/${draft.id}`)).body.inspection.result.status, 'fail');
    assert.equal((await admin.query(`SELECT failed_flag FROM ${schema}.inspections WHERE id=$1`, [draft.id])).rows[0].failed_flag, true);
    const corrected = await call('PATCH', `/${draft.id}`,
      { ...edits, version: 5, checklist: complete, requireComplete: true });
    assert.equal(corrected.body.inspection.result.status, 'pass');
    assert.equal((await admin.query(`SELECT failed_flag FROM ${schema}.inspections WHERE id=$1`, [draft.id])).rows[0].failed_flag, false);
    await pool.query('UPDATE inspections SET facility_global_id=$1 WHERE id=$2', ['replaced-feature', draft.id]);
    assert.equal((await call('POST', '', input)).status, 409);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await pool.end();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
});
