// This file connects the ArcGIS map, layer controls, and facility details.
import { useEffect, useRef, useState } from "react";
import identityManager from "@arcgis/core/identity/IdentityManager.js";
import OAuthInfo from "@arcgis/core/identity/OAuthInfo.js";
import type FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import FacilityDetails from "./components/FacilityDetails";
import LayerControls from "./components/LayerControls";
import SearchFacility from "./components/SearchFacility";
import { facilityFromGraphic, getFacilityFields, type Facility } from "./gis/facilities";
import { loadMapLayers, type MapLayerItem } from "./gis/layers";
import { createMap, listenForBmpSelection } from "./gis/map";

const layerUrl = import.meta.env.VITE_ARCGIS_LAYER_URL?.trim();
const clientId = import.meta.env.VITE_ARCGIS_CLIENT_ID?.trim();
const portalSharingUrl = "https://www.arcgis.com/sharing";

// ArcGIS uses this client ID when it asks the user to sign in.
if (clientId) {
  identityManager.registerOAuthInfos([
    new OAuthInfo({ appId: clientId, portalUrl: "https://www.arcgis.com", popup: false }),
  ]);
}

// These states drive the message shown in the GIS connection panel.
type Connection =
  | { state: "unconfigured" }
  | { state: "auth-unconfigured" }
  | { state: "signed-out" }
  | { state: "loading" }
  | { state: "connected"; count: number }
  | { state: "error"; message: string };

// Keep ArcGIS errors readable in the connection panel.
function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = error.message;
    if (typeof message === "string" && message) {
      if (message.includes("You do not have access to this resource")) {
        return "ArcGIS sign-in worked, but this account cannot access the stormwater service.";
      }
      return message;
    }
  }
  return "The ArcGIS request failed.";
}

export default function App() {
  // Keep ArcGIS objects in refs so they stay available without redrawing the page.
  const mapNode = useRef<HTMLDivElement>(null);
  const mapLayers = useRef<MapLayerItem[]>([]);
  const bmpLayer = useRef<FeatureLayer | null>(null);
  const clearSelection = useRef<() => void>(() => {});
  const [layers, setLayers] = useState<MapLayerItem[]>([]);
  const [facility, setFacility] = useState<Facility | null>(null);
  const [connection, setConnection] = useState<Connection>(
    !layerUrl
      ? { state: "unconfigured" }
      : clientId
        ? { state: "loading" }
        : { state: "auth-unconfigured" },
  );

  // Start ArcGIS sign-in, then reload after credentials are saved.
  async function signIn() {
    setConnection({ state: "loading" });
    try {
      await identityManager.getCredential(portalSharingUrl);
      window.location.reload();
    } catch (error) {
      setConnection({ state: "error", message: errorMessage(error) });
    }
  }

  // Clear the saved ArcGIS credentials and return to the signed-out state.
  function signOut() {
    identityManager.destroyCredentials();
    window.location.reload();
  }

  // Update one layer and clear its selection if BMPs are hidden.
  function toggleLayer(id: number, visible: boolean) {
    const item = mapLayers.current.find((entry) => entry.id === id);
    if (!item) return;
    item.layer.visible = visible;
    if (item.layer === bmpLayer.current && !visible) clearSelection.current();
    setLayers([...mapLayers.current]);
  }

  // Apply the same visibility setting to every service layer.
  function toggleAllLayers(visible: boolean) {
    for (const item of mapLayers.current) item.layer.visible = visible;
    if (!visible) clearSelection.current();
    setLayers([...mapLayers.current]);
  }

  function search() {
    let input = document.getElementById("search-field").value;
    if (!input) return;
    console.log(input);
    let fields = getFacilityFields(bmpLayer.current);
    console.log(fields);
    //TODO Currently unsure how to access individual facility from the fields variable
    //Plan: Right now try to get it to return the field with the name given in the search bar
    //Later, show a list beneath the search bar to show all options that fit what have been typed in
    //This could use a proper search algorithm if BMPs are sorted already in the database.
  }

  // Build the map once, then connect layers after ArcGIS sign-in succeeds.
  useEffect(() => {
    if (!mapNode.current) return;

    let disposed = false;
    let stopSelection: { clear(): void; remove(): void } | null = null;
    const { map, view } = createMap(mapNode.current);

    // Load layers, zoom to the BMPs, and listen for facility clicks.
    async function initialize() {
      if (!layerUrl || !clientId) return;

      try {
        await identityManager.checkSignInStatus(portalSharingUrl);
      } catch {
        if (!disposed) setConnection({ state: "signed-out" });
        return;
      }
      if (disposed) return;

      try {
        const loaded = await loadMapLayers(layerUrl);
        if (disposed) return;

        for (const item of loaded.layers) map.add(item.layer);
        mapLayers.current = loaded.layers;
        bmpLayer.current = loaded.bmpLayer;
        setLayers([...loaded.layers]);

        const fields = getFacilityFields(loaded.bmpLayer);
        const count = await loaded.bmpLayer.queryFeatureCount();
        await view.when();
        if (loaded.bmpLayer.fullExtent) {
          await view.goTo(loaded.bmpLayer.fullExtent.expand(1.15));
        }
        if (disposed) return;

        stopSelection = await listenForBmpSelection(
          view,
          loaded.bmpLayer,
          (graphic) => setFacility(graphic ? facilityFromGraphic(graphic, fields) : null),
          (error) => setConnection({ state: "error", message: errorMessage(error) }),
        );
        if (disposed) {
          stopSelection.remove();
          return;
        }
        clearSelection.current = stopSelection.clear;
        setConnection({ state: "connected", count });
      } catch (error) {
        if (!disposed) setConnection({ state: "error", message: errorMessage(error) });
      }
    }

    void initialize();
    // Remove map listeners and release the view when the page closes.
    return () => {
      disposed = true;
      stopSelection?.remove();
      clearSelection.current = () => {};
      mapLayers.current = [];
      bmpLayer.current = null;
      view.destroy();
    };
  }, []);

  // The page has a status and controls sidebar beside the map.
  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="brand-mark" aria-hidden="true">UMBC</div>
        <div>
          <p className="eyebrow">Campus facilities</p>
          <h1>Stormwater map</h1>
        </div>
        <span className="local-badge">Local preview</span>
      </header>

      <main className="workspace">
        <aside className="sidebar">
          {/* Show sign-in, setup, and connection errors here. */}
          <section className="panel">
            <p className="eyebrow">GIS connection</p>
            {connection.state === "unconfigured" && (
              <>
                <h2>Layer not connected</h2>
                <p>Add the published BMP layer URL to <code>VITE_ARCGIS_LAYER_URL</code> in <code>.env</code>, then restart the app.</p>
              </>
            )}
            {connection.state === "auth-unconfigured" && (
              <>
                <h2>ArcGIS sign-in setup needed</h2>
                <p>Add the ArcGIS OAuth client ID to <code>VITE_ARCGIS_CLIENT_ID</code> in <code>.env</code>.</p>
              </>
            )}
            {connection.state === "signed-out" && (
              <>
                <h2>Sign in to view facilities</h2>
                <p>Use an ArcGIS account that can open the stormwater service.</p>
                <button type="button" onClick={() => void signIn()}>Sign in with ArcGIS</button>
              </>
            )}
            {connection.state === "loading" && <p>Checking ArcGIS sign-in and map layers…</p>}
            {connection.state === "connected" && (
              <>
                <h2>Map connected</h2>
                <p>{connection.count} BMP facilities and {layers.length} map layers loaded.</p>
                <p>Click a BMP shape to inspect it.</p>
                <button type="button" onClick={signOut}>Sign out</button>
              </>
            )}
            {connection.state === "error" && (
              <>
                <h2>Connection needs attention</h2>
                <p role="alert">{connection.message}</p>
                <button type="button" onClick={() => window.location.reload()}>Retry connection</button>
                <button type="button" onClick={signOut}>Clear app sign-in</button>
              </>
            )}
          </section>

          {/* Layer and facility panels appear after the map service loads. */}
          {layers.length > 0 && (
            <LayerControls
              layers={layers}
              onToggle={toggleLayer}
              onToggleAll={toggleAllLayers}
            />
          )}
          <FacilityDetails facility={facility} />
        </aside>

        <section className="map-panel" aria-label="Campus stormwater map">
          <div ref={mapNode} className="map-view" />
        </section>

        <SearchFacility
          searchFacility={search}
        />
      </main>
    </div>
  );
}
