// This file loads the ArcGIS service layers and sets up the BMP layer.
import esriRequest from "@arcgis/core/request.js";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import { appearanceForLayer, type SymbolShape } from "./symbols";

// These are the fields ArcGIS returns for each layer in the service.
type ServiceLayer = { id: number; name: string };

// Extra display details used by the layer controls and renderer setup.
export type MapLayerItem = {
  id: number;
  label: string;
  layer: FeatureLayer;
  color: string;
  shape: SymbolShape;
  order: number;
};

// Load each published layer and identify which one contains the BMP records.
export async function loadMapLayers(bmpUrl: string): Promise<{
  layers: MapLayerItem[];
  bmpLayer: FeatureLayer;
}> {
  const match = bmpUrl.trim().match(/^(.*\/FeatureServer)(?:\/(\d+))?\/?$/i);
  if (!match) {
    throw new Error("The ArcGIS URL must end in /FeatureServer or /FeatureServer/<layer ID>.");
  }

  const serviceUrl = match[1];
  const configuredBmpId = match[2] ? Number(match[2]) : null;
  const response = await esriRequest(serviceUrl, {
    query: { f: "json" },
    responseType: "json",
  });
  const service = response.data as { layers?: ServiceLayer[] };
  const serviceLayers = service.layers ?? [];

  if (serviceLayers.length === 0) {
    throw new Error("The published service does not contain any feature layers.");
  }

  const bmpId = configuredBmpId
    ?? serviceLayers.find((item) => item.name.toLowerCase().includes("bmp_database"))?.id
    ?? (serviceLayers.length === 1 ? serviceLayers[0].id : null);
  if (bmpId === null || !serviceLayers.some((item) => item.id === bmpId)) {
    throw new Error("The BMP layer ID was not found in the published service.");
  }

  const layers = await Promise.all(serviceLayers.map(async (item) => {
    const layer = new FeatureLayer({
      url: `${serviceUrl}/${item.id}`,
      outFields: item.id === bmpId ? ["*"] : [],
      visible: true,
    });

    try {
      await layer.load();
    } catch {
      throw new Error(`Could not load ${item.name} (ID ${item.id}) from ArcGIS.`);
    }

    const appearance = appearanceForLayer(item.name, layer.geometryType, item.id === bmpId);
    layer.renderer = appearance.renderer;

    return {
      id: item.id,
      // Some published layers share a name, so the ID stays in the control label.
      label: `${item.name} (ID ${item.id})`,
      layer,
      color: appearance.color,
      shape: appearance.shape,
      order: appearance.order,
    };
  }));

  layers.sort((a, b) => a.order - b.order || a.id - b.id);
  return {
    layers,
    bmpLayer: layers.find((item) => item.id === bmpId)!.layer,
  };
}
