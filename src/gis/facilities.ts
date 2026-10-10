// This file reads BMP fields from ArcGIS for the facility details panel.
import type FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import type Graphic from "@arcgis/core/Graphic.js";

// The small set of BMP values shown in the facility panel.
export type Facility = {
  bmpId: string;
  bmpName: string;
  type: string;
  trackingNumber: string;
};

// Actual field names found in the ArcGIS layer.
export type FacilityFields = {
  bmpId: string;
  bmpName: string;
  assetTag: string | null;
  type: string | null;
  trackingNumber: string | null;
};

// Ignore spaces and punctuation when comparing field names and aliases.
function normalized(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Find a field by its stored name or the label shown in ArcGIS.
function findField(layer: FeatureLayer, names: string[]): string | null {
  for (const name of names) {
    const wanted = normalized(name);
    const field = layer.fields.find((item) =>
      normalized(item.name) === wanted || normalized(item.alias || "") === wanted
    );
    if (field) return field.name;
  }
  return null;
}

// Resolve the fields the app needs from this service's schema.
export function getFacilityFields(layer: FeatureLayer): FacilityFields {
  const bmpId = findField(layer, [
    import.meta.env.VITE_ARCGIS_ID_FIELD || "MS4__BMP_ID",
    "MS4 BMP ID",
  ]);
  const bmpName = findField(layer, [
    import.meta.env.VITE_ARCGIS_NAME_FIELD || "BMP_Name",
    "BMP Name",
  ]);

  if (!bmpId || !bmpName) {
    throw new Error("The BMP ID or BMP Name field was not found in the published layer.");
  }

  return {
    bmpId,
    bmpName,
    assetTag: findField(layer, [
      import.meta.env.VITE_ARCGIS_ASSET_TAG_FIELD || "Asset_Tag",
      "Asset Tag",
      "AssetTag",
    ]),
    type: findField(layer, [import.meta.env.VITE_ARCGIS_TYPE_FIELD || "Facility_T"]),
    trackingNumber: findField(layer, [
      import.meta.env.VITE_ARCGIS_TRACKING_FIELD || "SWM_Tracki",
    ]),
  };
}

// Show a clear fallback when a GIS attribute is empty.
function displayValue(value: unknown): string {
  return value === null || value === undefined || value === ""
    ? "Not available"
    : String(value);
}

// Convert a clicked ArcGIS feature into the values used by React.
export function facilityFromGraphic(graphic: Graphic, fields: FacilityFields): Facility {
  const attributes = graphic.attributes;
  return {
    bmpId: displayValue(attributes[fields.bmpId]),
    bmpName: displayValue(attributes[fields.bmpName]),
    type: fields.type ? displayValue(attributes[fields.type]) : "Not available",
    trackingNumber: fields.trackingNumber
      ? displayValue(attributes[fields.trackingNumber])
      : "Not available",
  };
}

// Read the type choices from the published layer so the filter stays current.
export async function getFacilityTypes(layer: FeatureLayer, typeField: string): Promise<string[]> {
  const ids = await layer.queryObjectIds();
  const types = new Set<string>();

  // Read only the type field, in small groups so no facilities are missed.
  for (let start = 0; start < ids.length; start += 100) {
    const query = layer.createQuery();
    query.objectIds = ids.slice(start, start + 100);
    query.outFields = [typeField];
    query.returnGeometry = false;

    const result = await layer.queryFeatures(query);
    for (const graphic of result.features) {
      const value = graphic.attributes[typeField];
      if (value !== null && value !== undefined && String(value).trim()) {
        types.add(String(value));
      }
    }
  }

  return [...types].sort((a, b) => a.localeCompare(b));
}

// ArcGIS refreshes the map when its definition expression changes.
export function showFacilityType(layer: FeatureLayer, typeField: string, type: string): void {
  layer.definitionExpression = type
    ? `${typeField} = '${type.replace(/'/g, "''")}'`
    : null;
}
