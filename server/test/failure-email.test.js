// These checks only render text. No database, ArcGIS, or mail connection is needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFailureEmail } from '../src/notifications/failure-email.js';

function failedInspection() {
  return {
    id: 'REPORT-1', status: 'submitted', inspectionDate: '2026-11-02',
    facility: { bmpId: 'TEST-BMP-1', bmpName: 'Rain garden', assetTag: 'TAG-17', trackingNumber: 'SWM-99' },
    inspector: { name: 'Test inspector', username: 'test-user' },
    result: { status: 'fail', reasons: ['Inlet requires maintenance.', 'The BMP was recorded as absent.'] },
    checklist: { answers: { maintenanceActions: 'Clear leaves.\nSchedule a follow-up visit.' } },
    notes: 'First observation.\nSecond observation.',
  };
}

test('failure template includes saved identity, date, all failure reasons, and notes without changing input', () => {
  const inspection = failedInspection();
  const before = structuredClone(inspection);
  const email = createFailureEmail(inspection);
  assert.equal(email.subject, '[UMBC Stormwater] Failed inspection - TEST-BMP-1 - 2026-11-02');
  for (const detail of ['Facility ID: TEST-BMP-1', 'Asset tag: TAG-17', 'Inspection date: 2026-11-02',
    'Inspection record: REPORT-1', 'Inspector: Test inspector', ...inspection.result.reasons,
    inspection.notes, inspection.checklist.answers.maintenanceActions]) assert.ok(email.text.includes(detail), detail);
  assert.ok(email.text.includes('Inspection link is not available.'));
  assert.equal(email.text.includes('View inspection:'), false);
  assert.deepEqual(inspection, before);
});

test('missing asset tags and failure details are explicit and never replaced with the SWM number', () => {
  const inspection = failedInspection();
  inspection.facility.assetTag = null;
  inspection.result.reasons = [];
  inspection.notes = '  ';
  inspection.checklist = null;
  const { text } = createFailureEmail(inspection);
  assert.ok(text.includes('Asset tag: Not provided'));
  assert.ok(text.includes('No failure reasons were recorded.'));
  assert.ok(text.includes('No general notes were recorded.'));
  assert.equal(text.includes('SWM-99'), false);
  assert.equal(text.includes('Recommended maintenance:'), false);
});

test('optional report links are included without treating them as public access', () => {
  const link = 'https://example.test/inspections/REPORT-1';
  const { text } = createFailureEmail(failedInspection(), { inspectionLink: link });
  assert.ok(text.includes(`View inspection: ${link}`));
  assert.ok(text.includes('Sign in with an authorized account'));
  assert.equal(text.includes('Inspection link is not available.'), false);
  for (const inspectionLink of ['javascript:alert(1)', '/report/1', 'https://user:secret@example.test/report']) {
    assert.throws(() => createFailureEmail(failedInspection(), { inspectionLink }), /inspection link/);
  }
});

test('drafts and nonfailed results cannot generate failure alerts', () => {
  for (const status of ['pass', 'pending', 'review']) {
    const inspection = failedInspection();
    inspection.result.status = status;
    assert.throws(() => createFailureEmail(inspection), /submitted inspection with a failed result/);
  }
  assert.throws(() => createFailureEmail({ ...failedInspection(), status: 'draft' }), /submitted inspection/);
  assert.throws(() => createFailureEmail(null), /submitted inspection/);
  for (const inspectionDate of ['2026-02-30', '', 'not-a-date']) {
    assert.throws(() => createFailureEmail({ ...failedInspection(), inspectionDate }), /valid inspection date/);
  }
  const inspection = failedInspection();
  inspection.facility.bmpId = '';
  assert.throws(() => createFailureEmail(inspection), /facility ID/);
});

test('subject values cannot add another email header', () => {
  const inspection = failedInspection();
  inspection.facility.bmpId = 'TEST-BMP\r\nBcc: another-address';
  const { subject } = createFailureEmail(inspection);
  assert.equal(/[\r\n]/.test(subject), false);
});
