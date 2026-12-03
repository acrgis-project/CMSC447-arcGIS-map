// The existing settings endpoint saves both sections in one request.
import { inspectionToken } from '../inspections/inspectionApi';

export type SystemSettings = {
  senderAddress: string; recipientAddress: string; defaultSubject: string; defaultMessage: string;
  reportTitle: string; reportFooter: string;
  version: number; updatedBy: string | null; updatedAt: string | null; mode: 'local-test' | 'gmail' | 'disconnected';
  editable: boolean; verifiedAt: string | null; ready: boolean; authenticatedSender: string | null;
};

async function request(path: string, method: string, body?: unknown, signal?: AbortSignal) {
  const token = await inspectionToken();
  const response = await fetch(`/api/email-settings${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000),
  });
  if (response.status === 204) return;
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.message || 'Could not reach system settings. Try again.');
  return result;
}

export function getSystemSettings(signal?: AbortSignal): Promise<SystemSettings> {
  return request('', 'GET', undefined, signal);
}
export function saveSystemSettings(settings: SystemSettings): Promise<SystemSettings> {
  return request('', 'PUT', settings);
}
export function sendSettingsTest(): Promise<{ message: string }> {
  return request('/test', 'POST');
}

export function updateSender(credentials?: { address: string; password: string }): Promise<void> {
  return request('/sender', credentials ? 'PUT' : 'DELETE', credentials);
}
