// Fictional reports exercise history without storing reports or pretending to be field observations.
import { checklistCatalog, type Checklist } from './checklist';
import type { Facility } from '../../gis/facilities';
import type { PreviewRecord } from './inspectionPreview';
import type { InspectionPhoto } from './photoApi';

const facility: Facility = {
  bmpId: 'DEMO-BMP-001', bmpName: 'Example rain garden', assetTag: 'DEMO-TAG-001',
  type: 'Rain Garden', trackingNumber: 'DEMO-SWM-001', location: 'Example campus location (demo)',
};
const inspector = { username: 'demo-inspector', name: 'Demo inspector' };
function exampleChecklist(failed: boolean): Checklist {
  const template = checklistCatalog.templates[0];
  const answers: Checklist['answers'] = {
    inspectionType: 'first', bmpCategory: 'retrofit', isPresent: 'yes',
    outcome: failed ? 'maintenance' : 'functioning', planNumber: 'DEMO-PLAN-1',
    'isPresent.note': 'Demo comment: the facility was identified using the sample plan.',
  };
  for (const section of template.sections) {
    if (section.issues) answers[`s.${section.id}.issuesObserved`] = 'no';
    for (const verification of section.verifications ?? []) answers[`s.${section.id}.v.${verification.id}`] = 'yes';
  }
  if (failed) {
    answers['s.inlets.issuesObserved'] = 'yes';
    answers['s.inlets.issues'] = ['Obstruction'];
    answers['s.inlets.issuesObserved.note'] = 'Demo comment: leaves are blocking the sample inlet.';
    answers.maintenanceActions = 'Example action: clear leaves and inspect the inlet again.';
  }
  return { templateId: template.id, version: checklistCatalog.version, answers };
}

export function inspectionExamples(): PreviewRecord[] {
  const base = { facility, inspector, createdAt: '2026-10-10T14:00:00.000Z', updatedAt: '2026-10-10T14:00:00.000Z',
    revisionDraft: null, revisions: [], version: 1 };
  return [
    { ...base, id: 'DEMO-IN-PROGRESS', status: 'draft', inspectionDate: '2026-11-06', notes: 'Example visit still in progress.', checklist: null,
      result: { status: 'pending', complete: false, flagged: false, reasons: [] }, submittedAt: null },
    { ...base, id: 'DEMO-HISTORY', status: 'submitted', inspectionDate: '2026-10-10',
      notes: 'Example inspection: inlet and outlet were clear. This is fictional test data.',
      checklist: exampleChecklist(false), submittedAt: '2026-10-10T15:00:00.000Z',
      result: { status: 'pass', complete: true, flagged: false, reasons: ['All required sample answers support the functioning outcome.'] },
      revisions: [{ number: 1, date: '2026-10-10T15:00:00.000Z', author: inspector.name, reason: 'Original example report', notes: 'Example inspection: inlet and outlet were clear. This is fictional test data.' }] },
    { ...base, id: 'DEMO-FAILED', status: 'submitted', inspectionDate: '2026-11-02',
      inspector: { username: 'demo-inspector-2', name: 'Second demo inspector' },
      notes: 'Example follow-up visit: leaves obstruct the inlet.\nMaintenance is needed. No actual field inspection took place.',
      checklist: exampleChecklist(true), submittedAt: '2026-11-02T16:00:00.000Z',
      result: { status: 'fail', complete: true, flagged: true, reasons: ['The selected outcome requires maintenance or rehabilitation.'] } },
    { ...base, id: 'DEMO-OLDER', status: 'submitted', inspectionDate: '2026-09-01',
      notes: '', checklist: null, submittedAt: null,
      result: { status: 'pending', complete: false, flagged: false, reasons: ['This older example has no recorded result or checklist.'] } },
    { ...base, id: 'DEMO-OTHER-FACILITY', status: 'submitted', inspectionDate: '2026-10-15',
      facility: { ...facility, bmpId: 'DEMO-BMP-002', bmpName: 'Second example rain garden', assetTag: null },
      notes: 'Different facility used to test filtering.', checklist: exampleChecklist(false), submittedAt: '2026-10-15T15:00:00.000Z',
      result: { status: 'pass', complete: true, flagged: false, reasons: ['All required sample answers support the functioning outcome.'] } },
  ];
}

// An explicitly labeled illustration lets us test the photo viewer without collecting field photos.
export function examplePhotos(inspectionId: string): InspectionPhoto[] {
  return inspectionId === 'DEMO-FAILED' ? [{ id: 'DEMO-PHOTO-1', inspectionId,
    name: 'Demo inlet illustration — not a field photo', contentType: 'image/svg+xml',
    size: 1200, createdAt: '2026-11-02T15:00:00.000Z' }] : [];
}
