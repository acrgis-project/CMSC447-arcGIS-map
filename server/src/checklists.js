import { readFileSync } from 'node:fs';
import { HttpError } from './errors.js';

const catalog = JSON.parse(readFileSync(new URL('./checklist-templates.json', import.meta.url), 'utf8'));
const yesNo = ['yes', 'no'];
const yesNoUnable = ['yes', 'no', 'unable'];
const outcomes = ['functioning', 'maintenance', 'downgrade'];
const inspectionTypes = ['first', 'reinspection'];
const bmpCategories = ['retrofit', 'new_lid', 'old_practice', 'homeowner'];

function validationError(fields) {
  const error = new HttpError(422, 'Check the highlighted checklist answers.');
  error.fields = fields;
  return error;
}

export function validateChecklist(value, requireComplete = false) {
  if (value == null) {
    if (requireComplete) throw validationError({ templateId: 'Choose a CBLP checklist.' });
    return null;
  }
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw validationError({ templateId: 'Choose a valid checklist.' });
  }
  const template = catalog.templates.find((item) => item.id === value.templateId);
  if (!template || value.version !== catalog.version || !value.answers
    || typeof value.answers !== 'object' || Array.isArray(value.answers)) {
    throw validationError({ templateId: 'Choose a current CBLP checklist.' });
  }
  const answers = value.answers;
  const allowed = new Set();
  const errors = {};
  function text(key, max = 2000, required = false) {
    allowed.add(key);
    const answer = answers[key];
    if (answer === undefined || answer === '') {
      if (required) errors[key] = 'This field is required.';
    } else if (typeof answer !== 'string' || answer.length > max) {
      errors[key] = `Enter at most ${max} characters.`;
    } else if (required && !answer.trim()) {
      errors[key] = 'This field is required.';
    }
  }
  function choice(key, options, required = false) {
    allowed.add(key);
    const answer = answers[key];
    if (answer === undefined || answer === '') {
      if (required) errors[key] = 'Choose an answer.';
    } else if (!options.includes(answer)) {
      errors[key] = 'Choose a listed answer.';
    }
  }
  function multi(key, options, required = false) {
    allowed.add(key);
    const answer = answers[key];
    if (answer === undefined) {
      if (required) errors[key] = 'Select at least one option.';
    } else if (!Array.isArray(answer) || answer.some((item) => !options.includes(item))
      || new Set(answer).size !== answer.length || (required && answer.length === 0)) {
      errors[key] = 'Select valid options.';
    }
  }

  choice('inspectionType', inspectionTypes, requireComplete);
  choice('bmpCategory', bmpCategories, requireComplete);
  choice('isPresent', yesNo, requireComplete);
  choice('outcome', outcomes, requireComplete);
  text('planNumber', 200);
  text('placedInService', 10);
  if (typeof answers.placedInService === 'string' && answers.placedInService) {
    const date = answers.placedInService;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))
      || new Date(date).toISOString().slice(0, 10) !== date) {
      errors.placedInService = 'Enter a valid date.';
    }
  }
  text('inspectorCredentials', 300);
  text('photoNumbers', 500);
  text('otherObservations');
  text('referrals');
  text('maintenanceActions', 2000, requireComplete && answers.outcome === 'maintenance');
  if (answers.outcome !== 'maintenance' && typeof answers.maintenanceActions === 'string'
    && answers.maintenanceActions.trim()) {
    errors.maintenanceActions = 'Clear maintenance actions or choose the maintenance outcome.';
  }

  for (const section of template.sections) {
    const prefix = `s.${section.id}`;
    if (section.components) {
      multi(`${prefix}.components`, section.components);
      if (answers[`${prefix}.components`]?.includes('None')
        && answers[`${prefix}.components`].length > 1) {
        errors[`${prefix}.components`] = 'None cannot be combined with another component.';
      }
      text(`${prefix}.componentOther`, 500,
        requireComplete && answers[`${prefix}.components`]?.includes('Other'));
    }
    if (section.issues) {
      choice(`${prefix}.issuesObserved`, yesNoUnable, requireComplete);
      multi(`${prefix}.issues`, section.issues,
        requireComplete && answers[`${prefix}.issuesObserved`] === 'yes');
      if (answers[`${prefix}.issuesObserved`] !== 'yes' && answers[`${prefix}.issues`]?.length) {
        errors[`${prefix}.issues`] = 'Clear selected issues or answer Yes.';
      }
      text(`${prefix}.issueOther`, 500,
        requireComplete && answers[`${prefix}.issues`]?.includes('Other'));
    }
    text(`${prefix}.observations`, 2000,
      requireComplete && answers[`${prefix}.issuesObserved`] === 'unable');
    if (section.coveragePercent) {
      const key = `${prefix}.coveragePercent`;
      allowed.add(key);
      const number = answers[key];
      if (number !== undefined && number !== ''
        && (typeof number !== 'number' || !Number.isFinite(number) || number < 0 || number > 100)) {
        errors[key] = 'Enter a percentage from 0 to 100.';
      }
    }
    if (section.runOnRatio) text(`${prefix}.runOnRatio`, 100);
    if (section.runOnSurfaces) multi(`${prefix}.runOnSurfaces`, section.runOnSurfaces);
    for (const verification of section.verifications ?? []) {
      const key = `${prefix}.v.${verification.id}`;
      choice(key, yesNoUnable, requireComplete);
      text(`${key}.details`, 2000,
        requireComplete && ['no', 'unable'].includes(answers[key]));
      if (answers[key] === 'yes' && typeof answers[`${key}.details`] === 'string'
        && answers[`${key}.details`].trim()) {
        errors[`${key}.details`] = 'Clear this explanation or change the verification answer.';
      }
    }
  }
  
  // Allow an optional note for each supported checklist answer.
  for (const key of [...allowed]) {
    text(`${key}.note`, 2000);
  }

  for (const key of Object.keys(answers)) {
    if (!allowed.has(key)) errors[key] = 'This question is not in the selected checklist.';
  }
  if (Object.keys(errors).length) throw validationError(errors);
  return { templateId: template.id, version: catalog.version, answers };
}
