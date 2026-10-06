import { useEffect, useRef, useState } from "react";
import Basemap from "@arcgis/core/Basemap.js";
import ArcGISMap from "@arcgis/core/Map.js";
import esriRequest from "@arcgis/core/request.js";
import identityManager from "@arcgis/core/identity/IdentityManager.js";
import OAuthInfo from "@arcgis/core/identity/OAuthInfo.js";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import OpenStreetMapLayer from "@arcgis/core/layers/OpenStreetMapLayer.js";
import SimpleRenderer from "@arcgis/core/renderers/SimpleRenderer.js";
import SimpleFillSymbol from "@arcgis/core/symbols/SimpleFillSymbol.js";
import MapView from "@arcgis/core/views/MapView.js";

const layerUrl = import.meta.env.VITE_ARCGIS_LAYER_URL?.trim();
const clientId = import.meta.env.VITE_ARCGIS_CLIENT_ID?.trim();
const portalUrl = "https://www.arcgis.com";
const trackingField = import.meta.env.VITE_ARCGIS_TRACKING_FIELD?.trim() || "SWM_Tracki";
const typeField = import.meta.env.VITE_ARCGIS_TYPE_FIELD?.trim() || "Facility_T";
const nameField = import.meta.env.VITE_ARCGIS_NAME_FIELD?.trim();

if (clientId) {
  identityManager.registerOAuthInfos([
    new OAuthInfo({ appId: clientId, portalUrl, popup: false }),
  ]);
}

type Connection =
  | { state: "unconfigured" }
  | { state: "auth-unconfigured" }
  | { state: "signed-out" }
  | { state: "loading" }
  | { state: "connected"; count: number; geometryType: string }
  | { state: "error"; message: string };

type Facility = {
  trackingNumber: string;
  type: string;
  name: string | null;
};

function displayValue(value: unknown): string {
  return value === null || value === undefined || value === ""
    ? "Not available"
    : String(value);
}

function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = error.message;
    if (typeof message === "string" && message) {
      if (message.includes("You do not have access to this resource")) {
        return "ArcGIS sign-in worked, but this account cannot access the stormwater layer. Check the layer owner and sharing settings in ArcGIS.";
      }
      return message;
    }
  }
  return "The ArcGIS request failed.";
}

export default function App() {
  const mapNode = useRef<HTMLDivElement>(null);
  const [connection, setConnection] = useState<Connection>(
    !layerUrl
      ? { state: "unconfigured" }
      : clientId
        ? { state: "loading" }
        : { state: "auth-unconfigured" },
  );
  const [facility, setFacility] = useState<Facility | null>(null);

  async function signIn() {
    setConnection({ state: "loading" });
    try {
      await identityManager.getCredential(`${portalUrl}/sharing`);
      window.location.reload();
    } catch (error) {
      setConnection({ state: "error", message: errorMessage(error) });
    }
  }

  function signOut() {
    identityManager.destroyCredentials();
    window.location.reload();
  }

  useEffect(() => {
    if (!mapNode.current) return;

    let disposed = false;
    const map = new ArcGISMap({
      basemap: new Basemap({ baseLayers: [new OpenStreetMapLayer()] }),
    });
    const view = new MapView({
      container: mapNode.current,
      map,
      center: [-76.7113, 39.2555],
      zoom: 16,
      popupEnabled: false,
    });

    async function connectLayer() {
      if (!layerUrl) return;

      let featureUrl = layerUrl.replace(/\/$/, "");
      if (/\/FeatureServer$/i.test(featureUrl)) {
        const response = await esriRequest(featureUrl, {
          query: { f: "json" },
          responseType: "json",
        });
        const service = response.data as { layers?: Array<{ id: number; name: string }> };
        const layers = service.layers ?? [];
        if (layers.length !== 1) {
          const names = layers.map((layer) => `${layer.name} (${layer.id})`).join(", ");
          throw new Error(
            layers.length === 0
              ? "The service has no feature layers."
              : `This service has multiple layers: ${names}. Set the URL to the BMP sublayer.`,
          );
        }
        featureUrl += `/${layers[0].id}`;
      }
      if (disposed) return;

      const layer = new FeatureLayer({
        url: featureUrl,
        outFields: ["*"],
        renderer: new SimpleRenderer({
          symbol: new SimpleFillSymbol({
            color: [0, 121, 110, 0.25],
            outline: { color: [0, 90, 80], width: 1.5 },
          }),
        }),
      });
      map.add(layer);
      await layer.load();
      await view.when();
      if (disposed) return;

      const actualTrackingField = layer.fields.find(
        (field) => field.name.toLowerCase() === trackingField.toLowerCase(),
      )?.name;
      const actualTypeField = layer.fields.find(
        (field) => field.name.toLowerCase() === typeField.toLowerCase(),
      )?.name;
      const actualNameField = nameField
        ? layer.fields.find((field) => field.name.toLowerCase() === nameField.toLowerCase())?.name
        : null;

      if (!actualTrackingField || !actualTypeField || (nameField && !actualNameField)) {
        throw new Error("The published layer does not have the configured facility fields. Check its field list and .env settings.");
      }

      const count = await layer.queryFeatureCount();
      if (disposed) return;

      if (layer.fullExtent) {
        await view.goTo(layer.fullExtent.expand(1.15));
      }
      if (disposed) return;

      setConnection({
        state: "connected",
        count,
        geometryType: layer.geometryType || "unknown",
      });

      view.on("click", async (event) => {
        try {
          const hit = await view.hitTest(event, { include: layer });
          if (disposed) return;
          const match = hit.results.find(
            (result) => result.type === "graphic" && result.graphic.layer === layer,
          );
          if (!match || match.type !== "graphic") return;

          const attributes = match.graphic.attributes;
          setFacility({
            trackingNumber: displayValue(attributes[actualTrackingField]),
            type: displayValue(attributes[actualTypeField]),
            name: actualNameField ? displayValue(attributes[actualNameField]) : null,
          });
        } catch (error) {
          if (!disposed) setConnection({ state: "error", message: errorMessage(error) });
        }
      });
    }

    async function initialize() {
      if (!layerUrl || !clientId) return;

      try {
        await identityManager.checkSignInStatus(`${portalUrl}/sharing`);
      } catch {
        if (!disposed) setConnection({ state: "signed-out" });
        return;
      }
      if (disposed) return;

      try {
        await connectLayer();
      } catch (error) {
        if (!disposed) setConnection({ state: "error", message: errorMessage(error) });
      }
    }

    void initialize();

    return () => {
      disposed = true;
      view.destroy();
    };
  }, []);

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
          <section className="panel">
            <p className="eyebrow">GIS connection</p>
            {connection.state === "unconfigured" && (
              <>
                <h2>Layer not connected</h2>
                <p>Add the published BMP layer URL to <code>VITE_ARCGIS_LAYER_URL</code> in <code>.env</code>, then restart the app.</p>
                <p>The map background alone does not mean the facility data is connected.</p>
              </>
            )}
            {connection.state === "auth-unconfigured" && (
              <>
                <h2>ArcGIS sign-in setup needed</h2>
                <p>This BMP service is private. Register an ArcGIS Online OAuth app with <code>http://localhost:5173/</code> as its redirect URL, then add its client ID to <code>VITE_ARCGIS_CLIENT_ID</code> in <code>.env</code>.</p>
              </>
            )}
            {connection.state === "signed-out" && (
              <>
                <h2>Sign in to view facilities</h2>
                <p>Use your ArcGIS organization account to open the private BMP layer.</p>
                <button type="button" onClick={() => void signIn()}>Sign in with ArcGIS</button>
              </>
            )}
            {connection.state === "loading" && <p>Checking ArcGIS sign-in and layer access…</p>}
            {connection.state === "connected" && (
              <>
                <h2>Layer connected</h2>
                <p>{connection.count} facilities reported by the service.</p>
                <p>Geometry: {connection.geometryType}</p>
                <p>Click a facility shape to inspect it.</p>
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

          <section className="panel facility-panel">
            <p className="eyebrow">Selected facility</p>
            {facility ? (
              <>
                <h2>{facility.trackingNumber}</h2>
                <dl>
                  <dt>Type</dt><dd>{facility.type}</dd>
                  <dt>Name</dt><dd>{facility.name ?? "Name field not mapped yet"}</dd>
                </dl>
              </>
            ) : <p>No facility selected.</p>}
          </section>
        </aside>

        <section className="map-panel" aria-label="Campus stormwater map">
          <div ref={mapNode} className="map-view" />
        </section>
      </main>
    </div>
  );
}
