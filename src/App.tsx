// This file lays out the map and passes GIS values to the panels.
import { useState } from "react";
import AppHeader from "./components/AppHeader";
import MapPanel from "./components/MapPanel";
import FacilitySearch from "./components/FacilitySearch";
import FacilityTypeFilter from "./components/FacilityTypeFilter";
import MapCanvas from "./components/MapCanvas";
import { useStormwaterMap } from "./hooks/useStormwaterMap";
import { hasFacilityId, type Facility } from "./gis/facilities";
import InspectionForm from "./features/inspections/InspectionForm";
import InspectionsPage from './features/inspections/InspectionsPage';
import AnnualReportPage from './features/reports/AnnualReportPage'; //C:\Users\yazli\Downloads\arcGIS Map\CMSC447-arcGIS-map\src\features\inspections\reports
import type { AppView } from './components/AppNavigation'; //C:\Users\yazli\Downloads\arcGIS Map\CMSC447-arcGIS-map\src\features\inspections\reports
import { inspectionPreviewEnabled } from './features/inspections/inspectionPreview';

export default function App() {
  const {
    mapNode,
    controlsNode,
    panelNode,
    facility,
    facilityTypes,
    selectedType,
    typeFilterError,
    searchResults,
    searching,
    hasSearched,
    searchError,
    assetTagAvailable,
    connection,
    signIn,
    signOut,
    filterByType,
    searchFacilities,
    selectSearchResult,
    clearSearch,
    showCampus,
  } = useStormwaterMap();

  const [inspectionFacility, setInspectionFacility] = useState<Facility | null>(null);
  const [view, setView] = useState<AppView>('map');
  const [inspectionStatusRefresh, setInspectionStatusRefresh] = useState(0);

  function startInspection(selectedFacility: Facility) {
    if (connection.state !== "connected" || !hasFacilityId(selectedFacility)) return;
    // Keep the inspection tied to this BMP, even if the map selection changes.
    setInspectionFacility({ ...selectedFacility });
  }

  return (
    <div className="app-shell">
      <AppHeader view={view} onChange={setView} />
      {inspectionPreviewEnabled && <p className="inspection-preview-banner">Inspection preview · Changes stay in this tab only · Database writes are disabled</p>}

      {/* Keep ArcGIS mounted so switching tabs preserves the map position and selection. */}
      <main id="map-workspace" className="workspace" hidden={view !== 'map'} aria-label="Facility map">
        <div className="workspace-heading">
          <div>
            <p className="eyebrow">Facility explorer</p>
            <h2>Find a facility. Explore the map.</h2>
          </div>
          <span className="map-key"><span aria-hidden="true" />BMP facility footprint</span>
        </div>
        <div ref={controlsNode} className="map-toolbar" aria-label="Find and filter facilities">
          <FacilitySearch
            results={searchResults}
            searching={searching}
            hasSearched={hasSearched}
            error={searchError}
            assetTagAvailable={assetTagAvailable}
            selectedType={selectedType}
            disabled={connection.state !== "connected"}
            onSearch={(text) => void searchFacilities(text)}
            onClear={clearSearch}
            onSelect={(result) => void selectSearchResult(result)}
          />
          <div className="map-tools">
            <FacilityTypeFilter
              types={facilityTypes}
              selectedType={selectedType}
              error={typeFilterError}
              disabled={connection.state !== "connected"}
              onChange={filterByType}
            />
            <button type="button" className="campus-button" onClick={() => void showCampus()} aria-label="Return to campus view">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="m3 10 9-7 9 7M5 9v12h14V9M9 21v-7h6v7" />
              </svg>
              Campus view
            </button>
          </div>
        </div>
        <MapCanvas mapRef={mapNode} />
        <MapPanel
          panelRef={panelNode}
          facility={facility}
          connection={connection}
          onSignIn={() => void signIn()}
          onSignOut={signOut}
          onStartInspection={startInspection}
          inspectionStatusRefresh={inspectionStatusRefresh}
        />
      </main>
      <InspectionsPage facility={facility} active={view === 'inspections'}
        canStart={connection.state === 'connected'} refresh={inspectionStatusRefresh}
        onMap={() => setView('map')} onStart={startInspection} />
      {view === 'reports' && <AnnualReportPage />}
      {inspectionFacility && (
        <InspectionForm facility={inspectionFacility} onClose={() => setInspectionFacility(null)}
          onSubmitted={() => setInspectionStatusRefresh((current) => current + 1)} />
      )}
    </div>
  );
}
