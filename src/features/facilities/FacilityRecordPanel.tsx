// Both views read the same published record. Only the admin dashboard offers Save.
import { useEffect, useState } from 'react';
import type { Facility } from '../../gis/facilities';
import { loadFacility, saveFacility, type FacilityRecord, type RecordField } from './facilityApi';
import './facility-record.css';

function display(field: RecordField) {
  if (!field.value) return 'Not provided';
  if (field.kind === 'link') {
    try {
      const url = new URL(field.value);
      if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) {
        return <a href={url.href} target="_blank" rel="noreferrer">{field.value}</a>;
      }
    } catch { /* Old non-URL references are still readable as text. */ }
  }
  return field.options?.find(option => option.value === field.value)?.label ?? field.value;
}

type Props = { bmpId: string; onSaved?: (facility: Facility) => void };

export default function FacilityRecordPanel({ bmpId, onSaved }: Props) {
  const [record, setRecord] = useState<FacilityRecord | null>(null);
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setRecord(null);
    setChanges({});
    setError('');
    loadFacility(bmpId, controller.signal).then(data => {
      if (!controller.signal.aborted) setRecord(data);
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not load this facility.');
    });
    return () => controller.abort();
  }, [bmpId, reload]);

  function change(field: RecordField, value: string) {
    setNotice('');
    setChanges(previous => {
      const next = { ...previous, [field.key]: value };
      if (value === field.value) delete next[field.key];
      return next;
    });
  }
  async function save() {
    if (!record || !onSaved || saving) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await saveFacility(bmpId, record.revision, changes);
      setChanges({});
      setNotice('ArcGIS saved the facility.');
      setRecord(null);
      const updated = await loadFacility(bmpId);
      setRecord(updated);
      onSaved(updated.facility);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not complete the request. Reload to check the saved record.');
    } finally { setSaving(false); }
  }
  const dirty = Object.keys(changes).length > 0;
  return <section className="facility-record" aria-label={'Facility record for ' + bmpId}>
    <p><strong>{bmpId}</strong>{record && <> · {record.facility.bmpName}</>}</p>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
    {!record && !error && <p>Loading facility record…</p>}
    {record && <form onSubmit={event => { event.preventDefault(); void save(); }}>
      <fieldset disabled={saving}>
        <legend>Published facility fields</legend>
        {record.fields.map(field => (
          onSaved && field.editable ? <label key={field.key}>{field.label}
            {field.options ? <select value={changes[field.key] ?? field.value} required={field.required}
              onChange={event => change(field, event.target.value)}>
              <option value="">Choose a value</option>
              {field.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select> : <input type={field.kind === 'link' ? 'url' : 'text'} required={field.required}
              maxLength={field.maxLength ?? undefined} value={changes[field.key] ?? field.value}
              onChange={event => change(field, event.target.value)} />}
          </label> : <div key={field.key}><strong>{field.label}</strong><div>{display(field)}</div></div>
        ))}
      </fieldset>
      {!record.fields.some(f => f.kind === 'status') && <p>No facility status field is mapped.</p>}
      {!record.fields.some(f => f.kind === 'link') && <p>No document link fields are mapped.</p>}
      {onSaved && (record.fields.some(f => f.editable)
        ? <button disabled={saving || !dirty}>{saving ? 'Saving…' : 'Save changes to ArcGIS'}</button>
        : <p>ArcGIS exposes these fields as read-only.</p>)}
    </form>}
    {(record || error) && <button type="button" className="text-button" disabled={saving} onClick={() => {
      if (dirty && !window.confirm('Discard unsaved facility edits and reload?')) return;
      setNotice(''); setReload(value => value + 1);
    }}>Reload record</button>}
  </section>;
}
