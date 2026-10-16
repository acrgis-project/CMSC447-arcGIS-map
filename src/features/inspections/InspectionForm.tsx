// Confirm the BMP, open its saved draft, and keep edits here until Save draft succeeds.
import { useEffect, useRef, useState } from "react";
import type { Facility } from "../../gis/facilities";
import FacilityConfirmation from "./FacilityConfirmation";
import { startInspection, saveInspection, type Inspection } from './inspectionApi';
import { inspectionPreviewEnabled } from './inspectionPreview';
import "./inspections.css";

type Props = {
  facility: Facility;
  onClose: () => void;
};

// Use the inspector's local date so an evening inspection does not become tomorrow.
function today(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function InspectionForm({ facility, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [busy, setBusy] = useState(false);
  const requestPending = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const facilityConfirmed = inspection !== null;
  const [initialDate] = useState(today);
  const [inspectionDate, setInspectionDate] = useState(initialDate);
  const [notes, setNotes] = useState("");
  const isDirty = inspection !== null && (inspectionDate !== inspection.inspectionDate || notes !== inspection.notes);

  // Only open the form after the server has created or retrieved this inspector's draft.
  async function confirmFacility() {
    if (requestPending.current) return;
    requestPending.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await startInspection(facility, initialDate);
      setInspection(result.inspection);
      setInspectionDate(result.inspection.inspectionDate);
      setNotes(result.inspection.notes);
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
  async function saveDraft() {
    if (!inspection || requestPending.current) return;
    requestPending.current = true;
    setBusy(true);
    setError(null);
    setMessage('');
    try {
      const result = await saveInspection(inspection, inspectionDate, notes);
      setInspection(result.inspection);
      setMessage(inspectionPreviewEnabled ? 'Demo changes kept in this tab only.' : 'Draft saved.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save the draft.');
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
    if (requestPending.current) return;
    if (isDirty && !window.confirm("Discard these inspection entries? They have not been saved.")) return;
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
            {facilityConfirmed ? "New inspection" : "Confirm your facility"}
          </h2>
        </div>
        <button type="button" className="text-button" disabled={busy} onClick={closeForm}>Back to map</button>
      </header>

      <div className="inspection-body">
        <p id="inspection-draft-notice" className="inspection-notice">
          {inspectionPreviewEnabled ? 'Preview only. Uses a demo inspector. No database writes; refreshing clears all demo changes.'
            : inspection ? 'Draft inspection. Save your changes before closing. This is not a submitted report.'
            : 'Confirm this facility to create or reopen your saved inspection draft.'}
        </p>
        {error && <p role="alert" className="inspection-notice">{error}</p>}
        <p role="status">{message}{isDirty ? ' You have unsaved changes.' : ''}</p>
        <FacilityConfirmation
          facility={inspection?.facility ?? facility}
          confirmed={facilityConfirmed}
          busy={busy}
          onConfirm={() => void confirmFacility()}
        />

        {inspection && (
          <form className="inspection-fields" aria-label="Inspection details" onSubmit={(event) => { event.preventDefault(); void saveDraft(); }}>
            <h3>Inspection information</h3>
            <p className="inspection-note">Record ID: {inspection.id}<br />
              {inspectionPreviewEnabled ? 'Updated in this tab' : 'Last saved'}: {new Date(inspection.updatedAt).toLocaleString()}</p>
            <div className="inspection-field-row">
              <label htmlFor="inspection-date">Inspection date
                <input id="inspection-date" type="date" required min="1900-01-01" max="9999-12-31" disabled={busy} value={inspectionDate} onChange={(event) => setInspectionDate(event.target.value)} />
              </label>
              <label htmlFor="inspection-inspector">Inspector name
                <input id="inspection-inspector" type="text" value={`${inspection.inspector.name} (${inspection.inspector.username})`} readOnly />
              </label>
            </div>
            <label htmlFor="inspection-notes">Notes
              <textarea id="inspection-notes" rows={4} maxLength={10000} disabled={busy} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add initial observations about this facility" />
            </label>
            <button type="submit" disabled={busy || !isDirty}>{busy ? 'Saving...' : inspectionPreviewEnabled ? 'Keep demo changes' : 'Save draft'}</button>
            {/* TODO: Add the approved BMP checklist and final submission. */}
            <p className="inspection-note">Checklist questions and report submission are not available yet.</p>
          </form>
        )}
      </div>
    </dialog>
  );
}
