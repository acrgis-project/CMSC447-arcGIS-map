// Show the same facility identity during confirmation and while filling out the form.
import type { Facility } from "../../gis/facilities";

type Props = {
  facility: Facility;
  onConfirm: () => void;
  busy?: boolean;
};

export default function FacilityConfirmation({ facility, onConfirm, busy = false }: Props) {
  return (
    <section className="inspection-facility" aria-labelledby="inspection-facility-title">
      <p className="eyebrow">Check the facility</p>
      <h3 id="inspection-facility-title">{facility.bmpName === "Not available" ? facility.bmpId : facility.bmpName}</h3>
      <dl>
        <div><dt>BMP ID</dt><dd>{facility.bmpId}</dd></div>
        <div><dt>Asset tag</dt><dd>{facility.assetTag ?? "Not provided"}</dd></div>
        <div><dt>Facility type</dt><dd>{facility.type}</dd></div>
        <div><dt>Location</dt><dd>{facility.location}</dd></div>
        <div><dt>SWM number</dt><dd>{facility.trackingNumber}</dd></div>
      </dl>
      {!facility.assetTag && <p className="inspection-note">Asset tag not provided. This inspection will use the BMP ID shown above.</p>}
      <div className="inspection-confirm">
        <p>Is this the facility you are inspecting? If it is not, go back to the map and choose the correct BMP.</p>
        <button type="button" disabled={busy} onClick={onConfirm}>
          {busy ? 'Opening draft...' : 'Confirm facility and continue'}
        </button>
      </div>
    </section>
  );
}
