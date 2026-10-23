import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateChecklist } from '../src/checklists.js';

const catalog = JSON.parse(readFileSync(new URL('../src/checklist-templates.json', import.meta.url), 'utf8'));

function completeAnswers(template) {
  const answers = { inspectionType: 'first', bmpCategory: 'retrofit', isPresent: 'yes', outcome: 'functioning' };
  for (const section of template.sections) {
    if (section.issues) answers[`s.${section.id}.issuesObserved`] = 'no';
    for (const verification of section.verifications ?? []) {
      answers[`s.${section.id}.v.${verification.id}`] = 'yes';
    }
  }
  return answers;
}

function errorsFor(checklist, complete = true) {
  try { validateChecklist(checklist, complete); }
  catch (error) { assert.equal(error.status, 422); return error.fields; }
  assert.fail('Expected checklist validation to fail.');
}

test('all four PDF families accept complete answers and retain their template version', () => {
  assert.equal(catalog.templates.length, 4);
  for (const template of catalog.templates) {
    const checklist = { templateId: template.id, version: catalog.version, answers: completeAnswers(template) };
    assert.deepEqual(validateChecklist(checklist, true), checklist);
  }
});

test('partial drafts save, while required and conditional answers are checked for completion', () => {
  const template = catalog.templates[0];
  const checklist = { templateId: template.id, version: catalog.version, answers: { isPresent: 'yes' } };
  assert.deepEqual(validateChecklist(checklist), checklist);
  const missing = errorsFor(checklist);
  assert.ok(missing.inspectionType);
  assert.ok(missing.bmpCategory);
  assert.ok(missing.outcome);
  assert.ok(missing['s.drainage.issuesObserved']);

  const answers = completeAnswers(template);
  answers.outcome = 'maintenance';
  answers['s.drainage.issuesObserved'] = 'yes';
  answers['s.drainage.issues'] = ['Erosion'];
  answers['s.drainage.v.conforms'] = 'no';
  const conditional = errorsFor({ ...checklist, answers });
  assert.ok(conditional.maintenanceActions);
  assert.ok(conditional['s.drainage.v.conforms.details']);
  answers.maintenanceActions = 'Remove sediment and restore the inlet.';
  answers['s.drainage.v.conforms.details'] = 'Drainage area differs from plan at inlet.';
  assert.deepEqual(validateChecklist({ ...checklist, answers }, true).answers, answers);
});

test('rejects invalid choices, unknown questions, conflicting None, and out-of-range coverage', () => {
  const template = catalog.templates[0];
  const answers = completeAnswers(template);
  answers['s.pretreatment.components'] = ['None', 'Forebay'];
  answers['s.vegetation.coveragePercent'] = 120;
  answers['s.drainage.issuesObserved'] = 'maybe';
  answers['not.in.template'] = 'yes';
  const invalid = errorsFor({ templateId: template.id, version: catalog.version, answers });
  assert.ok(invalid['s.pretreatment.components']);
  assert.ok(invalid['s.vegetation.coveragePercent']);
  assert.ok(invalid['s.drainage.issuesObserved']);
  assert.ok(invalid['not.in.template']);
  assert.ok(errorsFor({ templateId: template.id, version: 'old', answers }).templateId);
});
