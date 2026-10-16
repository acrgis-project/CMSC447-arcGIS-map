# Inspection drafts

**Current testing mode:** `VITE_INSPECTION_PREVIEW=true`. Inspection actions use browser memory, and the API rejects database writes. Refreshing resets the examples and any changes. Existing database records are not loaded into the preview or modified. The saved-draft behavior below applies only when preview mode is explicitly disabled.

I added real inspection drafts. Select a BMP, press **Start Inspection**, and confirm the facility. The server checks the ArcGIS account and current facility details, then creates a PostgreSQL record before opening the electronic form. If I already have a draft for that BMP, it reopens it.

The draft has its own UUID, the facility service URL and BMP ID, a GIS GlobalID when available, a snapshot of the facility fields, the verified inspector username/organization/name, dates, notes, and a version number. The asset tag stays empty when GIS does not provide one. We do not use the SWM number as an asset tag.

The inspector comes from the signed-in ArcGIS account and cannot be typed over. **Save draft** saves the date and notes. The last-saved time changes only after the server succeeds. Closing with unsaved edits warns first. Reopen through the same facility and account to continue. A draft is not a submitted inspection or a completed checklist.

## Where to add code

- `InspectionForm.tsx`: inputs, confirmation, loading, errors, and save behavior.
- `FacilityConfirmation.tsx`: the facility identity shown before and during entry.
- `inspectionApi.ts`: frontend requests and the `Inspection` TypeScript type.
- `server/src/arcgis.js`: account verification and authoritative facility lookup.
- `server/src/inspections.js`: authenticated create/read/update routes and SQL.
- `server/src/schema.sql`: inspection table and duplicate-draft constraint.

`inspection` is the last saved record. `inspectionDate` and `notes` are the current inputs. `isDirty` compares them with the saved values. `busy` disables controls during a request. `version` stops a second browser tab from silently overwriting newer edits. `App.tsx` still only chooses which facility opens the form; the map hook does not manage inspection inputs.

## Local setup and limits

Run `docker compose up --build -d` from `app/`. Set a private `POSTGRES_PASSWORD` in `.env` first; this PC is configured. Docker starts the web app, API, and PostgreSQL. Each teammate's Docker database is separate. Git shares schema/code, not inspection records. A shared deployment will be needed for shared records.

Records survive container restarts in the `postgres_data` volume. Do not use `docker compose down -v` unless you intend to erase the local database. The API and database have no host ports; the browser reaches the API through Vite at `/api`. Production hosting still needs HTTPS, a production reverse proxy, backups, and deployment configuration.

The server accepts only the configured UMBC organization and restricts draft reads/edits to their creator. This is not the future administrator permissions system. Tokens are used to verify requests and are never stored in PostgreSQL or logged. Facility snapshots stay as they were when the draft started; source GIS edits are separate.

Next: approved CBLP questions and checklist versions, validation for completed forms, final submission, photos, history, and report revisions. We still need the real asset-tag mapping and approved checklist mappings, especially for ponds and sand filters. See [checklist guide](checklist-guide.md).

## Checks

The frontend production build passes. Automated tests use a separate PostgreSQL schema and controlled ArcGIS responses. They cover organization/token rejection, creator ownership, concurrent duplicate starts, changed GIS details, invalid dates, notes limits, saved records, reopening drafts, and version conflicts. They do not replace testing with a real signed-in ArcGIS account.

I also tested the real browser flow with UMBC98BMP0005: confirmation created a record linked to the signed-in UMBC user, Save draft persisted notes, and reopening after an API restart restored the same record ID and notes. The local draft is clearly labeled as a development test. The tablet viewport had no horizontal overflow. Physical device testing is still separate.

The API routes are `POST /api/inspections` (create or resume), `GET /api/inspections/:id` (read my record), and `PATCH /api/inspections/:id` (save date/notes with the current version). Every inspection request requires the existing ArcGIS bearer token. The server verifies it; sending an inspector name in the request cannot change ownership.

API references: [ArcGIS User Self](https://developers.arcgis.com/rest/users-groups-and-items/self/) verifies the account; [Express error handling](https://expressjs.com/en/guide/error-handling/) covers asynchronous request failures.

## History preview

I added an **Inspections** tab beside Facility and Account. **In progress** shows unfinished inspections and revisions. **History** shows completed examples and their previous versions. A new visit is a new inspection; a revision corrects an existing report. Starting a revision leaves completed versions intact, and completing it requires a reason.

The fictional `DEMO-` records let us try the UI without creating real reports. The inspector is also explicitly a demo identity. Keep demo changes stores only in this tab's memory. Complete demo moves an example into History; it does not submit an inspection. Reset demo examples or refresh to start over. Selecting Only [BMP ID] filters the list to the current map facility.

`InspectionHistory.tsx` owns the list filters, open entry, and editor inputs. `inspectionPreview.ts` holds temporary records and their version snapshots. `inspection-history.css` styles the cards and timeline. `inspectionApi.ts` sends start/save actions to that memory store while preview is enabled. The Express write guard also blocks POST/PATCH/DELETE in case an older tab still tries to save.

Preview is the default for this branch. Keep `VITE_INSPECTION_PREVIEW=true` while testing. Changing it to `false` and recreating the web/API containers deliberately restores real draft storage and hides the demo history tab. The prototype is not a finished backend history/revision feature; permissions, persisted version history, and completed-checklist rules still need implementation.

Preview checks passed: the production build, temporary draft/revision updates, preserving previous versions, reset, and the API write guard. I also completed a demo revision in the browser and checked the phone drawer. A database row count and content checksum matched before and after testing; existing records were unchanged.
