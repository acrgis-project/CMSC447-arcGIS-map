// This file lays out the map and passes GIS values to the panels.
import AppHeader from "./components/AppHeader";
import MapPanel from "./components/MapPanel";
import FacilitySearch from "./components/FacilitySearch";
import FacilityTypeFilter from "./components/FacilityTypeFilter";
import MapCanvas from "./components/MapCanvas";
import { useStormwaterMap } from "./hooks/useStormwaterMap";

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

  return (
    <div className="app-shell">
      <AppHeader />

      <main className="workspace">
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
        />
      </main>
    </div>
  );
}
