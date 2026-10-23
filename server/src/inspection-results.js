import { readFileSync } from 'node:fs';
import { validateChecklist } from './checklists.js';

const catalog = JSON.parse(readFileSync(new URL('./checklist-templates.json', import.meta.url), 'utf8'));

// A result can be shown for a draft, but only a complete, consistent checklist can pass.
export function calculateInspectionResult(checklist) {
  let complete = false;
  try {
    validateChecklist(checklist, true);
    complete = true;
  } catch (error) {
    if (error.status !== 422) throw error;
  }
  const answers = checklist?.answers ?? {};
  const failureReasons = [];
  if (answers.isPresent === 'no') failureReasons.push('The BMP is recorded as absent.');
  if (answers.outcome === 'maintenance') failureReasons.push('The selected outcome requires maintenance or rehabilitation.');
  if (answers.outcome === 'downgrade') failureReasons.push('The selected outcome recommends a pollutant-removal downgrade.');
  if (failureReasons.length) {
    return { status: 'fail', complete, flagged: true, reasons: failureReasons };
  }
  if (!complete) {
    return { status: 'pending', complete: false, flagged: false,
      reasons: ['Complete and save the required checklist answers to calculate a pass.'] };
  }

  const template = catalog.templates.find((item) => item.id === checklist.templateId);
  const reviewReasons = [];
  for (const section of template.sections) {
    const prefix = `s.${section.id}`;
    if (section.issues && answers[`${prefix}.issuesObserved`] !== 'no') {
      reviewReasons.push(`${section.title}: issues were observed or could not be verified.`);
    }
    for (const verification of section.verifications ?? []) {
      if (answers[`${prefix}.v.${verification.id}`] !== 'yes') {
        reviewReasons.push(`${section.title}: ${verification.label}`);
      }
    }
  }
  if (reviewReasons.length) {
    return { status: 'review', complete: true, flagged: false, reasons: reviewReasons };
  }
  return { status: 'pass', complete: true, flagged: false,
    reasons: ['The BMP is present, the selected outcome is functioning, and all issue and verification answers support it.'] };
}
