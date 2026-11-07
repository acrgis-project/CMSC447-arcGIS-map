// Keep temporary note-revision editing separate from the read-only report viewer.
import { useState } from 'react';
import { savePreview, completePreview, startPreviewRevision, savePreviewRevision, type PreviewRecord } from './inspectionPreview';

// The editor owns its input text. Saving an example updates only the memory store.
export default function InspectionPreviewWork({ record, editing, onBack }: { record: PreviewRecord; editing: boolean; onBack: () => void }) {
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
