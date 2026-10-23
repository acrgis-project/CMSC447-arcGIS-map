// Temporary demo records. No API, localStorage, or database writes belong in this file.
import type { Facility } from '../../gis/facilities';
import type { Inspection } from './inspectionApi';

export const inspectionPreviewEnabled = import.meta.env?.VITE_INSPECTION_PREVIEW === 'true';

// A revision changes a report. A new site visit gets a separate inspection record.
export type PreviewRevision = { number: number; date: string; author: string; reason: string; notes: string };
export type PreviewRecord = Inspection & { revisions: PreviewRevision[]; revisionDraft: { notes: string; reason: string } | null };

const sampleFacility: Facility = {
  bmpId: 'DEMO-BMP-001', bmpName: 'Example rain garden', assetTag: 'DEMO-TAG-001',
  type: 'Rain Garden', trackingNumber: 'DEMO-SWM-001',
  location: 'Example campus location (demo)',
};
const inspector = { username: 'demo-inspector', name: 'Demo inspector' };
const sampleDate = '2026-10-10T14:00:00.000Z';
const initialNotes = 'Example inspection: inlet checked and light debris noted.';
const revisedNotes = 'Example correction: debris was at the outlet, not the inlet.';
const pendingResult = { status: 'pending' as const, complete: false, flagged: false, reasons: [] };

function examples(): PreviewRecord[] {
  const base = { facility: sampleFacility, inspector, inspectionDate: '2026-10-10', createdAt: sampleDate, updatedAt: sampleDate, result: pendingResult, submittedAt: null };
  return [
    { ...base, id: 'DEMO-IN-PROGRESS', status: 'draft', version: 1, notes: 'Example visit still in progress.', checklist: null, revisions: [], revisionDraft: null },
    { ...base, id: 'DEMO-HISTORY', status: 'submitted', version: 2, notes: revisedNotes, checklist: null, revisionDraft: null,
      revisions: [
        { number: 1, date: sampleDate, author: inspector.name, reason: 'Original example report', notes: initialNotes },
        { number: 2, date: '2026-10-11T15:00:00.000Z', author: inspector.name, reason: 'Corrected the location of debris', notes: revisedNotes },
      ] },
  ];
}

let records = examples();
const listeners = new Set<() => void>();
export const getPreviewRecords = () => records;
export function subscribeToPreview(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function publish(next: PreviewRecord[]) {
  records = next;
  listeners.forEach((listener) => listener());
}
function update(id: string, change: (record: PreviewRecord) => PreviewRecord) {
  publish(records.map((record) => record.id === id ? change(record) : record));
}
export function resetPreview() { publish(examples()); }

export function startPreview(facility: Facility, inspectionDate: string) {
  const existing = records.find((record) => record.facility.bmpId === facility.bmpId && record.status === 'draft');
  if (existing) return { inspection: existing, resumed: true };
  const now = new Date().toISOString();
  const inspection: PreviewRecord = {
    id: `DEMO-${crypto.randomUUID()}`, facility: { ...facility }, inspector, status: 'draft',
    inspectionDate, notes: '', checklist: null, result: pendingResult, version: 1, createdAt: now, updatedAt: now, submittedAt: null, revisions: [], revisionDraft: null,
  };
  publish([inspection, ...records]);
  return { inspection, resumed: false };
}

export function savePreview(inspection: Inspection, inspectionDate: string, notes: string) {
  const current = records.find((record) => record.id === inspection.id);
  if (!current || current.status !== 'draft' || current.version !== inspection.version) {
    throw new Error('This demo draft changed. Close and reopen it before editing.');
  }
  const saved = { ...current, inspectionDate, notes, version: current.version + 1, updatedAt: new Date().toISOString() };
  update(current.id, () => saved);
  return { inspection: saved };
}

// Completing an example only moves it into the demo history; it is not a real submission.
export function completePreview(id: string, notes: string) {
  update(id, (record) => record.status !== 'draft' ? record : {
    ...record, status: 'submitted', notes, version: record.version + 1, updatedAt: new Date().toISOString(), submittedAt: new Date().toISOString(),
    revisions: [{ number: 1, date: new Date().toISOString(), author: inspector.name, reason: 'Original demo inspection', notes }],
  });
}
export function startPreviewRevision(id: string) {
  update(id, (record) => record.status !== 'submitted' || record.revisionDraft ? record : {
    ...record, revisionDraft: { notes: record.notes, reason: '' },
  });
}
export function savePreviewRevision(id: string, notes: string, reason: string, complete: boolean) {
  if (complete && !reason.trim()) throw new Error('Explain what changed before completing the demo revision.');
  update(id, (record) => {
    if (!record.revisionDraft) return record;
    if (!complete) return { ...record, revisionDraft: { notes, reason } };
    const now = new Date().toISOString();
    return {
      ...record, notes, revisionDraft: null, version: record.version + 1, updatedAt: now,
      revisions: [...record.revisions, { number: record.revisions.length + 1, date: now, author: inspector.name, reason: reason.trim(), notes }],
    };
  });
}
