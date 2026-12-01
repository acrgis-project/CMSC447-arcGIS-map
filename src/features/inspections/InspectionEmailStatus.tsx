// Show email progress separately from the saved report, with a retry for mail errors.
import { useEffect, useRef, useState } from 'react';
import { inspectionPreviewEnabled } from './inspectionPreview';
import { inspectionEmailStatus, type EmailStatus, type EmailNotification } from './inspectionEmailApi';

const messages: Record<EmailStatus, string> = {
  pending: 'The inspection is saved. Its email has not been sent yet.',
  not_sent: 'No email has been sent for this report.',
  sent: 'The email service accepted the notification. This does not confirm delivery to the recipient’s inbox.',
  failed: 'The inspection is saved, but its email could not be sent. Check the email configuration and retry.',
  disabled: 'Email delivery is not configured. The inspection is saved.',
};

export default function InspectionEmailStatus({ inspectionId }: { inspectionId: string }) {
  const [notification, setNotification] = useState<EmailNotification | null>(null);
  const status = notification?.status;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(false);
  useEffect(() => {
    if (inspectionPreviewEnabled) return;
    const controller = new AbortController();
    setNotification(null); setError('');
    void inspectionEmailStatus(inspectionId, false, controller.signal).then((next) => {
      if (!controller.signal.aborted) setNotification(next);
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not check email delivery.');
    });
    return () => controller.abort();
  }, [inspectionId, attempt]);

  async function retryEmail() {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try { setNotification(await inspectionEmailStatus(inspectionId, true)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not retry the email.'); }
    finally { pending.current = false; setBusy(false); }
  }

  return <section className="inspection-notice" aria-label="Failure email">
    <h3>Failure notification</h3>
    <p role="status">{inspectionPreviewEnabled ? 'Demo report only. No email is sent from preview records.'
      : status ? messages[status] : 'Checking email delivery...'}</p>
    {error && <p role="alert">{error}</p>}
    {notification && !inspectionPreviewEnabled && <>
      <dl className="report-facts">
        <div><dt>Notification status</dt><dd>{{ pending: 'Pending', not_sent: 'Not sent', sent: 'Sent', failed: 'Failed', disabled: 'Disabled' }[notification.status]}</dd></div>
        <div><dt>Recipient used</dt><dd>{notification.recipient ?? 'Not recorded'}</dd></div>
        <div><dt>Sent date/time</dt><dd>{notification.sentAt ? new Date(notification.sentAt).toLocaleString() : 'Not recorded'}</dd></div>
        <div><dt>Last attempt</dt><dd>{notification.lastAttemptAt ? new Date(notification.lastAttemptAt).toLocaleString() : 'Not recorded'}</dd></div>
        <div><dt>Send attempts</dt><dd>{notification.attempts}</dd></div>
      </dl>
      {notification.mode === 'local-test' && <p>Local test only. This notification was captured in Mailpit and was not delivered to Gmail.</p>}
      {notification.mode === 'gmail' && <p>Provider: Gmail.</p>}
    </>}
    {!inspectionPreviewEnabled && <>
      {error && <button type="button" disabled={busy} onClick={() => setAttempt((value) => value + 1)}>Check email status</button>}
      {status && ['pending', 'not_sent', 'failed'].includes(status) &&
        <button type="button" disabled={busy} onClick={() => void retryEmail()}>{busy ? 'Sending...' : status === 'failed' ? 'Retry email' : 'Send notification'}</button>}
    </>}
  </section>;
}
