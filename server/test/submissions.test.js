import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { createApp } from '../src/app.js';
import { installSchema } from '../src/install-schema.js';

test('submission validates, persists answers/notes/photos, confirms once, and updates latest facility result', async () => {
  const admin = new pg.Pool();
  const schema = `submission_test_${randomUUID().replaceAll('-', '')}`;
  const photoStorageDir = await mkdtemp(join(tmpdir(), 'submission-photos-'));
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new pg.Pool({ options: `-c search_path=${schema}` });
  let server;
  try {
    await installSchema(pool);
    const catalog = JSON.parse(await readFile(new URL('../src/checklist-templates.json', import.meta.url), 'utf8'));
    const template = catalog.templates[0];
    const answers = { inspectionType: 'first', bmpCategory: 'retrofit', isPresent: 'yes', outcome: 'functioning' };
    for (const section of template.sections) {
      if (section.issues) answers[`s.${section.id}.issuesObserved`] = 'no';
      for (const verification of section.verifications ?? []) answers[`s.${section.id}.v.${verification.id}`] = 'yes';
    }
    const checklist = { templateId: template.id, version: catalog.version, answers };
    const snapshot = { bmpId: 'BMP-1', bmpName: 'Rain garden', assetTag: 'A-1', type: 'Rain Garden',
      trackingNumber: 'SWM-1', location: 'Campus' };
    const arcgis = {
      inspector: async (token) => ({ username: token, name: token, orgId: 'umbc' }),
      facility: async () => ({ source: 'https://example.test/FeatureServer/16', globalId: 'G-1', snapshot }),
    };
    server = createApp(pool, arcgis, { photoStorageDir }).listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api/inspections`;
    async function json(method, path, body, user = 'alice') {
      const response = await fetch(base + path, { method,
        headers: { Authorization: `Bearer ${user}`, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: response.status, body: await response.json() };
    }
    const start = await json('POST', '', { bmpId: 'BMP-1', confirmedFacility: snapshot, inspectionDate: '2026-10-21' });
    assert.equal(start.status, 201);
    const id = start.body.inspection.id;
    assert.equal((await json('GET', '/latest?bmpId=BMP-1')).body.latestInspection, null);
    const data = { inspectionDate: '2026-10-21', notes: 'Inlet clear; one photo attached.', checklist, version: 1 };
    const incomplete = await json('POST', `/${id}/submit`, { ...data, checklist: { ...checklist, answers: { isPresent: 'yes' } } });
    assert.equal(incomplete.status, 422);
    assert.ok(incomplete.body.fields.outcome);
    const reviewChecklist = { ...checklist, answers: { ...answers, 's.drainage.issuesObserved': 'yes',
      's.drainage.issues': ['Erosion'] } };
    const review = await json('POST', `/${id}/submit`, { ...data, checklist: reviewChecklist });
    assert.equal(review.status, 422);
    assert.ok(review.body.fields.outcome);
    assert.equal((await json('GET', '/latest?bmpId=BMP-1')).body.latestInspection, null);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Zl2VHMAAAAASUVORK5CYII=', 'base64');
    const upload = await fetch(`${base}/${id}/photos`, { method: 'POST',
      headers: { Authorization: 'Bearer alice', 'Content-Type': 'image/png', 'X-File-Name': 'inlet.png' }, body: png });
    assert.equal(upload.status, 201);
    const submitted = await json('POST', `/${id}/submit`, data);
    assert.equal(submitted.status, 201);
    assert.equal(submitted.body.inspection.status, 'submitted');
    assert.equal(submitted.body.inspection.result.status, 'pass');
    assert.equal(submitted.body.inspection.notes, data.notes);
    assert.equal(submitted.body.photoCount, 1);
    assert.ok(submitted.body.inspection.submittedAt);
    const retry = await json('POST', `/${id}/submit`, data);
    assert.equal(retry.status, 200);
    assert.equal(retry.body.alreadySubmitted, true);
    assert.equal(retry.body.inspection.version, submitted.body.inspection.version);
    assert.equal(retry.body.inspection.submittedAt, submitted.body.inspection.submittedAt);
    const changedRetry = await json('POST', `/${id}/submit`, { ...data, notes: 'Different notes' });
    assert.equal(changedRetry.status, 409);
    assert.equal((await json('PATCH', `/${id}`, data)).status, 409);
    const lateUpload = await fetch(`${base}/${id}/photos`, { method: 'POST',
      headers: { Authorization: 'Bearer alice', 'Content-Type': 'image/png' }, body: png });
    assert.equal(lateUpload.status, 409);
    assert.equal((await json('GET', `/${id}`, undefined, 'bob')).status, 404);
    const latestPass = await json('GET', '/latest?bmpId=BMP-1', undefined, 'bob');
    assert.equal(latestPass.body.latestInspection.id, id);
    assert.equal(latestPass.body.latestInspection.result.status, 'pass');
    assert.equal(latestPass.body.latestInspection.notes, undefined);
    const saved = await admin.query(`SELECT status, notes, checklist, submitted_at, submitted_result, failed_flag FROM ${schema}.inspections WHERE id=$1`, [id]);
    assert.equal(saved.rows[0].status, 'submitted');
    assert.equal(saved.rows[0].notes, data.notes);
    assert.equal(saved.rows[0].checklist.answers.outcome, 'functioning');
    assert.equal(saved.rows[0].submitted_result.status, 'pass');
    assert.equal(saved.rows[0].failed_flag, false);
    assert.equal((await admin.query(`SELECT count(*)::integer AS total FROM ${schema}.inspection_photos WHERE inspection_id=$1`, [id])).rows[0].total, 1);

    const second = await json('POST', '', { bmpId: 'BMP-1', confirmedFacility: snapshot, inspectionDate: '2026-10-22' }, 'bob');
    assert.equal(second.status, 201);
    assert.equal((await json('GET', '/latest?bmpId=BMP-1')).body.latestInspection.id, id);
    const failedChecklist = { ...checklist, answers: { ...answers, outcome: 'maintenance',
      maintenanceActions: 'Clean the inlet.' } };
    const failed = await json('POST', `/${second.body.inspection.id}/submit`,
      { inspectionDate: '2026-10-22', notes: 'Sediment build-up.', checklist: failedChecklist, version: 1 }, 'bob');
    assert.equal(failed.status, 201);
    assert.equal(failed.body.inspection.result.status, 'fail');
    assert.equal(failed.body.inspection.result.flagged, true);
    const latestFail = await json('GET', '/latest?bmpId=BMP-1');
    assert.equal(latestFail.body.latestInspection.id, second.body.inspection.id);
    assert.equal(latestFail.body.latestInspection.result.status, 'fail');
    assert.equal((await admin.query(`SELECT failed_flag FROM ${schema}.inspections WHERE id=$1`,
      [second.body.inspection.id])).rows[0].failed_flag, true);
    assert.equal((await admin.query(`SELECT submitted_result->>'status' AS status FROM ${schema}.inspections WHERE id=$1`,
      [second.body.inspection.id])).rows[0].status, 'fail');
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await pool.end();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
    await rm(photoStorageDir, { recursive: true, force: true });
  }
});
