// The server chooses the recipient. The browser only checks or retries delivery.
import { inspectionToken } from './inspectionApi';

export type EmailStatus = 'pending' | 'not_sent' | 'sent' | 'failed' | 'disabled';
export type EmailNotification = {
  status: EmailStatus;
  recipient: string | null;
  sentAt: string | null;
  lastAttemptAt: string | null;
  attempts: number;
  mode: string | null;
};

export async function inspectionEmailStatus(id: string, retry = false, signal?: AbortSignal): Promise<EmailNotification> {
  const token = await inspectionToken();
  const response = await fetch(`/api/inspections/${encodeURIComponent(id)}/email`, {
    method: retry ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}` },
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30000)]) : AbortSignal.timeout(30000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok && !(response.status === 503 && result?.emailNotification?.status === 'failed')) {
    throw new Error(result?.message || 'Could not check email delivery. Try again.');
  }
  const notification = result.emailNotification;
  return { status: notification.status, recipient: notification.recipient ?? null,
    sentAt: notification.sentAt ?? null, lastAttemptAt: notification.lastAttemptAt ?? null,
    attempts: notification.attempts ?? 0, mode: notification.mode ?? null };
}
