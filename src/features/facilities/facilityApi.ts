import { inspectionToken } from '../../auth/arcgisToken';
import type { Facility } from '../../gis/facilities';

export type RecordField = {
  key: string; label: string; kind: 'text' | 'status' | 'link'; value: string;
  editable: boolean; required: boolean; maxLength: number | null;
  options: { value: string; label: string }[] | null;
};
export type FacilityRecord = { facility: Facility; fields: RecordField[]; revision: string };

async function request(id: string, options: RequestInit) {
  const token = await inspectionToken();
  const response = await fetch('/api/facilities/' + encodeURIComponent(id), {
    ...options, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(60000)]) : AbortSignal.timeout(60000),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.message || 'Could not access this facility.');
  }
  return response;
}
export type FacilityOption = Pick<Facility, 'bmpId' | 'bmpName'>;

export async function loadFacilityList(signal: AbortSignal): Promise<FacilityOption[]> {
  return (await request('', { signal })).json();
}
export async function loadFacility(id: string, signal?: AbortSignal): Promise<FacilityRecord> {
  return (await request(id, { signal })).json();
}
export async function saveFacility(id: string, revision: string, changes: Record<string, string>) {
  await request(id, { method: 'PATCH', body: JSON.stringify({ revision, changes }) });
}
