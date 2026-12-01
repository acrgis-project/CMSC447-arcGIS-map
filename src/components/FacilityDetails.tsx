// This panel shows details for the BMP selected on the map.
import { hasFacilityId, type Facility } from "../gis/facilities";
import { useEffect, useState } from 'react';
import { latestInspection, type LatestInspection } from '../features/inspections/inspectionApi';
import FacilityRecordPanel from '../features/facilities/FacilityRecordPanel';

function PublishedRecord({ bmpId }: { bmpId: string }) {
  const [open, setOpen] = useState(false);
  return <div>
    <button type="button" className="text-button" aria-expanded={open}
      onClick={() => setOpen(!open)}>{open ? 'Hide facility record' : 'View facility record'}</button>
    {open && <FacilityRecordPanel bmpId={bmpId} />}
  </div>;
}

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

  // The API helper reads memory examples in preview and saved results otherwise.
  useEffect(() => {
    if (!bmpId || !canStartInspection || bmpId === 'Not available') {
      setLatest(null);
      setLatestLoading(false);
      setLatestError('');
      return;
    }
    let active = true;
    setLatest(null);
    setLatestLoading(true);
    setLatestError('');
    void latestInspection(bmpId).then((record) => {
      if (active) setLatest(record);
    }).catch((cause) => {
      if (active) setLatestError(cause instanceof Error ? cause.message : 'Could not load inspection status.');
    }).finally(() => {
      if (active) {
        setLatestLoading(false);
      }
    });
    return () => { active = false; };
  }, [bmpId, canStartInspection, inspectionStatusRefresh]);
  // Use the BMP ID as the heading when the name is missing.
  const title = facility
    ? facility.bmpName === "Not available" ? facility.bmpId : facility.bmpName
    : "";

  return (
    <section className="panel facility-panel">

      <div className="facility-status">
        <p className="eyebrow">Selected facility</p>

        { (facility && latest && latest.result.status==="pass") ? (
          <svg width="800px" height="800px" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M17.8086 9.70558C18.1983 9.31421 18.1969 8.68105 17.8056 8.29137C17.4142 7.90169 16.781 7.90305 16.3913 8.29442L10.6215 14.0892L7.30211 10.816C6.90886 10.4283 6.27571 10.4327 5.88793 10.8259C5.50015 11.2192 5.50459 11.8524 5.89784 12.2401L9.92581 16.212C10.3177 16.5985 10.9482 16.5956 11.3366 16.2056L17.8086 9.70558Z" fill="green"/>
          <path fillRule="evenodd" clipRule="evenodd" d="M12 1C5.92487 1 1 5.92487 1 12C1 18.0751 5.92487 23 12 23C18.0751 23 23 18.0751 23 12C23 5.92487 18.0751 1 12 1ZM3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12Z" fill="green"/>
          </svg>
        )
          : (facility && latest && latest.result.status==="review") ? (
            <svg width="800px" height="800px" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 5.5C12.5523 5.5 13 5.94772 13 6.5L13 13.5C13 14.0523 12.5523 14.5 12 14.5C11.4477 14.5 11 14.0523 11 13.5L11 6.5C11 5.94772 11.4477 5.5 12 5.5Z" fill="blue"/>
            <path d="M12 18.5C12.8284 18.5 13.5 17.8284 13.5 17C13.5 16.1716 12.8284 15.5 12 15.5C11.1716 15.5 10.5 16.1716 10.5 17C10.5 17.8284 11.1716 18.5 12 18.5Z" fill="blue"/>
            <path fillRule="evenodd" clipRule="evenodd" d="M1 12C1 5.92487 5.92487 1 12 1C18.0751 1 23 5.92487 23 12C23 18.0751 18.0751 23 12 23C5.92487 23 1 18.0751 1 12ZM12 3C7.02944 3 3 7.02944 3 12C3 16.9706 7.02944 21 12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3Z" fill="blue"/>
            </svg>
          )
          : (facility && !latest) ? (
            <svg width="800px" height="800px" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 5.5C12.5523 5.5 13 5.94772 13 6.5L13 13.5C13 14.0523 12.5523 14.5 12 14.5C11.4477 14.5 11 14.0523 11 13.5L11 6.5C11 5.94772 11.4477 5.5 12 5.5Z" fill="blue"/>
            <path d="M12 18.5C12.8284 18.5 13.5 17.8284 13.5 17C13.5 16.1716 12.8284 15.5 12 15.5C11.1716 15.5 10.5 16.1716 10.5 17C10.5 17.8284 11.1716 18.5 12 18.5Z" fill="blue"/>
            <path fillRule="evenodd" clipRule="evenodd" d="M1 12C1 5.92487 5.92487 1 12 1C18.0751 1 23 5.92487 23 12C23 18.0751 18.0751 23 12 23C5.92487 23 1 18.0751 1 12ZM12 3C7.02944 3 3 7.02944 3 12C3 16.9706 7.02944 21 12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3Z" fill="blue"/>
            </svg>
          )
          : (facility && latest && latest.result.status==="pending") ? (
            <svg width="800px" height="800px" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path fillRule="evenodd" clipRule="evenodd" d="M8.5 7.5C7.94772 7.5 7.5 7.94772 7.5 8.5V15.5C7.5 16.0523 7.94772 16.5 8.5 16.5H15.5C16.0523 16.5 16.5 16.0523 16.5 15.5V8.5C16.5 7.94772 16.0523 7.5 15.5 7.5H8.5ZM9.5 14.5V9.5H14.5V14.5H9.5Z" fill="#000000"/>
            <path fillRule="evenodd" clipRule="evenodd" d="M12 1C5.92487 1 1 5.92487 1 12C1 18.0751 5.92487 23 12 23C18.0751 23 23 18.0751 23 12C23 5.92487 18.0751 1 12 1ZM3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12Z" fill="#000000"/>
            </svg>
          )
          : (facility && latest && latest.result.status==="fail") ? (
            <svg width="800px" height="800px" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M7.75716 7.75736C8.14768 7.36683 8.78084 7.36683 9.17137 7.75736L11.9998 10.5858L14.8283 7.75736C15.2188 7.36684 15.852 7.36684 16.2425 7.75736C16.6331 8.14789 16.6331 8.78105 16.2425 9.17158L13.4141 12L16.2424 14.8284C16.633 15.2189 16.633 15.8521 16.2424 16.2426C15.8519 16.6332 15.2187 16.6332 14.8282 16.2426L11.9998 13.4143L9.17146 16.2426C8.78094 16.6332 8.14777 16.6332 7.75725 16.2426C7.36672 15.8521 7.36672 15.219 7.75725 14.8284L10.5856 12L7.75716 9.17157C7.36663 8.78104 7.36663 8.14788 7.75716 7.75736Z" fill="red"/>
            <path fillRule="evenodd" clipRule="evenodd" d="M1 12C1 5.92487 5.92487 1 12 1C18.0751 1 23 5.92487 23 12C23 18.0751 18.0751 23 12 23C5.92487 23 1 18.0751 1 12ZM12 3C7.02944 3 3 7.02944 3 12C3 16.9706 7.02944 21 12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3Z" fill="red"/>
            </svg>
          )
          : (facility) ? (
            <svg width="800px" height="800px" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path fillRule="evenodd" clipRule="evenodd" d="M10.661 7.86213C10.4142 8.04749 10.25 8.31328 10.25 8.75C10.25 9.30228 9.80229 9.75 9.25 9.75C8.69772 9.75 8.25 9.30228 8.25 8.75C8.25 7.68672 8.70818 6.82751 9.46005 6.26288C10.1787 5.72317 11.0967 5.5 12 5.5C13.0779 5.5 13.987 5.82418 14.6436 6.44499C15.2951 7.06101 15.6046 7.88116 15.6531 8.7005C15.7483 10.3042 14.864 12.0687 13.2461 12.9932C13.099 13.0773 13.008 13.1462 12.9529 13.1958C13.0783 13.5886 12.9509 14.0345 12.6034 14.2974C12.163 14.6307 11.5359 14.5438 11.2026 14.1034C11.2026 14.1034 11.2031 14.1041 11.2016 14.1021L11.2005 14.1007C10.9606 13.778 10.865 13.355 10.9137 12.9585C10.9974 12.277 11.4727 11.7031 12.2539 11.2568C13.2157 10.7071 13.7065 9.65911 13.6567 8.8189C13.6328 8.41625 13.4898 8.10656 13.2695 7.89822C13.0542 7.69468 12.6721 7.5 12 7.5C11.3981 7.5 10.9411 7.65183 10.661 7.86213Z" fill="#000000"/>
            <path d="M12 18.5C12.8284 18.5 13.5 17.8284 13.5 17C13.5 16.1716 12.8284 15.5 12 15.5C11.1716 15.5 10.5 16.1716 10.5 17C10.5 17.8284 11.1716 18.5 12 18.5Z" fill="#000000"/>
            <path fillRule="evenodd" clipRule="evenodd" d="M1 12C1 5.92487 5.92487 1 12 1C18.0751 1 23 5.92487 23 12C23 18.0751 18.0751 23 12 23C5.92487 23 1 18.0751 1 12ZM12 3C7.02944 3 3 7.02944 3 12C3 16.9706 7.02944 21 12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3Z" fill="#000000"/>
            </svg>
          )
          : (<p></p>)
        }

      </div>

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
          {hasFacilityId(facility) && <PublishedRecord key={facility.bmpId} bmpId={facility.bmpId} />}
          {canStartInspection && <div className="facility-latest-inspection" aria-live="polite">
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
