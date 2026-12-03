import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAnnualReport, annualReport } from '../src/annual-report.js';

const base = {
  id: 'inspection-1', facility_source: 'source-1', facility_id: 'BMP-1',
  facility: { bmpName: 'Rain garden', type: 'Bioretention', location: 'Campus' },
  inspector_name: 'Alex', inspection_date: '2026-06-01', submitted_at: '2026-06-02T10:00:00Z',
  submitted_result: { status: 'pass', reasons: ['All checks passed'] }, checklist: null, notes: '',
};
test('annual report groups facilities, calculates totals, and preserves failed notes', () => {
  const rows = [base,
    { ...base, id: 'inspection-2', inspection_date: '2026-11-02', notes: 'Blocked inlet',
      checklist: { answers: { maintenanceActions: 'Clear debris' } },
      submitted_result: { status: 'fail', reasons: ['Maintenance required'] } },
    { ...base, id: 'inspection-3', facility_id: 'BMP-2', facility: { bmpName: 'Pond', type: 'Pond' },
      submitted_result: { status: 'review', reasons: ['Review required'] } },
  ];
  const report = buildAnnualReport(2026, rows);
  assert.equal(report.summary.total, 3);
  assert.equal(report.summary.facilities, 2);
  assert.equal(report.summary.pass, 1);
  assert.equal(report.summary.fail, 1);
  assert.equal(report.summary.review, 1);
  assert.equal(report.summary.passRate, 33.3);
  assert.equal(report.failed.length, 1);
  assert.equal(report.failed[0].maintenanceActions, 'Clear debris');
  assert.equal(report.facilities.find((f) => f.bmpId === 'BMP-1').inspections[0].status, 'fail');
});

test('annual endpoint validates year, scopes to authenticated organization, and filters submitted dates', async () => {
  const requests = [];
  const pool = { query: async (sql, params) => { requests.push({ sql, params }); return { rows: [base] }; } };
  const handler = annualReport(pool);
  let response;
  const res = { json(value) { response = value; } };
  await assert.rejects(() => handler({ query: { year: '2026 OR true' }, inspector: { orgId: 'umbc' } }, res),
    { status: 400 });
  await handler({ query: { year: '2026' }, inspector: { orgId: 'umbc' } }, res);
  assert.equal(response.summary.total, 1);
  assert.deepEqual(requests[0].params, ['umbc', '2026-01-01', '2027-01-01']);
  assert.match(requests[0].sql, /status='submitted'/);
  assert.match(requests[0].sql, /inspector_org_id=\$1/);
  assert.match(requests[0].sql, /LIMIT 10001/);
});

test('annual report is empty without inspections and rejects excessive records', async () => {
  const report = buildAnnualReport(2026, []);
  assert.equal(report.summary.passRate, 0);
  assert.equal(report.facilities.length, 0);
  const handler = annualReport({ query: async () => ({ rows: Array(10001).fill(base) }) });
  await assert.rejects(() => handler({ query: { year: '2026' }, inspector: { orgId: 'umbc' } },
    { json() {} }), { status: 413 });
});
