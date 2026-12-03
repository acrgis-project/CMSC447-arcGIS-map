// Keep edits here until the admin saves the email template and report settings together.
import { useEffect, useRef, useState } from 'react';
import { updateSender, getSystemSettings, saveSystemSettings, sendSettingsTest, type SystemSettings } from './systemSettingsApi';
import '../inspections/inspections.css';
import './system-settings.css';

const editableFields = ['senderAddress', 'recipientAddress', 'defaultSubject', 'defaultMessage', 'reportTitle', 'reportFooter'] as const;

export default function SystemSettingsPanel({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const pending = useRef(false);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [draft, setDraft] = useState<SystemSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);
  const dirty = settings !== null && draft !== null && editableFields.some(field => draft[field] !== settings[field]);

  function change(field: typeof editableFields[number], value: string) {
    setDraft((current) => current ? { ...current, [field]: value } : null);
    setMessage(''); setError('');
  }

  useEffect(() => {
    const previous = document.activeElement;
    const element = dialog.current;
    element?.showModal(); heading.current?.focus();
    return () => { element?.close(); if (previous instanceof HTMLElement) previous.focus(); };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setError(''); setBusy(true);
    void getSystemSettings(controller.signal).then((result) => {
      if (!controller.signal.aborted) { setSettings(result); setDraft(result); }
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not load system settings.');
    }).finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [attempt]);

  async function save() {
    if (pending.current || !draft) return;
    pending.current = true; setBusy(true); setError(''); setMessage('');
    try {
      const result = await saveSystemSettings({ ...draft, senderAddress: settings?.authenticatedSender ?? draft.senderAddress });
      setSettings(result); setDraft(result);
      setMessage('System settings saved.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save system settings.'); }
    finally { pending.current = false; setBusy(false); }
  }
  async function changeSender(credentials?: { address: string; password: string }) {
    if (pending.current || dirty) return;
    pending.current = true; setBusy(true); setError(''); setMessage('');
    try {
      await updateSender(credentials);
      setAttempt(value => value + 1);
      setMessage(credentials ? 'Gmail connection verified and saved.' : 'Sender disconnected.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update the sender.');
    } finally { pending.current = false; setBusy(false); }
  }

  async function sendTest() {
    if (pending.current || dirty) return;
    pending.current = true; setBusy(true); setError(''); setMessage('');
    try { setMessage((await sendSettingsTest()).message); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not send the test email.'); }
    finally { pending.current = false; setBusy(false); }
  }
  function close() {
    if (pending.current) return;
    if (dirty && !window.confirm('Discard unsaved system settings?')) return;
    onClose();
  }

  return <dialog ref={dialog} className="inspection-dialog email-settings" aria-labelledby="email-settings-title"
    onCancel={(event) => { event.preventDefault(); close(); }}>
    <header className="inspection-header">
      <div><p className="eyebrow">Admin</p><h2 id="email-settings-title" ref={heading} tabIndex={-1}>System settings</h2></div>
      <button type="button" disabled={busy} onClick={close}>Close</button>
    </header>
    <div className="inspection-body">
      {settings && <p className="inspection-notice"><strong>{settings.mode === 'gmail' ? 'Gmail delivery' : settings.mode === 'disconnected' ? 'Delivery disconnected' : 'Local test service'}</strong><br />
        {settings.mode === 'gmail' ? 'Failure notifications go to the saved recipient through Gmail.'
          : settings.mode === 'disconnected' ? 'Connect a sender to resume delivery.' : 'Messages go to the local test inbox.'}</p>}
      {error && <p role="alert">{error}</p>}
      <p role="status">{message}</p>
      {!settings || !draft ? error ? <button type="button" onClick={() => setAttempt((value) => value + 1)}>Retry settings</button>
        : <p role="status">Loading settings...</p> : <>
        {settings.editable && <form className="inspection-fields" onSubmit={event => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          void changeSender({ address: String(data.get('address')), password: String(data.get('password')) });
          form.reset();
        }}>
          <h3>Sender connection</h3>
          {settings.authenticatedSender && <p>Connected account: {settings.authenticatedSender}</p>}
          {settings.verifiedAt && <p>Verified {new Date(settings.verifiedAt).toLocaleString()}</p>}
          <label>Gmail address<input required type="email" name="address" /></label>
          <label>Google app password<input required type="password" name="password" autoComplete="new-password" /></label>
          <div className="inspection-actions">
            <button disabled={dirty || busy}>Verify and connect</button>
            {settings.mode === 'gmail' && <button type="button" disabled={dirty || busy} onClick={() => {
              if (window.confirm('Disconnect this sender and pause delivery?')) void changeSender();
            }}>Disconnect</button>}
          </div>
          {dirty && <p>Save or reload the settings below before changing accounts.</p>}
        </form>}
        <form className="inspection-fields" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <h3>Failure notifications</h3>
          <label htmlFor="email-sender">Sender email address
            <input id="email-sender" type="email" required maxLength={254} autoComplete="email" autoCapitalize="none" spellCheck={false}
              value={settings.authenticatedSender ?? draft.senderAddress} disabled={busy || settings.mode === 'gmail'} aria-describedby="email-sender-help"
              onChange={(event) => change('senderAddress', event.target.value)} />
          </label>
          <p id="email-sender-help" className="inspection-note">{settings.mode === 'gmail'
            ? 'Notifications use the connected Gmail account.'
            : 'The From address shown on test notifications.'}</p>
          <label htmlFor="email-recipient">Recipient email address
            <input id="email-recipient" type="email" required maxLength={254} autoCapitalize="none" spellCheck={false}
              value={draft.recipientAddress} disabled={busy} onChange={(event) => change('recipientAddress', event.target.value)} />
          </label>
          <label htmlFor="email-subject">Default subject
            <input id="email-subject" required maxLength={200} value={draft.defaultSubject} disabled={busy}
              aria-describedby="email-template-help" onChange={(event) => change('defaultSubject', event.target.value)} />
          </label>
          <label htmlFor="email-message">Default message
            <textarea id="email-message" required maxLength={10000} rows={5} value={draft.defaultMessage} disabled={busy}
              aria-describedby="email-template-help" onChange={(event) => change('defaultMessage', event.target.value)} />
          </label>
          <p id="email-template-help" className="inspection-note">The subject also includes the facility ID and inspection date. Facility details, failure reasons, and notes are added below your message automatically.</p>
          <h3>Inspection reports</h3>
          <label htmlFor="report-heading">Report title
            <input id="report-heading" required maxLength={120} value={draft.reportTitle} disabled={busy}
              onChange={(event) => change('reportTitle', event.target.value)} />
          </label>
          <label htmlFor="report-footer">Footer (optional)
            <textarea id="report-footer" maxLength={1000} rows={3} value={draft.reportFooter} disabled={busy}
              onChange={(event) => change('reportFooter', event.target.value)} />
          </label>
          <p className="inspection-note">These appear when someone opens a saved, completed inspection.</p>
          <div className="inspection-actions">
            <button type="submit" disabled={busy || !dirty}>{busy ? 'Working...' : 'Save system settings'}</button>
            <button type="button" className="text-button" disabled={busy} onClick={() => {
              if (!dirty || window.confirm('Discard your edits and reload saved settings?')) setAttempt((value) => value + 1);
            }}>Reload saved settings</button>
          </div>
          {settings.updatedAt && <p className="inspection-note">Last saved by {settings.updatedBy} on {new Date(settings.updatedAt).toLocaleString()}.</p>}
        </form>
        <section className="email-settings-test" aria-label="Test sender">
          <h3>Test later</h3>
          <p>Saved recipient: <strong>{settings.recipientAddress}</strong></p>
          <p>No inspection records are created or changed.</p>
          <div className="inspection-actions">
            <button type="button" disabled={busy || dirty || !settings.ready} onClick={() => void sendTest()}>Send test email</button>
            {settings.mode === 'local-test' && <a href="http://localhost:8025" target="_blank" rel="noreferrer">Open test inbox</a>}
          </div>
          {dirty && <p className="inspection-note">Save settings before testing them.</p>}
        </section>
        <p className="inspection-note">{settings.mode === 'gmail' ? 'Gmail acceptance does not guarantee inbox delivery. Check spam if the message does not appear.'
          : 'Switch the server email provider to Gmail when ready for real delivery.'}</p>
      </>}
    </div>
  </dialog>;
}
