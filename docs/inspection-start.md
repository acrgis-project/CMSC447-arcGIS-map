# Inspections and drafts

**Normal mode:** Starting an inspection creates or reopens a saved PostgreSQL draft. Set `VITE_INSPECTION_PREVIEW=true` for the optional memory-only demo. In preview mode the API rejects database writes, refreshing resets demo changes, and existing records are not shown or modified.

I added real inspection drafts. Select a BMP, press **Start Inspection**, and confirm the facility. The server checks the ArcGIS account and current facility details, then creates a PostgreSQL record before opening the electronic form. If I already have a draft for that BMP, it reopens it.

The draft has its own UUID, the facility service URL and BMP ID, a GIS GlobalID when available, a snapshot of the facility fields including location, the verified inspector username/organization/name, dates, notes, and a version number. The form fills today's local date for a new draft and restores the saved date when reopening one. Facility ID, asset tag, type, and location are shown as read-only ArcGIS values. The asset tag stays empty when GIS does not provide one. We do not use the SWM number as an asset tag. Older drafts without a saved location show "Not available."

The inspector comes from the signed-in ArcGIS account and cannot be typed over. Choose one of the four CBLP verification form families if it applies to the facility. **Save draft** stores date, notes, and partial checklist answers. **Check required answers and save** checks the required header, section, and final verification responses on the server, then saves a complete checklist while keeping the record a draft. **Submit inspection** validates required answers, rejects contradictory functioning results, and atomically saves the current date, notes, checklist, failure flag, and submission time. Uploaded photo references stay linked to the submitted record. Selected photos must be uploaded or cleared first. A submitted inspection is read-only; a confirmation shows its result, record ID, submission time, and photo count. Repeating the same submission request returns the saved confirmation without creating another report. No email is sent.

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

The server accepts only the configured UMBC organization and restricts full inspection reads/edits to their creator. Facility panels can read a limited latest-submitted summary for any BMP in the organization. This is not the future administrator permissions system. Tokens are used to verify requests and are never stored in PostgreSQL or logged. Facility snapshots stay as they were when the draft started; source GIS edits are separate.

The CBLP questions are stored with a template version in PostgreSQL. The database applies additive checklist, photo-reference, failed-flag, submission-time, and submitted-result migrations on startup. Inspectors can select multiple JPEG, PNG, or WebP photos, upload them to the current draft, and preview them when the draft is reopened. Each inspection allows 20 photos of up to 10 MB each. Photo files live in the private `photo_data` Docker volume; PostgreSQL stores their inspection association, file reference, name, type, size, and upload time. Only the owning inspector can list or view them. Back up the database and photo volume together. Next: approved facility-to-form mappings, alerts, and report revisions. We still need the real asset-tag mapping and approved checklist mappings, especially for ponds and sand filters. See [checklist guide](checklist-guide.md).

The form displays a saved inspection result before submission. Maintenance, downgrade, or an absent BMP flags a failure; complete and consistent functioning answers pass; conflicting or unverifiable answers require review. Incomplete drafts remain pending unless a failure is already explicit. The failed flag is stored for follow-up and updated on checklist saves and submission. A submitted result is stored with the report so later rule changes do not silently change its displayed decision. The facility panel queries the newest submitted inspection by inspection date, then submission time; drafts never replace that status. This is a provisional application rule pending UMBC approval, and failure email is not implemented. See [checklist guide](checklist-guide.md) for the full rule.

## Checks

The frontend production build passes. Automated tests use a separate PostgreSQL schema and controlled ArcGIS responses. They cover organization/token rejection, creator ownership, concurrent duplicate starts, changed GIS details, invalid dates, notes limits, saved records, reopening drafts, and version conflicts. They do not replace testing with a real signed-in ArcGIS account.

I also tested the real browser flow with UMBC98BMP0005: confirmation created a record linked to the signed-in UMBC user, Save draft persisted notes, and reopening after an API restart restored the same record ID and notes. The local draft is clearly labeled as a development test. The tablet viewport had no horizontal overflow. Physical device testing is still separate.

The API routes are `POST /api/inspections` (create or resume), `GET /api/inspections/:id` (read my record), `PATCH /api/inspections/:id` (save a draft with the current version), `POST /api/inspections/:id/submit` (validate and submit), and `GET /api/inspections/latest?bmpId=...` (latest submitted facility summary). Every inspection request requires the existing ArcGIS bearer token. The server verifies it; sending an inspector name in the request cannot change ownership.

API references: [ArcGIS User Self](https://developers.arcgis.com/rest/users-groups-and-items/self/) verifies the account; [Express error handling](https://expressjs.com/en/guide/error-handling/) covers asynchronous request failures.

## Inspection history and preview

The **Inspections** tab now lists completed reports for the selected facility, with newest/oldest date sorting and pages of 25. Opening one shows its saved checklist, general notes, question comments, result, facility snapshot, and private attachments. Full saved reports remain creator-only; roles come later. See [inspection history](inspection-history.md) for the file flow, variables, endpoints, and test examples.

With `VITE_INSPECTION_PREVIEW=true`, the same UI reads fictional memory-only records. **In progress** and **Demo note revisions** keep the earlier prototype available. These note revisions are not persisted report revisions. Refresh or Reset demo examples restores the fixtures; the API write guard blocks database writes.
