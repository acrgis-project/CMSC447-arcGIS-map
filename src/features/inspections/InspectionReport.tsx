// A read-only report keeps saved facility values, checklist answers, and photos together.
import { useEffect, useRef, useState } from 'react';
import type { Inspection } from './inspectionApi';
import { getInspectionReport } from './inspectionHistoryApi';
import { inspectionPreviewEnabled } from './inspectionPreview';
import ChecklistDetails from './ChecklistDetails';
import InspectionPhotoGallery from './InspectionPhotoGallery';
import InspectionResultBadge from './InspectionResultBadge';
import './inspections.css';

export default function InspectionReport({ id, onClose }: { id: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [record, setRecord] = useState<Inspection | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const previous = document.activeElement;
    const element = dialog.current;
    element?.showModal(); heading.current?.focus();
    return () => { element?.close(); if (previous instanceof HTMLElement) previous.focus(); };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setRecord(null); setError('');
    void getInspectionReport(id, controller.signal).then((inspection) => {
      if (!controller.signal.aborted) setRecord(inspection);
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not load this report.');
    });
    return () => controller.abort();
  }, [id, attempt]);
  return <dialog ref={dialog} className="inspection-dialog inspection-report" aria-labelledby="report-title"
    onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <header className="inspection-header">
      <div><p className="eyebrow">{inspectionPreviewEnabled ? 'Demo report · Memory only' : 'Completed inspection'}</p>
        <h2 id="report-title" ref={heading} tabIndex={-1}>Inspection report</h2></div>
      <button type="button" onClick={onClose}>Close report</button>
    </header>
    <div className="inspection-body">
      {error ? <div role="alert"><p>{error}</p><button type="button" onClick={() => setAttempt((value) => value + 1)}>Retry report</button></div>
        : !record ? <p role="status">Loading report…</p> : <>
        <section><h3>{record.facility.bmpName}</h3><InspectionResultBadge result={record.result} />
          <dl className="report-facts">
            <div><dt>Inspection date</dt><dd>{record.inspectionDate}</dd></div>
            <div><dt>Inspector</dt><dd>{record.inspector.name} ({record.inspector.username})</dd></div>
            <div><dt>Submitted</dt><dd>{record.submittedAt ? new Date(record.submittedAt).toLocaleString() : 'Not recorded'}</dd></div>
            <div><dt>Record ID</dt><dd>{record.id}</dd></div>
          </dl>
          {record.result.reasons.length > 0 && <ul>{record.result.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>}
        </section>
        <section><h3>Facility information</h3><p className="inspection-note">Values saved with this inspection.</p>
          <dl className="report-facts">
            <div><dt>BMP ID</dt><dd>{record.facility.bmpId}</dd></div>
            <div><dt>BMP name</dt><dd>{record.facility.bmpName}</dd></div>
            <div><dt>Asset tag</dt><dd>{record.facility.assetTag ?? 'Not provided'}</dd></div>
            <div><dt>Facility type</dt><dd>{record.facility.type}</dd></div>
            <div><dt>SWM number</dt><dd>{record.facility.trackingNumber}</dd></div>
            <div><dt>Location</dt><dd>{record.facility.location ?? 'Not available'}</dd></div>
          </dl>
        </section>
        <section><h3>Notes and comments</h3><p className="report-text">{record.notes.trim() || 'No general comments recorded.'}</p>
          <p className="inspection-note">Question-specific comments appear with their checklist answers below.</p></section>
        <ChecklistDetails checklist={record.checklist} />
        <InspectionPhotoGallery key={record.id} inspectionId={record.id} />
      </>}
    </div>
  </dialog>;
}
