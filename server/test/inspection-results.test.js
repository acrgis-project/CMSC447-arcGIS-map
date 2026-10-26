import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculateInspectionResult } from '../src/inspection-results.js';

const catalog = JSON.parse(readFileSync(new URL('../src/checklist-templates.json', import.meta.url), 'utf8'));

function completeChecklist(template) {
  const answers = { inspectionType: 'first', bmpCategory: 'retrofit', isPresent: 'yes', outcome: 'functioning' };
  for (const section of template.sections) {
    if (section.issues) answers[`s.${section.id}.issuesObserved`] = 'no';
    for (const verification of section.verifications ?? []) answers[`s.${section.id}.v.${verification.id}`] = 'yes';
  }
  return { templateId: template.id, version: catalog.version, answers };
}

test('all four complete, consistent checklists pass', () => {
  for (const template of catalog.templates) {
    const result = calculateInspectionResult(completeChecklist(template));
    assert.equal(result.status, 'pass');
    assert.equal(result.complete, true);
    assert.equal(result.flagged, false);
  }
});

test('incomplete drafts stay pending unless an explicit failure is already known', () => {
  assert.equal(calculateInspectionResult(null).status, 'pending');
  const checklist = completeChecklist(catalog.templates[0]);
  delete checklist.answers['s.drainage.issuesObserved'];
  assert.equal(calculateInspectionResult(checklist).status, 'pending');
  checklist.answers.isPresent = 'no';
  const absent = calculateInspectionResult(checklist);
  assert.equal(absent.status, 'fail');
  assert.equal(absent.flagged, true);
  assert.equal(absent.complete, false);
});

test('maintenance and downgrade outcomes flag failures; issue answers alone require review', () => {
  const checklist = completeChecklist(catalog.templates[0]);
  checklist.answers.outcome = 'maintenance';
  checklist.answers.maintenanceActions = 'Clear sediment and repair inlet.';
  assert.equal(calculateInspectionResult(checklist).status, 'fail');
  assert.equal(calculateInspectionResult(checklist).flagged, true);
  checklist.answers.outcome = 'downgrade';
  delete checklist.answers.maintenanceActions;
  assert.equal(calculateInspectionResult(checklist).status, 'fail');
  checklist.answers.outcome = 'functioning';
  checklist.answers['s.drainage.issuesObserved'] = 'yes';
  checklist.answers['s.drainage.issues'] = ['Erosion'];
  assert.equal(calculateInspectionResult(checklist).status, 'review');
  assert.equal(calculateInspectionResult(checklist).flagged, false);
});

test('negative and unverifiable verification answers cannot pass', () => {
  const checklist = completeChecklist(catalog.templates[1]);
  checklist.answers['s.drainage.v.conforms'] = 'no';
  checklist.answers['s.drainage.v.conforms.details'] = 'Run-on area differs from plan.';
  assert.equal(calculateInspectionResult(checklist).status, 'review');
  checklist.answers['s.drainage.v.conforms'] = 'unable';
  assert.equal(calculateInspectionResult(checklist).status, 'review');
});
