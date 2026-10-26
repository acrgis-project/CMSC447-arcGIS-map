# Development notes

## Run the app

From the `app` folder, copy `.env.example` to `.env`. Add the ArcGIS feature layer URL, OAuth client ID, and a private `POSTGRES_PASSWORD`, then run `docker compose up --build`. Open <http://localhost:5173/> and sign in with an ArcGIS account that can access the stormwater service. The OAuth app registration must include `http://localhost:5173/` as a redirect URL.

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

Facility details and new inspection drafts show Location (SCRUM-110). The app uses a saved location/address field when available, or approximate latitude/longitude from the point or shape's bounding-box center. Set `VITE_ARCGIS_LOCATION_FIELD` if the field has a different name; Compose passes the same mapping to the API, which obtains the saved draft's location directly from ArcGIS. Missing or unsupported geometry shows "Not available."

Make a branch for each story, keep `.env` local, and pull the latest branch before editing. Run `npm run build` from the `app` folder before sharing a change. For layout changes, check a phone, tablet portrait, tablet landscape, and desktop. See the [beginner guide](beginner-guide.md) and [project structure](project-structure.md) for more detail.

## Inspection backend

`compose.yaml` starts `web`, `api`, and `db`. The database and API are only exposed to Docker services; Vite forwards browser `/api` requests. Keep database passwords out of `VITE_` variables and Git. The API verifies the ArcGIS user belongs to `ARCGIS_ORG_ID` (GIS @ UMBC) and only lets that user read/change their own drafts.

The `postgres_data` volume survives normal stops and rebuilds. Each PC has its own records. `docker compose down -v` removes the database volume, so do not use it to fix ordinary startup problems. Changing the password in `.env` after initial setup does not change PostgreSQL's existing password.

Run backend checks with `docker compose run --rm --no-deps api npm test` after building the latest API image. Tests create and remove a uniquely named test schema; they do not remove inspection records. Run `npm run build` for frontend checks.

For a local backup, run `docker compose exec db pg_dump -U stormwater -d stormwater -Fc -f /tmp/stormwater.dump`, then `docker compose cp db:/tmp/stormwater.dump ./stormwater.dump`. Store backups securely outside Git. This is a manual local backup, not a production backup policy.

To inspect saved records locally: `docker compose exec db psql -U stormwater -d stormwater`. The `inspections` table stores drafts and submitted inspections; migrations add checklist responses, failure flags, and submission timestamps. Initial startup creates the schema; future schema changes need explicit migrations rather than editing a table definition and assuming it updates existing tables.

## Temporary history testing

Set `VITE_INSPECTION_PREVIEW=true` in `.env` and run `docker compose up --build -d` to try the history and revision demo. The frontend uses in-memory examples and the API rejects inspection writes. Existing records remain in PostgreSQL but are not shown by the demo. Neither localStorage nor sessionStorage stores inspection changes. Refreshing clears them. Remove the setting or set it to `false` to return to saved drafts. Recreating the API as well as the frontend matters because both enforce the chosen mode.
