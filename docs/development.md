# Development notes

## Run the app

From the `app` folder, copy `.env.example` to `.env`. Set the ArcGIS feature layer URL and OAuth client ID, then run `docker compose up --build`. Open <http://localhost:5173/> and sign in with an ArcGIS account that can access the stormwater service. The OAuth credential must allow `http://localhost:5173/` as a redirect URL.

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


## Working together

Make a branch for each story, keep `.env` local, and pull the latest branch before editing. A teammate can change map symbols in `src/gis/symbols.ts` while another works on the detail panel in `src/components/FacilityDetails.tsx`. Run `npm run build` before sharing a change, and check the result in Docker.
