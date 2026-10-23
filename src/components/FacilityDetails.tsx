// This panel shows details for the BMP selected on the map.
import { hasFacilityId, type Facility } from "../gis/facilities";
import { useEffect, useState } from 'react';
import { latestInspection, type LatestInspection } from '../features/inspections/inspectionApi';
import { inspectionPreviewEnabled } from '../features/inspections/inspectionPreview';

// A null facility means no BMP is selected yet.
type Props = {
  facility: Facility | null;
  canStartInspection: boolean;
  onStartInspection: (facility: Facility) => void;
  inspectionStatusRefresh: number;
};

// Show the selected BMP fields, or a short prompt when nothing is selected.
export default function FacilityDetails({ facility, canStartInspection, onStartInspection,
  inspectionStatusRefresh }: Props) {
  const [latest, setLatest] = useState<LatestInspection | null>(null);
  const [latestLoading, setLatestLoading] = useState(false);
  const [latestError, setLatestError] = useState('');
  const bmpId = facility?.bmpId;

  useEffect(() => {
    if (!bmpId || !canStartInspection || inspectionPreviewEnabled || bmpId === 'Not available') {
      setLatest(null);
      setLatestLoading(false);
      setLatestError('');
      return;
    }
    let active = true;
    setLatestLoading(true);
    setLatestError('');
    void latestInspection(bmpId).then((record) => {
      if (active) setLatest(record);
    }).catch((cause) => {
      if (active) setLatestError(cause instanceof Error ? cause.message : 'Could not load inspection status.');
    }).finally(() => { if (active) setLatestLoading(false); });
    return () => { active = false; };
  }, [bmpId, canStartInspection, inspectionStatusRefresh]);
  // Use the BMP ID as the heading when the name is missing.
  const title = facility
    ? facility.bmpName === "Not available" ? facility.bmpId : facility.bmpName
    : "";

  return (
    <section className="panel facility-panel">
      <p className="eyebrow">Selected facility</p>
      {facility ? (
        <>
          <h2>{title}</h2>
          <dl>
            <dt>BMP ID</dt><dd>{facility.bmpId}</dd>
            <dt>BMP Name</dt><dd>{facility.bmpName}</dd>
            <dt>Location</dt><dd>{facility.location}</dd>
            <dt>Asset tag</dt><dd>{facility.assetTag ?? "Not provided"}</dd>
            <dt>Type</dt><dd>{facility.type}</dd>
            <dt>SWM number</dt><dd>{facility.trackingNumber}</dd>
          </dl>
          {!inspectionPreviewEnabled && canStartInspection && <div className="facility-latest-inspection" aria-live="polite">
            <h3>Latest submitted inspection</h3>
            {latestLoading ? <p>Loading status...</p>
              : latestError ? <p role="alert">{latestError}</p>
              : latest ? <p><strong>{{ pending: 'Pending', review: 'Review required', pass: 'Pass', fail: 'Fail' }[latest.result.status]}</strong> · {latest.inspectionDate}<br />
                Submitted {new Date(latest.submittedAt).toLocaleString()}</p>
              : <p>No submitted inspection yet.</p>}
          </div>}
          <button
            type="button"
            disabled={!canStartInspection || !hasFacilityId(facility)}
            onClick={() => onStartInspection(facility)}
          >
            Start Inspection
          </button>
          {!hasFacilityId(facility) && <p className="control-hint">A BMP ID is needed to start an inspection.</p>}
        </>
      ) : (
        // Show a prompt until the user selects a facility.
        <div className="empty-details">
          <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M24 41s13-12 13-23a13 13 0 0 0-26 0c0 11 13 23 13 23Z" /><circle cx="24" cy="18" r="4" />
          </svg>
          <h2>Explore a facility</h2>
          <p>Search above or select a BMP shape on the map to see its details here.</p>
          <span className="detail-preview">BMP ID · Facility type · SWM number</span>
        </div>
      )}
    </section>
  );
}
