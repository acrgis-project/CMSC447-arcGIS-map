// This panel shows details for the BMP selected on the map.
import { hasFacilityId, type Facility } from "../gis/facilities";

// A null facility means no BMP is selected yet.
type Props = {
  facility: Facility | null;
  canStartInspection: boolean;
  onStartInspection: (facility: Facility) => void;
};

// Show the selected BMP fields, or a short prompt when nothing is selected.
export default function FacilityDetails({ facility, canStartInspection, onStartInspection }: Props) {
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
