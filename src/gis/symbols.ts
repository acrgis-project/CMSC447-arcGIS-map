// This symbol keeps the BMP footprints visible over the campus basemap.
import SimpleFillSymbol from "@arcgis/core/symbols/SimpleFillSymbol.js";
import SimpleRenderer from "@arcgis/core/renderers/SimpleRenderer.js";

export function bmpRenderer(): SimpleRenderer {
  return new SimpleRenderer({
    symbol: new SimpleFillSymbol({
      color: [0, 113, 118, 0.38],
      outline: { color: [0, 76, 80], width: 1.5 },
    }),
  });
}
