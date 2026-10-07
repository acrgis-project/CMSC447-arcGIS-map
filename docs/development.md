# Development notes

## Run the app

From the `app` folder, copy `.env.example` to `.env`. Set the ArcGIS feature layer URL and OAuth client ID, then run `docker compose up --build`. Open <http://localhost:5173/> and sign in with an ArcGIS account that can access the stormwater service. The OAuth credential must allow `http://localhost:5173/` as a redirect URL.

The local `.env` and the geodatabase are not committed. Do not put tokens, client secrets, or passwords in variables beginning with `VITE_`; Vite includes these variables in browser code.

## Where code belongs

| Location | Purpose |
| --- | --- |
| `src/App.tsx` | Page layout, ArcGIS sign-in, and shared UI state |
| `src/components/LayerControls.tsx` | Per-layer switches and Show all / Hide all |
| `src/components/FacilityDetails.tsx` | Details for the selected BMP |
| `src/gis/layers.ts` | Reads the published service's layer list and loads each layer |
| `src/gis/symbols.ts` | Point, line, and polygon map symbols |
| `src/gis/map.ts` | Map view and selected-feature highlight |
| `src/gis/facilities.ts` | BMP field names and detail values; story 1.4 TODO |
| `src/styles.css` | Page and control styling |

All published layers start visible. The service layer ID appears beside each name because the service contains repeated names. The BMP sublayer in the current service is ID 16. The map reads the layer list from ArcGIS, so a new published sublayer appears in the controls without another hard-coded entry.

## BMP fields and location check

The published BMP layer contains `MS4__BMP_ID` (alias “MS4 _BMP ID”) and `BMP_Name` (alias “BMP Name”). It also contains `Facility_T` and `SWM_Tracki`, which the detail panel keeps showing.

Both the BMP ID and BMP Name are populated on 112 of the 121 published facilities. The detail panel shows “Not available” when either value is missing; it does not substitute a different identifier.

On October 7, 2026, a query of the published feature layer checked two known IDs. The center of each returned polygon was within about four meters of the latitude/longitude stored on its record:

| BMP ID | BMP name | Stored latitude, longitude | Polygon center latitude, longitude |
| --- | --- | --- | --- |
| UMBC98BMP0005 | Lot 8 Peat/Sand Filter-N | 39.257, -76.7143 | 39.256997, -76.714258 |
| UMBC98BMP0006 | Lot 8 Peat/Sand Filter-S | 39.25639, -76.7146 | 39.256385, -76.714562 |

This checks the published GIS attributes against its geometry and the map display. The original local `.gdb` is on another PC, so a separate comparison with that file remains to be done there.

## Working together

Make a branch for each story, keep `.env` local, and pull the latest branch before editing. A teammate can change map symbols in `src/gis/symbols.ts` while another works on the detail panel in `src/components/FacilityDetails.tsx`. Run `npm run build` before sharing a change, and check the result in Docker.
