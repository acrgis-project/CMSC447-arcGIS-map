// This file loads only the published BMP facility layer.
import esriRequest from "@arcgis/core/request.js";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import { bmpRenderer } from "./symbols";

type ServiceLayer = { id: number; name: string };

// ArcGIS hosts the editable facility table. Resolve its item from the configured service.
export async function facilityDataUrl(signal: AbortSignal): Promise<string> {
  const service = import.meta.env.VITE_ARCGIS_LAYER_URL?.trim().replace(/(\/FeatureServer)(?:\/\d+)?\/?$/i, '$1');
  if (!service) throw new Error('The BMP service is missing.');
  const { data } = await esriRequest(service, { query: { f: 'json' }, responseType: 'json', signal });
  if (typeof data.serviceItemId !== 'string' || !/^[a-f0-9]{32}$/i.test(data.serviceItemId)) {
    throw new Error('The service has no ArcGIS Online item.');
  }
  return `https://www.arcgis.com/home/item.html?id=${data.serviceItemId}#data`;
}

export async function loadBmpLayer(bmpUrl: string): Promise<FeatureLayer> {
  const match = bmpUrl.trim().match(/^(.*\/FeatureServer)(?:\/(\d+))?\/?$/i);
  if (!match) {
    throw new Error("The ArcGIS URL must end in /FeatureServer or /FeatureServer/<layer ID>.");
  }

  const serviceUrl = match[1];
  let bmpId = match[2] ? Number(match[2]) : null;

  // If .env has the service URL, find the BMP sublayer in its list.
  if (bmpId === null) {
    const response = await esriRequest(serviceUrl, {
      query: { f: "json" },
      responseType: "json",
    });
    const layers = (response.data as { layers?: ServiceLayer[] }).layers ?? [];
    bmpId = layers.find((item) => item.name.toLowerCase().includes("bmp_database"))?.id
      ?? (layers.length === 1 ? layers[0].id : null);
    if (bmpId === null) {
      throw new Error("The BMP layer was not found in the published service.");
    }
  }

  const layer = new FeatureLayer({
    url: `${serviceUrl}/${bmpId}`,
    outFields: ["*"],
    visible: true,
  });

  try {
    await layer.load();
  } catch {
    throw new Error(`Could not load the BMP layer (ID ${bmpId}) from ArcGIS.`);
  }

  layer.renderer = bmpRenderer();
  return layer;
}
