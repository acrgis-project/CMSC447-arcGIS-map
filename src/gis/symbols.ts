// This file sets the map symbol for each layer based on its type.
import SimpleFillSymbol from "@arcgis/core/symbols/SimpleFillSymbol.js";
import SimpleLineSymbol from "@arcgis/core/symbols/SimpleLineSymbol.js";
import SimpleMarkerSymbol from "@arcgis/core/symbols/SimpleMarkerSymbol.js";
import SimpleRenderer from "@arcgis/core/renderers/SimpleRenderer.js";
import type FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";

// The shape name is also used to draw the small legend swatch.
export type SymbolShape = "point" | "line" | "area";

// Keep the renderer and legend color together for each layer.
export type LayerAppearance = {
  color: string;
  shape: SymbolShape;
  order: number;
  renderer: SimpleRenderer;
};

// Pick a symbol from the layer name and geometry type.
export function appearanceForLayer(
  name: string,
  geometryType: FeatureLayer["geometryType"],
  isBmp: boolean,
): LayerAppearance {
  const lowerName = name.toLowerCase();

  // Make BMPs stand out because they are the main facilities being reviewed.
  if (isBmp) {
    return {
      color: "#007f70",
      shape: "area",
      order: 3,
      renderer: new SimpleRenderer({
        symbol: new SimpleFillSymbol({
          color: [0, 127, 112, 0.38],
          outline: { color: [0, 84, 75], width: 1.5 },
        }),
      }),
    };
  }

  // Use different point and line symbols for the drainage network.
  if (lowerName.includes("outfall")) {
    return {
      color: "#1768ad",
      shape: "point",
      order: 6,
      renderer: new SimpleRenderer({
        symbol: new SimpleMarkerSymbol({
          style: "diamond",
          color: [23, 104, 173],
          outline: { color: [255, 255, 255], width: 1 },
          size: 7,
        }),
      }),
    };
  }

  if (lowerName.includes("junction")) {
    return {
      color: "#d66a27",
      shape: "point",
      order: 5,
      renderer: new SimpleRenderer({
        symbol: new SimpleMarkerSymbol({
          style: "circle",
          color: [214, 106, 39],
          outline: { color: [255, 255, 255], width: 0.5 },
          size: 5,
        }),
      }),
    };
  }

  if (lowerName.includes("pipe")) {
    return {
      color: "#4c64a8",
      shape: "line",
      order: 4,
      renderer: new SimpleRenderer({
        symbol: new SimpleLineSymbol({
          color: [76, 100, 168],
          width: 2.5,
        }),
      }),
    };
  }

  // Keep broad area layers light so the BMP shapes remain easy to see.
  const color = lowerName.includes("landcover")
    ? "#7d9b85"
    : lowerName.includes("drainage")
      ? "#69a3c4"
      : "#b08b46";
  const rgba = lowerName.includes("landcover")
    ? [125, 155, 133] as const
    : lowerName.includes("drainage")
      ? [105, 163, 196] as const
      : [176, 139, 70] as const;

  if (geometryType === "polygon") {
    return {
      color,
      shape: "area",
      order: lowerName.includes("landcover") ? 0 : lowerName.includes("drainage") ? 2 : 1,
      renderer: new SimpleRenderer({
        symbol: new SimpleFillSymbol({
          color: [...rgba, 0.08],
          outline: { color: [...rgba, 0.65], width: 0.8 },
        }),
      }),
    };
  }

  if (geometryType === "polyline") {
    return {
      color,
      shape: "line",
      order: 4,
      renderer: new SimpleRenderer({
        symbol: new SimpleLineSymbol({ color: [...rgba], width: 1.8 }),
      }),
    };
  }

  return {
    color,
    shape: "point",
    order: 5,
    renderer: new SimpleRenderer({
      symbol: new SimpleMarkerSymbol({
        style: "circle",
        color: [...rgba],
        outline: { color: [255, 255, 255], width: 1 },
        size: 8,
      }),
    }),
  };
}
