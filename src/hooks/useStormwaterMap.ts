// This hook keeps the ArcGIS map and the React panels in sync.
import { useEffect, useRef, useState } from "react";
import identityManager from "@arcgis/core/identity/IdentityManager.js";
import OAuthInfo from "@arcgis/core/identity/OAuthInfo.js";
import type FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import type MapView from "@arcgis/core/views/MapView.js";
import {
  facilityFromGraphic,
  getFacilityFields,
  getFacilityTypes,
  showFacilityType,
  type Facility,
  type FacilityFields,
} from "../gis/facilities";
import { loadBmpLayer } from "../gis/layers";
import { createMap, listenForBmpSelection } from "../gis/map";
import { observeMapLayout } from "../gis/mapLayout";
import { getSearchGraphic, searchBmpFacilities, type FacilitySearchResult } from "../gis/search";

const layerUrl = import.meta.env.VITE_ARCGIS_LAYER_URL?.trim();
const clientId = import.meta.env.VITE_ARCGIS_CLIENT_ID?.trim();
const portalSharingUrl = "https://www.arcgis.com/sharing";

// Register our app before asking ArcGIS for a credential.
if (clientId) {
  identityManager.registerOAuthInfos([
    new OAuthInfo({ appId: clientId, portalUrl: "https://www.arcgis.com", popup: false }),
  ]);
}

// The connection panel shows one of these states at a time.
export type MapConnection =
  | { state: "unconfigured" }
  | { state: "auth-unconfigured" }
  | { state: "signed-out" }
  | { state: "loading" }
  | { state: "connected"; count: number }
  | { state: "error"; message: string };

function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = error.message;
    if (typeof message === "string" && message) {
      if (message.includes("You do not have access to this resource")) {
        return "ArcGIS sign-in worked, but this account cannot access the stormwater service.";
      }
      // ArcGIS request errors can include signed URLs. Keep those out of the page.
      if (/https?:\/\/|token[=:]/i.test(message)) return 'ArcGIS could not load the facility data. Please try again.';
      return message;
    }
  }
  return "The ArcGIS request failed.";
}

export function useStormwaterMap() {
  // Refs hold ArcGIS objects; state holds values that need to appear on the page.
  const mapNode = useRef<HTMLDivElement>(null);
  const controlsNode = useRef<HTMLDivElement>(null);
  const panelNode = useRef<HTMLElement>(null);
  const mapView = useRef<MapView | null>(null);
  const bmpLayer = useRef<FeatureLayer | null>(null);
  const facilityFields = useRef<FacilityFields | null>(null);
  const typeField = useRef<string | null>(null);
  const selection = useRef<Awaited<ReturnType<typeof listenForBmpSelection>> | null>(null);
  const searchRequestId = useRef(0);
  const [facility, setFacility] = useState<Facility | null>(null);
  const [facilityTypes, setFacilityTypes] = useState<string[]>([]);
  const [selectedType, setSelectedType] = useState("");
  const [typeFilterError, setTypeFilterError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<FacilitySearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [assetTagAvailable, setAssetTagAvailable] = useState(false);
  const [connection, setConnection] = useState<MapConnection>(
    !layerUrl
      ? { state: "unconfigured" }
      : clientId
        ? { state: "loading" }
        : { state: "auth-unconfigured" },
  );

  async function signIn() {
    setConnection({ state: "loading" });
    try {
      await identityManager.getCredential(portalSharingUrl);
      window.location.reload();
    } catch (error) {
      setConnection({ state: "error", message: errorMessage(error) });
    }
  }

  function signOut() {
    identityManager.destroyCredentials();
    window.location.reload();
  }

  // Return to all BMP facilities after exploring the map.
  async function showCampus() {
    const view = mapView.current;
    const extent = bmpLayer.current?.fullExtent;
    if (!view) return;
    try {
      await view.goTo(extent ? extent.clone().expand(1.15) : { center: [-76.7113, 39.2555], zoom: 16 });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setConnection({ state: "error", message: errorMessage(error) });
    }
  }

  function filterByType(type: string) {
    if (!bmpLayer.current || !typeField.current) return;
    if (type && !facilityTypes.includes(type)) return;
    showFacilityType(bmpLayer.current, typeField.current, type);
    selection.current?.clear();
    clearSearch();
    setSelectedType(type);
  }

  function refreshFacility(updated: Facility) {
    bmpLayer.current?.refresh();
    clearSearch();
    setFacility(current => current?.bmpId === updated.bmpId ? updated : current);
  }

  // Editing the search or changing the filter makes old matches out of date.
  function clearSearch() {
    searchRequestId.current += 1;
    setSearchResults([]);
    setHasSearched(false);
    setSearchError(null);
    setSearching(false);
  }

  // The search panel passes its text here; GIS queries stay outside the component.
  async function searchFacilities(text: string) {
    const layer = bmpLayer.current;
    const fields = facilityFields.current;
    if (!layer || !fields) return;
    clearSearch();
    const requestId = searchRequestId.current;
    if (!text.trim()) return;

    setSearching(true);
    try {
      const results = await searchBmpFacilities(layer, fields, text);
      if (requestId === searchRequestId.current) {
        setSearchResults(results);
        setHasSearched(true);
      }
    } catch (error) {
      if (requestId === searchRequestId.current) setSearchError(errorMessage(error));
    } finally {
      if (requestId === searchRequestId.current) setSearching(false);
    }
  }

  // A result has an ArcGIS object ID. Use it to get the shape, select it, and zoom.
  async function selectSearchResult(result: FacilitySearchResult) {
    const layer = bmpLayer.current;
    const view = mapView.current;
    if (!layer || !view || !selection.current) return;
    const requestId = searchRequestId.current;
    setSearchError(null);
    try {
      const graphic = await getSearchGraphic(layer, result.objectId);
      // Ignore a result if the user changed the search or type while it loaded.
      if (requestId !== searchRequestId.current) return;
      if (!graphic?.geometry) {
        setSearchError("This facility could not be found on the map.");
        return;
      }
      selection.current?.select(graphic);
      await view.goTo({ target: graphic.geometry, zoom: 18 });
    } catch (error) {
      if (requestId !== searchRequestId.current) return;
      if (error instanceof Error && error.name === "AbortError") return;
      setSearchError(errorMessage(error));
    }
  }

  // Connect once when MapCanvas gives us its HTML element.
  useEffect(() => {
    if (!mapNode.current) return;

    let disposed = false;
    let stopSelection: Awaited<ReturnType<typeof listenForBmpSelection>> | null = null;
    const { map, view } = createMap(mapNode.current);
    mapView.current = view;
    const stopLayout = controlsNode.current && panelNode.current
      ? observeMapLayout(view, controlsNode.current, panelNode.current)
      : () => {};

    async function initialize() {
      if (!layerUrl || !clientId) return;

      try {
        await identityManager.checkSignInStatus(portalSharingUrl);
      } catch {
        if (!disposed) setConnection({ state: "signed-out" });
        return;
      }
      if (disposed) return;

      try {
        const layer = await loadBmpLayer(layerUrl);
        if (disposed) return;

        map.add(layer);
        bmpLayer.current = layer;

        const fields = getFacilityFields(layer);
        facilityFields.current = fields;
        setAssetTagAvailable(Boolean(fields.assetTag));
        typeField.current = fields.type;
        const count = await layer.queryFeatureCount();
        await view.when();
        if (layer.fullExtent) {
          await view.goTo(layer.fullExtent.clone().expand(1.15));
        }
        if (disposed) return;

        stopSelection = await listenForBmpSelection(
          view,
          layer,
          (graphic) => setFacility(graphic ? facilityFromGraphic(graphic, fields) : null),
          (error) => setConnection({ state: "error", message: errorMessage(error) }),
        );
        if (disposed) {
          stopSelection.remove();
          return;
        }
        selection.current = stopSelection;
        setConnection({ state: "connected", count });

        if (fields.type) {
          try {
            const types = await getFacilityTypes(layer, fields.type);
            if (!disposed) {
              setFacilityTypes(types);
              if (types.length === 0) setTypeFilterError("No facility types were found in ArcGIS.");
            }
          } catch {
            if (!disposed) setTypeFilterError("Could not load facility types from ArcGIS.");
          }
        } else {
          setTypeFilterError("The facility type field was not found in ArcGIS.");
        }
      } catch (error) {
        if (!disposed) setConnection({ state: "error", message: errorMessage(error) });
      }
    }

    void initialize();
    return () => {
      disposed = true;
      searchRequestId.current += 1;
      stopSelection?.remove();
      stopLayout();
      selection.current = null;
      bmpLayer.current = null;
      facilityFields.current = null;
      typeField.current = null;
      mapView.current = null;
      view.destroy();
    };
  }, []);

  return {
    mapNode,
    controlsNode,
    panelNode,
    facility,
    facilityTypes,
    selectedType,
    typeFilterError,
    searchResults,
    searching,
    hasSearched,
    searchError,
    assetTagAvailable,
    connection,
    signIn,
    signOut,
    filterByType,
    refreshFacility,
    clearSearch,
    showCampus,
    searchFacilities,
    selectSearchResult,
  };
}
