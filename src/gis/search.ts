// These queries read BMP matches and the feature picked from the results.
import type Graphic from "@arcgis/core/Graphic.js";
import type FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import type { FacilityFields } from "./facilities";

export type FacilitySearchResult = {
  objectId: number;
  bmpId: string;
  bmpName: string;
  assetTag: string | null;
};

export async function searchBmpFacilities(
  layer: FeatureLayer,
  fields: FacilityFields,
  text: string,
): Promise<FacilitySearchResult[]> {
  const term = text.trim().toLocaleLowerCase();
  if (!term) return [];

  // The layer's current type filter limits these IDs to visible BMPs.
  const ids = await layer.queryObjectIds();
  const matches: FacilitySearchResult[] = [];
  const outFields = [layer.objectIdField, fields.bmpId, fields.bmpName];
  if (fields.assetTag) outFields.push(fields.assetTag);

  // ArcGIS returns each group with its actual field values; compare IDs and tags here.
  for (let start = 0; start < ids.length; start += 100) {
    const query = layer.createQuery();
    query.objectIds = ids.slice(start, start + 100);
    query.outFields = outFields;
    query.returnGeometry = false;

    const { features } = await layer.queryFeatures(query);
    for (const feature of features) {
      const attributes = feature.attributes;
      const bmpId = String(attributes[fields.bmpId] ?? "");
      const assetTag = fields.assetTag ? String(attributes[fields.assetTag] ?? "") : "";
      if (!bmpId.toLocaleLowerCase().includes(term) && !assetTag.toLocaleLowerCase().includes(term)) {
        continue;
      }

      const objectId = Number(attributes[layer.objectIdField]);
      if (!Number.isFinite(objectId)) continue;
      matches.push({
        objectId,
        bmpId,
        bmpName: String(attributes[fields.bmpName] ?? ""),
        assetTag: assetTag || null,
      });
    }
  }

  return matches.sort((a, b) => a.bmpId.localeCompare(b.bmpId));
}

// Fetch geometry only after a result is chosen so the map can zoom to it.
export async function getSearchGraphic(layer: FeatureLayer, objectId: number): Promise<Graphic | null> {
  const query = layer.createQuery();
  query.objectIds = [objectId];
  query.outFields = ["*"];
  query.returnGeometry = true;
  const { features } = await layer.queryFeatures(query);
  return features[0] ?? null;
}
