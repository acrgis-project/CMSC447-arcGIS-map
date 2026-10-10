# Development notes

## Run the app

From the `app` folder, copy `.env.example` to `.env`. Add the ArcGIS feature layer URL and OAuth client ID, then run `docker compose up --build`. Open <http://localhost:5173/> and sign in with an ArcGIS account that can access the stormwater service. The OAuth app registration must include `http://localhost:5173/` as a redirect URL.

ArcGIS checks the complete redirect address. `http://127.0.0.1:5173/` and `http://localhost:5173/` count as different URLs. The app redirects the local `127.0.0.1` address to `localhost` before starting sign-in. If the app uses a different host or port, add that exact address to the ArcGIS app registration.

## Where code belongs

| Location | Purpose |
| --- | --- |
| `src/App.tsx` | Page layout and props passed to components |
| `src/components/AppHeader.tsx` | UMBC logo and app title |
| `src/components/MapCanvas.tsx` | Element where ArcGIS draws the map |
| `src/components/MapPanel.tsx` | Compact facility panel and Facility/Account views |
| `src/components/FacilitySearch.tsx` | Search text, submit action, and results list |
| `src/components/SearchResults.tsx` | Search matches and result selection |
| `src/components/FacilityTypeFilter.tsx` | Filter facilities by type |
| `src/components/FacilityDetails.tsx` | Details for the selected BMP |
| `src/components/ConnectionPanel.tsx` | ArcGIS sign-in and connection status |
| `src/hooks/useStormwaterMap.ts` | Shared map state, search, filtering, selection, and sign-in |
| `src/gis/layers.ts` | Loads the published BMP facility layer |
| `src/gis/facilities.ts` | ArcGIS BMP fields and detail values |
| `src/gis/search.ts` | Reads BMP ID/asset tag matches and selected geometry |
| `src/gis/map.ts` | Map view and selected-facility highlight |
| `src/gis/mapLayout.ts` | Map space around floating controls and the details panel |
| `src/gis/symbols.ts` | BMP map symbol |
| `src/styles/` | Desktop layout, search, panels, and responsive map styles |
| `public/branding/` | UMBC logo and source note |

Only the BMP facility layer is shown. The current service's BMP sublayer is ID 16. The type filter reads its values from the `Facility_T` field.

Search matches part of a BMP ID or asset tag without case sensitivity. Selecting a match highlights it, zooms the map, and updates the facility details. The asset tag field name still needs confirmation; set `VITE_ARCGIS_ASSET_TAG_FIELD` in `.env` when it is known.

Make a branch for each story, keep `.env` local, and pull the latest branch before editing. Run `npm run build` from the `app` folder before sharing a change. For layout changes, check a phone, tablet portrait, tablet landscape, and desktop. See the [beginner guide](beginner-guide.md) and [project structure](project-structure.md) for more detail.
