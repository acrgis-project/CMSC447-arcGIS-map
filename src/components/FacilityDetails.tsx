// This panel shows details for the BMP selected on the map.
import type { Facility } from "../gis/facilities";

// A null facility means no BMP is selected yet.
type Props = { facility: Facility | null };

// Show the selected BMP fields, or a short prompt when nothing is selected.
export default function FacilityDetails({ facility }: Props) {
  return (
    <section className="panel facility-panel">
      <p className="eyebrow">Selected facility</p>
      {facility ? (
        <>
          <h2>{facility.bmpName === "Not available" ? facility.trackingNumber : facility.bmpName}</h2>
          <dl>
            <dt>BMP ID</dt><dd>{facility.bmpId}</dd>
            <dt>BMP Name</dt><dd>{facility.bmpName}</dd>
            <dt>Type</dt><dd>{facility.type}</dd>
            <dt>Tracking</dt><dd>{facility.trackingNumber}</dd>
          </dl>
        </>
      ) : (
        <p>Click a BMP shape on the map to see its details.</p>
      )}
    </section>
  );
}
