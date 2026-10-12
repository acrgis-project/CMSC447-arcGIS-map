// This file creates the map and handles BMP selection and highlighting.
import Basemap from "@arcgis/core/Basemap.js";
import Color from "@arcgis/core/Color.js";
import ArcGISMap from "@arcgis/core/Map.js";
import OpenStreetMapLayer from "@arcgis/core/layers/OpenStreetMapLayer.js";
import MapView from "@arcgis/core/views/MapView.js";
import HighlightOptions from "@arcgis/core/views/support/HighlightOptions.js";
import type FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import type Graphic from "@arcgis/core/Graphic.js";

// Create the basemap and view centered on the UMBC campus.
export function createMap(container: HTMLDivElement) {
  const map = new ArcGISMap({
    basemap: new Basemap({
      baseLayers: [new OpenStreetMapLayer({ opacity: 0.7 })],
    }),
  });
  const view = new MapView({
    container,
    map,
    center: [-76.7113, 39.2555],
    zoom: 16,
    popupEnabled: false,
    background: { color: [248, 250, 248] },
  });

  view.ui.move("zoom", "top-right");
  return { map, view };
}

// Find clicked BMP features, highlight them, and report them to the page.
export async function listenForBmpSelection(
  view: MapView,
  bmpLayer: FeatureLayer,
  onSelect: (graphic: Graphic | null) => void,
  onError: (error: unknown) => void,
) {
  const layerView = await view.whenLayerView(bmpLayer);
  view.highlights.push(new HighlightOptions({
    name: "selected-bmp",
    color: new Color("#fdb515"),
    haloOpacity: 1,
    fillOpacity: 0.4,
  }));

  let highlight: { remove(): void } | null = null;
  let active = true;

  // Remove the highlight and clear the details panel.
  function clear() {
    highlight?.remove();
    highlight = null;
    onSelect(null);
  }

  // Highlight one feature and send its attributes to the details panel.
  function select(graphic: Graphic) {
    highlight?.remove();
    highlight = layerView.highlight(graphic, { name: "selected-bmp" });
    onSelect(graphic);
  }

  const clickHandle = view.on("click", async (event) => {
    try {
      const hit = await view.hitTest(event, { include: bmpLayer });
      if (!active) return;
      const match = hit.results.find(
        (result) => result.type === "graphic" && result.graphic.layer === bmpLayer,
      );
      if (!match || match.type !== "graphic") {
        clear();
        return;
      }
      select(match.graphic);
    } catch (error) {
      if (active) onError(error);
    }
  });

  return {
    clear,
    select,
    remove() {
      active = false;
      clickHandle.remove();
      highlight?.remove();
    },
  };
}
