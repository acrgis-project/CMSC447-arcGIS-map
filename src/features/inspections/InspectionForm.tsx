// Confirm the BMP, open its saved draft, and keep edits here until Save draft succeeds.
import { useEffect, useRef, useState } from "react";
import type { Facility } from "../../gis/facilities";
import FacilityConfirmation from "./FacilityConfirmation";
import ChecklistEditor from './ChecklistEditor';
import PhotoUploader from './PhotoUploader';
import InspectionEmailStatus from './InspectionEmailStatus';
import type { Checklist } from './checklist';
import { startInspection, saveInspection, submitInspection, InspectionApiError, type Inspection } from './inspectionApi';
import { inspectionPreviewEnabled } from './inspectionPreview';
import "./inspections.css";

type Props = {
  facility: Facility;
  onClose: () => void;
  onSubmitted: () => void;
};

// Use the inspector's local date so an evening inspection does not become tomorrow.
function today(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function InspectionForm({ facility, onClose, onSubmitted }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [pendingPhotoCount, setPendingPhotoCount] = useState(0);
  const [submittedPhotoCount, setSubmittedPhotoCount] = useState<number | null>(null);
  const requestPending = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const facilityConfirmed = inspection !== null;
  const [initialDate] = useState(today);
  const [inspectionDate, setInspectionDate] = useState(initialDate);
  const [notes, setNotes] = useState("");
  const [checklist, setChecklist] = useState<Checklist | null>(null);
  const [checklistErrors, setChecklistErrors] = useState<Record<string, string>>({});
  const isDirty = inspection?.status === 'draft' && (inspectionDate !== inspection.inspectionDate || notes !== inspection.notes
    || JSON.stringify(checklist) !== JSON.stringify(inspection.checklist));

  // Only open the form after the server has created or retrieved this inspector's draft.
  async function confirmFacility() {
    if (requestPending.current || photoBusy) return;
    requestPending.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await startInspection(facility, initialDate);
      setInspection(result.inspection);
      setInspectionDate(result.inspection.inspectionDate);
      setNotes(result.inspection.notes);
      setChecklist(result.inspection.checklist);
      setMessage(result.resumed ? 'Existing draft reopened with its original facility details.' : 'Inspection draft created.');
      heading.current?.focus();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not open the inspection.');
    } finally {
      requestPending.current = false;
      setBusy(false);
    }
  }

  // Update our saved copy only after PostgreSQL confirms the change.
  async function saveDraft(requireComplete = false) {
    if (!inspection || inspection.status !== 'draft' || requestPending.current) return;
    requestPending.current = true;
    setBusy(true);
    setError(null);
    setChecklistErrors({});
    setMessage('');
    try {
      const result = await saveInspection(inspection, inspectionDate, notes, checklist, requireComplete);
      setInspection(result.inspection);
      setChecklist(result.inspection.checklist);
      setMessage(inspectionPreviewEnabled ? 'Demo changes kept in this tab only.'
        : requireComplete ? 'All required checklist answers are complete and saved. This is still a draft.' : 'Draft saved.');
    } catch (error) {
      if (error instanceof InspectionApiError) {
        setChecklistErrors(error.fields);
        if (Object.keys(error.fields).length) dialog.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }
      setError(error instanceof Error ? error.message : 'Could not save the draft.');
    } finally {
      requestPending.current = false;
      setBusy(false);
    }
  }

  async function submitDraft() {
    if (!inspection || inspection.status !== 'draft' || requestPending.current || photoBusy) return;
    if (pendingPhotoCount) {
      setError('Upload or clear the selected photos before submitting.');
      return;
    }
    if (!dialog.current?.querySelector<HTMLFormElement>('form.inspection-fields')?.reportValidity()) return;
    requestPending.current = true;
    setBusy(true);
    setError(null);
    setChecklistErrors({});
    setMessage('');
    try {
      const result = await submitInspection(inspection, inspectionDate, notes, checklist);
      setInspection(result.inspection);
      setChecklist(result.inspection.checklist);
      setSubmittedPhotoCount(result.photoCount);
      onSubmitted();
      heading.current?.focus();
    } catch (cause) {
      if (cause instanceof InspectionApiError) {
        setChecklistErrors(cause.fields);
        if (Object.keys(cause.fields).length) dialog.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }
      setError(cause instanceof Error ? cause.message : 'Could not submit the inspection.');
    } finally {
      requestPending.current = false;
      setBusy(false);
    }
  }

  // A modal keeps the map mounted, handles keyboard focus, and blocks accidental map clicks.
  useEffect(() => {
    const element = dialog.current;
    const returnFocus = document.activeElement;
    element?.showModal();
    heading.current?.focus();
    return () => {
      element?.close();
      if (returnFocus instanceof HTMLElement) returnFocus.focus();
    };
  }, []);

  // These entries are not saved yet. Warn before a reload or navigation loses them.
  useEffect(() => {
    if (!isDirty) return;
    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [isDirty]);

  function closeForm() {
    if (requestPending.current || photoBusy) return;
    if (inspection?.status === 'draft' && isDirty
      && !window.confirm("Discard these inspection entries? They have not been saved.")) return;
    onClose();
  }

  return (
    <dialog
      ref={dialog}
      className="inspection-dialog"
      aria-labelledby="inspection-title"
      aria-describedby="inspection-draft-notice"
      onCancel={(event) => { event.preventDefault(); closeForm(); }}
    >
      <header className="inspection-header">
        <div>
          <p className="eyebrow">{facilityConfirmed ? "Inspection details" : "Start inspection"}</p>
          <h2 ref={heading} tabIndex={-1} id="inspection-title">
            {inspection?.status === 'submitted' ? 'Inspection submitted'
              : facilityConfirmed ? "Inspection draft" : "Confirm your facility"}
          </h2>
        </div>
        <button type="button" className="text-button" disabled={busy || photoBusy} onClick={closeForm}>Back to map</button>
      </header>

      <div className="inspection-body">
        <p id="inspection-draft-notice" className="inspection-notice">
          {inspectionPreviewEnabled ? 'Preview only. Uses a demo inspector. No database writes; refreshing clears all demo changes.'
            : inspection?.status === 'submitted' ? 'Submission saved. This inspection is now read-only.'
            : inspection ? 'Draft inspection. Save your changes before closing or submit the completed checklist.'
            : 'Confirm this facility to create or reopen your saved inspection draft.'}
        </p>
        {error && <p role="alert" className="inspection-notice">{error}</p>}
        <p role="status">{message}{isDirty ? ' You have unsaved changes.' : ''}</p>
        {!inspection && <FacilityConfirmation
          facility={facility}
          busy={busy}
          onConfirm={() => void confirmFacility()}
        />}

        {inspection?.status === 'submitted' && <section className="inspection-confirmation" role="status">
          <h3>Inspection submitted</h3>
          <p><strong>{inspection.result.status === 'fail' ? 'Fail' : 'Pass'}</strong> · {inspection.facility.bmpName} ({inspection.facility.bmpId})</p>
          <p>Inspection date: {inspection.inspectionDate}<br />
            Submitted: {inspection.submittedAt ? new Date(inspection.submittedAt).toLocaleString() : 'Just now'}<br />
            Record ID: {inspection.id}<br />
            Photos saved: {submittedPhotoCount ?? 0}</p>
          
          <section className="inspection-saved-notes">
            <h4>Inspection Notes</h4>

            <p className="inspection-submitted-notes">
              <strong>General comments:</strong>
              {' '}
              {inspection.notes || 'None entered.'}
            </p>

            <h4>Individual Question Notes</h4>

            {Object.entries(inspection.checklist?.answers ?? {})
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
              ))}
          </section>

          {inspection.result.flagged && <p className="inspection-result-flag">Failed inspection flagged for follow-up.</p>}
          <p>The facility panel shows the newest submitted inspection by inspection date.</p>
          {inspection.result.status === 'fail' && <InspectionEmailStatus key={inspection.id} inspectionId={inspection.id} />}
          <PhotoUploader inspectionId={inspection.id} onUploadBusyChange={setPhotoBusy}
            onPendingPhotosChange={setPendingPhotoCount} disabled readOnly />
          <button type="button" onClick={closeForm}>Back to map</button>
        </section>}

        {inspection?.status === 'draft' && (
          <form className="inspection-fields" aria-label="Inspection details" onSubmit={(event) => { event.preventDefault(); void saveDraft(); }}>
            <h3>Inspection information</h3>
            <p className="inspection-note">Record ID: {inspection.id}<br />
              {inspectionPreviewEnabled ? 'Updated in this tab' : 'Last saved'}: {new Date(inspection.updatedAt).toLocaleString()}</p>
            <fieldset className="inspection-prefill">
              <legend>Facility information from ArcGIS</legend>
              <div className="inspection-field-row">
                <label htmlFor="inspection-bmp-id">Facility ID
                  <input id="inspection-bmp-id" type="text" value={inspection.facility.bmpId} readOnly />
                </label>
                <label htmlFor="inspection-bmp-name">Project/BMP name
                  <input id="inspection-bmp-name" type="text" value={inspection.facility.bmpName} readOnly />
                </label>
                <label htmlFor="inspection-asset-tag">Asset tag
                  <input id="inspection-asset-tag" type="text" value={inspection.facility.assetTag ?? 'Not provided'} readOnly />
                </label>
                <label htmlFor="inspection-facility-type">Facility type
                  <input id="inspection-facility-type" type="text" value={inspection.facility.type} readOnly />
                </label>
                <label htmlFor="inspection-location">Location
                  <input id="inspection-location" type="text" value={inspection.facility.location} readOnly />
                </label>
              </div>
            </fieldset>
            <div className="inspection-field-row">
              <label htmlFor="inspection-date">Inspection date
                <input id="inspection-date" type="date" required min="1900-01-01" max="9999-12-31" disabled={busy} value={inspectionDate} onChange={(event) => setInspectionDate(event.target.value)} />
              </label>
              <label htmlFor="inspection-inspector">Inspector name
                <input id="inspection-inspector" type="text" value={`${inspection.inspector.name} (${inspection.inspector.username})`} readOnly />
              </label>
            </div>
            {/* <label htmlFor="inspection-notes">Notes
              <textarea id="inspection-notes" rows={4} maxLength={10000} disabled={busy} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add initial observations about this facility" />
            </label> */}
            <label htmlFor="inspection-notes">
              General Inspection Comments
              <textarea
                id="inspection-notes"
                rows={4}
                maxLength={10000}
                disabled={busy}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Enter general observations, maintenance concerns, or additional comments about this BMP..."
              />
            </label>
            {!inspectionPreviewEnabled && <ChecklistEditor checklist={checklist}
              onChange={(next) => { setChecklist(next); setChecklistErrors({}); setError(null); setMessage(''); }}
              errors={checklistErrors} disabled={busy} />}
            {!inspectionPreviewEnabled && <section className={`inspection-result inspection-result-${inspection.result.status}`}
              aria-labelledby="inspection-result-title" aria-live="polite">
              <h3 id="inspection-result-title">Inspection result</h3>
              <p className="inspection-result-label">{{ pending: 'Pending', review: 'Review required', pass: 'Pass', fail: 'Fail' }[inspection.result.status]}</p>
              {inspection.result.flagged && <p className="inspection-result-flag">Failed inspection flagged for follow-up.</p>}
              {!inspection.result.complete && <p>Required checklist answers are incomplete. This result is provisional.</p>}
              {isDirty && <p>Showing the last saved result. Save the draft to recalculate it from your changes.</p>}
              <ul>{inspection.result.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
            </section>}
            {!inspectionPreviewEnabled && <PhotoUploader inspectionId={inspection.id} onUploadBusyChange={setPhotoBusy}
              onPendingPhotosChange={setPendingPhotoCount} disabled={busy} />}
            <div className="inspection-actions">
              <button type="submit" disabled={busy || !isDirty}>{busy ? 'Saving...' : inspectionPreviewEnabled ? 'Keep demo changes' : 'Save draft'}</button>
              {!inspectionPreviewEnabled && <button type="button" disabled={busy}
                onClick={() => void saveDraft(true)}>Check required answers and save</button>}
              {!inspectionPreviewEnabled && <button type="button" disabled={busy || photoBusy}
                onClick={() => void submitDraft()}>Submit inspection</button>}
            </div>
            {!inspectionPreviewEnabled && <p className="inspection-note">Submission saves the current date, notes, and checklist answers with all uploaded photos. Required answers must be complete, and answers marked for review must be resolved.</p>}
          </form>
        )}
      </div>
    </dialog>
  );
}
