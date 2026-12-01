// Use the signed-in ArcGIS account for each role request.
import { inspectionToken } from '../../auth/arcgisToken';

export type AdminDirectory = {
  admins: { username: string; configured: boolean }[];
  inspectors: string[];
};

async function request(options: RequestInit) {
  const token = await inspectionToken();
  const response = await fetch('/api/administrators', {
    ...options,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    signal: options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(20000)])
      : AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message || 'Could not reach account management.');
  }
  return response;
}

export async function loadDirectory(signal: AbortSignal): Promise<AdminDirectory> {
  return (await request({ signal })).json();
}

export async function setAdministrator(username: string, isAdmin: boolean) {
  await request({ method: 'PUT', body: JSON.stringify({ username, isAdmin }) });
}
