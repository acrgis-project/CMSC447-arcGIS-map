// Use a separate schema so history tests never change our saved development records.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { createApp } from '../src/app.js';
import { installSchema } from '../src/install-schema.js';
import { HttpError } from '../src/errors.js';

test('facility history filters ownership, pages by inspection date, and opens saved reports', async () => {
  const admin = new pg.Pool();
  const schema = `history_test_${randomUUID().replaceAll('-', '')}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new pg.Pool({ options: `-c search_path=${schema}` });
  let server;
  try {
    await installSchema(pool);
    const source = 'https://example.test/FeatureServer/16';
    const facility = { bmpId: 'BMP-1', bmpName: 'Saved rain garden', assetTag: 'TAG-1',
      type: 'Rain Garden', trackingNumber: 'SWM-1', location: 'Saved location' };
    const checklist = { templateId: 'older-template', version: 'old',
      answers: { 'inlet.note': 'Saved question comment' } };
    const result = { status: 'fail', flagged: true, reasons: ['Saved decision'] };
    async function seed(overrides = {}) {
      const row = { id: randomUUID(), bmpId: 'BMP-1', source, org: 'umbc', user: 'alice',
        status: 'submitted', date: '2026-10-10', submitted: '2026-11-01T12:00:00Z', result, ...overrides };
      await pool.query(`INSERT INTO inspections
        (id, facility_source, facility_id, facility, inspector_username, inspector_org_id,
         inspector_name, status, inspection_date, notes, checklist, submitted_at, submitted_result)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [row.id, row.source, row.bmpId, { ...facility, bmpId: row.bmpId }, row.user, row.org,
        `Inspector ${row.user}`, row.status, row.date, 'Saved general notes', checklist, row.submitted, row.result]);
      return row.id;
    }
    // Equal dates and times exercise the stable ID tie-breaker across pages.
    const ids = [];
    for (let index = 0; index < 26; index++) ids.push(await seed());
    const oldest = await seed({ date: '2026-09-01', submitted: '2026-11-06T12:00:00Z' });
    const newest = await seed({ date: '2026-11-02', submitted: null, result: null });
    await seed({ status: 'draft' });
    await seed({ user: 'bob' });
    await seed({ org: 'elsewhere' });
    await seed({ source: 'https://example.test/FeatureServer/99' });
    await seed({ bmpId: 'BMP-2' });
    const arcgis = {
      inspector: async (token) => ({ username: token, name: token, orgId: 'umbc' }),
      facility: async (bmpId) => {
        if (bmpId === 'denied') throw new HttpError(403, 'Facility is unavailable.');
        return { source, snapshot: { ...facility, bmpId } };
      },
    };
    server = createApp(pool, arcgis).listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api/inspections`;
    async function get(path, user = 'alice') {
      const response = await fetch(base + path, { headers: user ? { Authorization: `Bearer ${user}` } : {} });
      return { status: response.status, body: await response.json() };
    }
    const first = await get('?bmpId=BMP-1');
    const second = await get('?bmpId=BMP-1&page=1');
    assert.equal(first.status, 200);
    assert.equal(first.body.inspections.length, 25);
    assert.equal(first.body.hasMore, true);
    assert.equal(second.body.hasMore, false);
    assert.deepEqual([...first.body.inspections, ...second.body.inspections].map((item) => item.id),
      [newest, ...ids.sort().reverse(), oldest]);
    assert.equal(first.body.inspections[0].result.status, 'pending');
    assert.equal(first.body.inspections[1].result.status, 'fail');
    assert.equal(first.body.inspections[1].inspector.name, 'Inspector alice');
    assert.equal('checklist' in first.body.inspections[1], false);
    assert.equal('notes' in first.body.inspections[1], false);
    const ascending = await get('?bmpId=BMP-1&sort=oldest');
    const ascendingEnd = await get('?bmpId=BMP-1&sort=oldest&page=1');
    assert.deepEqual([...ascending.body.inspections, ...ascendingEnd.body.inspections].map((item) => item.id),
      [oldest, ...ids.sort(), newest]);
    assert.deepEqual((await get('?bmpId=empty')).body, { inspections: [], hasMore: false });
    assert.equal((await get('?bmpId=BMP-1', 'bob')).body.inspections.length, 1);
    for (const query of ['', '?bmpId=', '?bmpId=BMP-1&sort=invalid', '?bmpId=BMP-1&page=-1',
      '?bmpId=BMP-1&page=0.5', '?bmpId=BMP-1&bmpId=BMP-2']) {
      assert.equal((await get(query)).status, 400);
    }
    assert.equal((await get('?bmpId=BMP-1', '')).status, 401);
    assert.equal((await get('?bmpId=denied')).status, 403);
    const report = (await get(`/${oldest}`)).body.inspection;
    assert.deepEqual(report.facility, facility);
    assert.deepEqual(report.checklist, checklist);
    assert.deepEqual(report.result, result);
    assert.equal(report.notes, 'Saved general notes');
    assert.equal((await get(`/${oldest}`, 'bob')).status, 404);

    // Date bounds include both endpoints and refer to the visit, not submission time.
    const sameDay = await get('?bmpId=BMP-1&from=2026-09-01&to=2026-09-01');
    assert.deepEqual(sameDay.body.inspections.map((item) => item.id), [oldest]);
    assert.deepEqual((await get('?bmpId=BMP-1&from=2026-11-02')).body.inspections.map((item) => item.id), [newest]);
    assert.equal((await get('?bmpId=BMP-1&to=2026-08-31')).body.inspections.length, 0);
    const filtered = await get('?bmpId=BMP-1&from=2026-10-10&to=2026-10-10&result=fail&inspector=alice');
    assert.equal(filtered.body.inspections.length, 25);
    assert.equal(filtered.body.hasMore, true);
    assert.equal((await get('?bmpId=BMP-1&from=2026-10-10&to=2026-10-10&result=fail&page=1')).body.inspections.length, 1);
    assert.deepEqual((await get('?bmpId=BMP-1&result=pending')).body.inspections.map((item) => item.id), [newest]);
    assert.equal((await get('?bmpId=BMP-1&inspector=bob')).body.inspections.length, 0);
    assert.equal((await get('?bmpId=BMP-1&inspector=bob', 'bob')).body.inspections.length, 1);
    for (const query of ['from=2026-02-30', 'from=2026-11-02&to=2026-01-01', 'to=bad',
      'result=unknown', 'result=pass&result=fail', 'inspector=alice&inspector=bob', 'from=2026-01-01&from=2026-02-01']) {
      assert.equal((await get(`?bmpId=BMP-1&${query}`)).status, 400);
    }
    // A matching result beyond a batch of older unscored records must still be found.
    for (let index = 0; index < 105; index++) await seed({ date: '2026-11-03', result: null });
    const pass = await seed({ date: '2026-08-01', result: { ...result, status: 'pass', flagged: false } });
    const review = await seed({ date: '2026-08-01', result: { ...result, status: 'review', flagged: false } });
    assert.deepEqual((await get('?bmpId=BMP-1&result=pass')).body.inspections.map((item) => item.id), [pass]);
    assert.deepEqual((await get('?bmpId=BMP-1&result=review')).body.inspections.map((item) => item.id), [review]);
    assert.equal((await get('?bmpId=BMP-1&result=fail&page=1')).body.inspections.length, 2);
    assert.equal((await get('?bmpId=BMP-1&result=fail&page=1')).body.hasMore, false);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await pool.end();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
});
