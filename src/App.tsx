import { useEffect, useRef, useState } from "react";
import Basemap from "@arcgis/core/Basemap.js";
import ArcGISMap from "@arcgis/core/Map.js";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import OpenStreetMapLayer from "@arcgis/core/layers/OpenStreetMapLayer.js";
import MapView from "@arcgis/core/views/MapView.js";

const layerUrl = import.meta.env.VITE_ARCGIS_LAYER_URL?.trim();
const trackingField = import.meta.env.VITE_ARCGIS_TRACKING_FIELD?.trim() || "SWM_Tracki";
const typeField = import.meta.env.VITE_ARCGIS_TYPE_FIELD?.trim() || "Facility_T";
const nameField = import.meta.env.VITE_ARCGIS_NAME_FIELD?.trim();

type Connection =
  | { state: "unconfigured" }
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
  return error instanceof Error ? error.message : "The ArcGIS request failed.";
}

export default function App() {
  const mapNode = useRef<HTMLDivElement>(null);
  const [connection, setConnection] = useState<Connection>(
    layerUrl ? { state: "loading" } : { state: "unconfigured" },
  );
  const [facility, setFacility] = useState<Facility | null>(null);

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

      const layer = new FeatureLayer({ url: layerUrl, outFields: ["*"] });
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

    void connectLayer().catch((error: unknown) => {
      if (!disposed) setConnection({ state: "error", message: errorMessage(error) });
    });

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
            {connection.state === "loading" && <p>Checking the ArcGIS layer…</p>}
            {connection.state === "connected" && (
              <>
                <h2>Layer connected</h2>
                <p>{connection.count} facilities reported by the service.</p>
                <p>Geometry: {connection.geometryType}</p>
                <p>Click a facility shape to inspect it.</p>
              </>
            )}
            {connection.state === "error" && (
              <>
                <h2>Connection needs attention</h2>
                <p role="alert">{connection.message}</p>
                <p>Check the layer URL, sharing permissions, and field names.</p>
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
