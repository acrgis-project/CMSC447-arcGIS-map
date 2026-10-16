// Send inspection requests using the existing ArcGIS login. Never store its token here.
import identityManager from '@arcgis/core/identity/IdentityManager.js';
import type { Facility } from '../../gis/facilities';
import { inspectionPreviewEnabled, startPreview, savePreview } from './inspectionPreview';

export type Inspection = {
  id: string;
  facility: Facility;
  inspector: { username: string; name: string };
  status: 'draft' | 'submitted';
  inspectionDate: string;
  notes: string;
  version: number;
  createdAt: string;
  updatedAt: string;
};

async function request(path: string, method: string, body: unknown): Promise<{ inspection: Inspection; resumed?: boolean }> {
  let token: string;
  try {
    const credential = await identityManager.checkSignInStatus('https://www.arcgis.com/sharing');
    token = credential.token;
  } catch {
    throw new Error('Your ArcGIS session expired. Sign in again before saving.');
  }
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
    throw new Error(result?.message || 'The inspection server is unavailable. Try again.');
  }
  // Existing report snapshots predate the map's location field. Do not invent a location for them.
  result.inspection.facility.location ??= 'Not available';
  return result;
}

export async function startInspection(facility: Facility, inspectionDate: string) {
  if (inspectionPreviewEnabled) return startPreview(facility, inspectionDate);
  return request('', 'POST', { bmpId: facility.bmpId, confirmedFacility: facility, inspectionDate });
}

export async function saveInspection(inspection: Inspection, inspectionDate: string, notes: string) {
  if (inspectionPreviewEnabled) return savePreview(inspection, inspectionDate, notes);
  return request(`/${inspection.id}`, 'PATCH', { inspectionDate, notes, version: inspection.version });
}
