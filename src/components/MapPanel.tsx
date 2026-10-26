// Desktop sidebar and mobile bottom panel share the same facility and account views.
import { useEffect, useState, type Ref } from "react";
import type { Facility } from "../gis/facilities";
import type { MapConnection } from "../hooks/useStormwaterMap";
import ConnectionPanel from "./ConnectionPanel";
import FacilityDetails from "./FacilityDetails";
import InspectionHistory from '../features/inspections/InspectionHistory';
import { inspectionPreviewEnabled } from '../features/inspections/inspectionPreview';

type Props = {
  panelRef: Ref<HTMLElement>;
  facility: Facility | null;
  connection: MapConnection;
  onSignIn: () => void;
  onSignOut: () => void;
  onStartInspection: (facility: Facility) => void;
  inspectionStatusRefresh: number;
};

export default function MapPanel({ panelRef, facility, connection, onSignIn, onSignOut, onStartInspection,
  inspectionStatusRefresh }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [activePanel, setActivePanel] = useState<"facility" | "inspections" | "account">("facility");

  // Show sign-in or errors immediately. Connected maps start with a compact summary.
  useEffect(() => {
    if (connection.state === "loading") return;
    const connected = connection.state === "connected";
    setActivePanel(connected ? "facility" : "account");
    setExpanded(!connected);
  }, [connection.state]);

  useEffect(() => {
    if (facility) {
      setActivePanel("facility");
      setExpanded(false);
    }
  }, [facility]);

  const title = facility
    ? (facility.bmpName === "Not available" ? facility.bmpId : facility.bmpName)
    : "Explore campus";
  const summary = facility ? facility.bmpId
    : connection.state === "connected" ? `${connection.count} BMP facilities · Select a shape or search above`
    : connection.state === "loading" ? "Connecting to ArcGIS..."
    : "Open the panel to connect to ArcGIS";

  return (
    <aside ref={panelRef} className={`map-dock sidebar ${expanded ? "is-expanded" : ""}`} aria-label="Facility and account panel">
      <button
        type="button"
        className="dock-toggle"
        aria-expanded={expanded}
        aria-controls="map-panel-content"
        onClick={() => setExpanded(!expanded)}
      >
        <span className="dock-grip" aria-hidden="true" />
        <span className="dock-summary">
          <span className="dock-title">{title}</span>
          <span className="dock-subtitle">{summary}</span>
        </span>
        <span className="dock-action">{expanded ? "Hide" : "Details"} <span aria-hidden="true">{expanded ? "⌄" : "⌃"}</span></span>
      </button>

      <div id="map-panel-content" className="dock-content">
        <nav className="dock-tabs" aria-label="Map panel views">
          <button type="button" aria-pressed={activePanel === "facility"} onClick={() => setActivePanel("facility")}>Facility</button>
          {inspectionPreviewEnabled && <button type="button" aria-pressed={activePanel === 'inspections'} onClick={() => setActivePanel('inspections')}>Inspections</button>}
          <button type="button" aria-pressed={activePanel === "account"} onClick={() => setActivePanel("account")}>Account</button>
        </nav>
        {activePanel === 'inspections' ? <InspectionHistory facility={facility} /> : activePanel === "facility"
          ? <FacilityDetails
              facility={facility}
              canStartInspection={connection.state === "connected"}
              onStartInspection={onStartInspection}
              inspectionStatusRefresh={inspectionStatusRefresh}
            />
          : <ConnectionPanel connection={connection} onSignIn={onSignIn} onSignOut={onSignOut} />}
      </div>
    </aside>
  );
}
