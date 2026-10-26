// Read the selected facility's details from ArcGIS.
import type FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import type Graphic from "@arcgis/core/Graphic.js";
import type Point from "@arcgis/core/geometry/Point.js";

// Values displayed in the facility panel.
export type Facility = {
  bmpId: string;
  bmpName: string;
  assetTag: string | null;
  type: string;
  trackingNumber: string;
  location: string;
  status: string;
};

// Actual field names found in the published layer.
export type FacilityFields = {
  bmpId: string;
  bmpName: string;
  assetTag: string | null;
  type: string | null;
  trackingNumber: string | null;
  location: string | null;
};

// Ignore spaces and punctuation when comparing names.
function normalized(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Check both the stored field name and its ArcGIS label.
function findField(layer: FeatureLayer, names: string[]): string | null {
  for (const name of names) {
    const wanted = normalized(name);

    const field = layer.fields.find(
      (item) =>
        normalized(item.name) === wanted ||
        normalized(item.alias || "") === wanted,
    );

    if (field) return field.name;
  }

  return null;
}

// Match the fields we need to the published layer.
export function getFacilityFields(layer: FeatureLayer): FacilityFields {
  const bmpId = findField(layer, [
    import.meta.env.VITE_ARCGIS_ID_FIELD || "MS4__BMP_ID",
    "MS4 BMP ID",
  ]);

  const bmpName = findField(layer, [
    import.meta.env.VITE_ARCGIS_NAME_FIELD || "BMP_Name",
    "BMP Name",
  ]);

  const status = "Waiting"; //TODO Once implementation of statuses is complete, delete this.
  //This is a placeholder to set the status of every facility to a debug value (for testing the display)
  //Replace this with functionality that checks the most recent report from this facility, and decide based off of that what status to use.
  //Current status states are "Passed", "Waiting", and "Failed"

  if (!bmpId || !bmpName) {
    throw new Error(
      "The BMP ID or BMP Name field was not found in the published layer.",
    );
  }

  return {
    bmpId,
    bmpName,
    assetTag: findField(layer, [
      import.meta.env.VITE_ARCGIS_ASSET_TAG_FIELD || "Asset_Tag",
      "Asset Tag",
      "AssetTag",
    ]),
    type: findField(layer, [
      import.meta.env.VITE_ARCGIS_TYPE_FIELD || "Facility_T",
    ]),
    trackingNumber: findField(layer, [
      import.meta.env.VITE_ARCGIS_TRACKING_FIELD || "SWM_Tracki",
    ]),
    location: findField(layer, [
      import.meta.env.VITE_ARCGIS_LOCATION_FIELD || "Location",
      "Facility Location",
      "Site Address",
      "Address",
      "Longitude, Latitude",
      "Latitude, Longitude",
    ]),
    status,
  };
}

// Keep missing values readable in the panel.
function displayValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "Not available";
  }

  const text = String(value).trim();
  return text || "Not available";
}

function getFacilityLocation(
  graphic: Graphic,
  locationField: string | null,
): string {
  // Use the saved location when one is available.
  if (locationField) {
    const value = graphic.attributes[locationField];

    if (value !== null && value !== undefined) {
      const location = String(value).trim();
      if (location) return location;
    }
  }

  // Otherwise, try getting coordinates from the map feature.
  const geometry = graphic.geometry;
  if (!geometry) return "Not available";

  // A shape uses its bounding box center as an approximate location.
  const point =
    geometry.type === "point"
      ? (geometry as Point)
      : geometry.extent?.center;

  if (!point) return "Not available";

  const spatialReference = point.spatialReference;

  // Don't treat projected map units as latitude and longitude.
  if (!spatialReference.isWebMercator && spatialReference.wkid !== 4326) {
    return "Not available";
  }

  const latitude = point.latitude;
  const longitude = point.longitude;

  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return "Not available";
  }

  return `Approx. ${latitude.toFixed(5)}, ${longitude.toFixed(5)} (lat, lon)`;
}

// Map clicks and search selections both use this to fill the panel.
export function facilityFromGraphic(
  graphic: Graphic,
  fields: FacilityFields,
): Facility {
  const attributes = graphic.attributes;
  const assetTag = fields.assetTag ? attributes[fields.assetTag] : null;
  return {
    bmpId: displayValue(attributes[fields.bmpId]),
    bmpName: displayValue(attributes[fields.bmpName]),
    assetTag: assetTag == null ? null : String(assetTag).trim() || null,
    type: fields.type ? displayValue(attributes[fields.type]) : "Not available",
    trackingNumber: fields.trackingNumber
      ? displayValue(attributes[fields.trackingNumber])
      : "Not available",
    location: getFacilityLocation(graphic, fields.location),
    status: fields.status,
  };
}

// A missing-value label is fine for display, but cannot identify an inspection.
export function hasFacilityId(facility: Facility): boolean {
  return Boolean(facility.bmpId.trim()) && facility.bmpId !== "Not available";
}

// Read the type choices from the published layer so the filter stays current.
export async function getFacilityTypes(layer: FeatureLayer, typeField: string): Promise<string[]> {
  const ids = await layer.queryObjectIds();
  const types = new Set<string>();

  // Query in small groups so no facilities are missed.
  for (let start = 0; start < ids.length; start += 100) {
    const query = layer.createQuery();
    query.objectIds = ids.slice(start, start + 100);
    query.outFields = [typeField];
    query.returnGeometry = false;

    const result = await layer.queryFeatures(query);

    for (const graphic of result.features) {
      const value = graphic.attributes[typeField];

      if (
        value !== null &&
        value !== undefined &&
        String(value).trim()
      ) {
        types.add(String(value));
      }
    }
  }

  return [...types].sort((a, b) => a.localeCompare(b));
}

// Update which facility types are visible on the map.
export function showFacilityType(
  layer: FeatureLayer,
  typeField: string,
  type: string,
): void {
  layer.definitionExpression = type
    ? `${typeField} = '${type.replace(/'/g, "''")}'`
    : null;
}
