// Send inspection requests using the existing ArcGIS login. Never store its token here.
import identityManager from '@arcgis/core/identity/IdentityManager.js';
import type { Facility } from '../../gis/facilities';
import type { Checklist } from './checklist';
import { inspectionPreviewEnabled, startPreview, savePreview, getPreviewRecords } from './inspectionPreview';

export type InspectionResult = {
  status: 'pending' | 'review' | 'pass' | 'fail';
  complete: boolean;
  flagged: boolean;
  reasons: string[];
};

export type Inspection = {
  id: string;
  facility: Facility;
  inspector: { username: string; name: string };
  status: 'draft' | 'submitted';
  inspectionDate: string;
  notes: string;
  checklist: Checklist | null;
  result: InspectionResult;
  version: number;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
};

export type LatestInspection = {
  id: string;
  inspectionDate: string;
  submittedAt: string;
  result: InspectionResult;
};

export class InspectionApiError extends Error {
  constructor(message: string, public fields: Record<string, string> = {}) { super(message); }
}

export async function inspectionToken(): Promise<string> {
  try {
    const credential = await identityManager.checkSignInStatus('https://www.arcgis.com/sharing');
    return credential.token;
  } catch {
    throw new Error('Your ArcGIS session expired. Sign in again before saving.');
  }
}

async function request(path: string, method: string, body: unknown): Promise<{
  inspection: Inspection; resumed?: boolean; checklistValidated?: boolean;
  photoCount?: number; alreadySubmitted?: boolean;
}> {
  const token = await inspectionToken();
  let response: Response;
  try {
    response = await fetch(`/api/inspections${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new Error('Could not reach the inspection server. Your entries are still here; try again.');
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.inspection) {
    throw new InspectionApiError(result?.message || 'The inspection server is unavailable. Try again.', result?.fields);
  }
  // Existing report snapshots predate the map's location field. Do not invent a location for them.
  result.inspection.facility.location ??= 'Not available';
  return result;
}

export async function startInspection(facility: Facility, inspectionDate: string) {
  if (inspectionPreviewEnabled) return startPreview(facility, inspectionDate);
  return request('', 'POST', { bmpId: facility.bmpId, confirmedFacility: facility, inspectionDate });
}

export async function saveInspection(inspection: Inspection, inspectionDate: string, notes: string,
  checklist: Checklist | null, requireComplete = false) {
  if (inspectionPreviewEnabled) return savePreview(inspection, inspectionDate, notes);
  return request(`/${inspection.id}`, 'PATCH', { inspectionDate, notes, checklist, requireComplete, version: inspection.version });
}

export async function submitInspection(inspection: Inspection, inspectionDate: string, notes: string,
  checklist: Checklist | null): Promise<{ inspection: Inspection; photoCount: number; alreadySubmitted: boolean }> {
  const result = await request(`/${inspection.id}/submit`, 'POST',
    { inspectionDate, notes, checklist, version: inspection.version });
  return { inspection: result.inspection, photoCount: result.photoCount ?? 0,
    alreadySubmitted: result.alreadySubmitted ?? false };
}

export async function latestInspection(bmpId: string): Promise<LatestInspection | null> {
  if (inspectionPreviewEnabled) {
    const latest = getPreviewRecords().filter((item) => item.facility.bmpId === bmpId && item.status === 'submitted')
      .sort((a, b) => b.inspectionDate.localeCompare(a.inspectionDate) || (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''))[0];
    return latest ? { id: latest.id, inspectionDate: latest.inspectionDate, submittedAt: latest.submittedAt ?? '', result: latest.result } : null;
  }
  const token = await inspectionToken();
  let response: Response;
  try {
    response = await fetch(`/api/inspections/latest?${new URLSearchParams({ bmpId })}`, {
      headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new Error('Could not load the latest inspection status.');
  }
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.message || 'Could not load the latest inspection status.');
  }
  return (await response.json()).latestInspection;
}
