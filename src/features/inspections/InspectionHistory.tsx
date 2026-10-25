// Browse demo inspections and revisions without reading or changing saved database records.
import { useState, useSyncExternalStore } from 'react';
import type { Facility } from '../../gis/facilities';
import {
  getPreviewRecords, subscribeToPreview, resetPreview, savePreview, completePreview,
  startPreviewRevision, savePreviewRevision, type PreviewRecord,
} from './inspectionPreview';
import './inspection-history.css';

export default function InspectionHistory({ facility }: { facility: Facility | null }) {
  const records = useSyncExternalStore(subscribeToPreview, getPreviewRecords);
  const [section, setSection] = useState<'progress' | 'history'>('progress');
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const filtered = records.filter((record) => !selectedOnly || record.facility.bmpId === facility?.bmpId);
  const ongoing = filtered.filter((record) => record.status === 'draft' || record.revisionDraft);
  const history = filtered.filter((record) => record.status === 'submitted');
  const visible = section === 'progress' ? ongoing : history;
  const opened = visible.find((record) => record.id === openedId);

  return (
    <section className="panel inspection-history" aria-label="Inspection preview">
      <p className="eyebrow">Temporary preview</p>
      <h2>Inspections</h2>
      <p className="preview-notice">Sample data only. Nothing here is stored in the database. Refreshing clears your changes.</p>
      <label className="history-filter"><input type="checkbox" checked={selectedOnly} disabled={!facility}
        onChange={(event) => { setSelectedOnly(event.target.checked); setOpenedId(null); }} />
        {facility ? `Only ${facility.bmpId}` : 'Select a facility to filter'}
      </label>
      <nav className="history-tabs" aria-label="Inspection sections">
        <button type="button" aria-pressed={section === 'progress'} onClick={() => { setSection('progress'); setOpenedId(null); }}>In progress ({ongoing.length})</button>
        <button type="button" aria-pressed={section === 'history'} onClick={() => { setSection('history'); setOpenedId(null); }}>History ({history.length})</button>
      </nav>
      {opened ? <HistoryEntry key={`${opened.id}-${section}`} record={opened} editing={section === 'progress'}
        onBack={() => setOpenedId(null)} /> : (
        <ul className="history-list">
          {visible.map((record) => (
            <li key={record.id}><button type="button" onClick={() => setOpenedId(record.id)}>
              <span className="history-badge">{section === 'progress' ? record.revisionDraft ? 'Revision in progress' : 'Inspection draft' : `Completed · ${record.revisions.length} versions`}</span>
              <strong>{record.facility.bmpName}</strong>
              <span>{record.facility.bmpId} · {record.inspectionDate}</span>
              <span>{record.inspector.name}</span>
              <span className="history-action">{section === 'progress' ? 'Continue demo →' : 'View history →'}</span>
            </button></li>
          ))}
          {!visible.length && <li>No {section === 'progress' ? 'ongoing work' : 'completed examples'}{selectedOnly ? ' for this facility' : ''}.</li>}
        </ul>
      )}
      <button type="button" className="text-button" onClick={() => { resetPreview(); setOpenedId(null); }}>Reset demo examples</button>
    </section>
  );
}

// The editor owns its input text. Saving an example updates only the memory store.
function HistoryEntry({ record, editing, onBack }: { record: PreviewRecord; editing: boolean; onBack: () => void }) {
  const [notes, setNotes] = useState(record.revisionDraft?.notes ?? record.notes);
  const [reason, setReason] = useState(record.revisionDraft?.reason ?? '');
  const [message, setMessage] = useState('');
  function save(complete: boolean) {
    try {
      if (record.revisionDraft) savePreviewRevision(record.id, notes, reason, complete);
      else if (complete) completePreview(record.id, notes);
      else savePreview(record, record.inspectionDate, notes);
      if (complete) onBack();
      else setMessage('Kept in this tab only. Refreshing clears these changes.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not update the example.'); }
  }
  return (
    <div className="history-entry">
      <button type="button" className="text-button" onClick={onBack}>Back to list</button>
      <h3>{record.facility.bmpName}</h3>
      <p>{record.facility.bmpId} · {record.inspectionDate}<br />{record.inspector.name}</p>
      {editing ? <form onSubmit={(event) => { event.preventDefault(); save(false); }}>
        <label>Notes<textarea value={notes} maxLength={10000} rows={5} onChange={(event) => setNotes(event.target.value)} /></label>
        {record.revisionDraft && <label>Reason for revision<input value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} /></label>}
        <p role="status">{message}</p>
        <div className="history-actions">
          <button type="submit">Keep demo changes</button>
          <button type="button" disabled={!!record.revisionDraft && !reason.trim()} onClick={() => save(true)}>Complete demo {record.revisionDraft ? 'revision' : 'inspection'}</button>
        </div>
      </form> : <>

        {/**  displays notes from any history record that has a checklist attached*/}
        <section className="inspection-saved-notes">
          <h4>General Inspection Comments</h4>

          <p className="inspection-submitted-notes">
            {record.notes || 'No general comments recorded.'}
          </p>

          <h4>Individual Question Notes</h4>

          {Object.entries(record.checklist?.answers ?? {})
            .filter(([key, value]) =>
              key.endsWith('.note') &&
              typeof value === 'string' &&
              value.trim() !== ''
            ).length === 0 ? (
              <p>No question-specific notes recorded.</p>
            ) : (
              Object.entries(record.checklist?.answers ?? {})
                .filter(([key, value]) =>
                  key.endsWith('.note') &&
                  typeof value === 'string' &&
                  value.trim() !== ''
                )
                .map(([key, value]) => (
                  <div key={key} className="inspection-question-note">
                    <strong>{key.slice(0, -5)}</strong>
                    <p>{value}</p>
                  </div>
                ))
            )}
        </section>

        <button type="button" disabled={!!record.revisionDraft} onClick={() => { startPreviewRevision(record.id); setMessage('Revision started. Find it under In progress.'); }}>Start demo revision</button>
        <p role="status">{record.revisionDraft ? 'A revision is in progress. The completed versions below remain unchanged.' : message}</p>
        <h3>Version history</h3>
        <ol className="revision-timeline">
          {[...record.revisions].reverse().map((revision) => <li key={revision.number}>
            <strong>Version {revision.number}</strong>
            <p>{revision.author} · {new Date(revision.date).toLocaleDateString()}</p>
            <p><strong>Reason:</strong> {revision.reason}</p>
            <details><summary>Read this version</summary><p>{revision.notes}</p></details>
          </li>)}
        </ol>
      </>}
    </div>
  );
}
