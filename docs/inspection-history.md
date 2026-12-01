# Facility inspection history

I added completed inspection history under the **Inspections** tab. Select a facility, choose newest or oldest first, and open a report. Each entry shows the inspection date, inspector, and result. Reports show the saved facility information, checklist answers, general notes, question comments, and attached photos.

## How the files connect

```text
App -> AppNavigation (Map / Inspections)
  -> InspectionsPage (selected facility and page actions)
    -> InspectionHistory (date order, pages, selected report)
     -> InspectionHistoryFilters (date, result, inspector inputs and reset)
     -> inspectionHistoryApi (preview records or authenticated API requests)
     -> InspectionReport (read-only saved record)
        -> ChecklistDetails (question labels and saved answers)
        -> InspectionPhotoGallery -> photoApi (private attachments)
```

`InspectionResultBadge` displays Pass, Fail, Review required, or Not determined. The result comes from the saved report; viewing it does not create a new decision. Older records without a stored result use the existing server calculation. No checklist means no invented pass/fail.

Inspections is now its own main tab, outside the map panel. Desktop shows a filter sidebar and wider report cards. Tablets and phones stack those sections, with collapsible filters and touch-sized controls. The header stays available while the page scrolls. Choose/change a real facility on the map, then return to Inspections; preview also has its sample facility dropdown. Start inspection uses the selected real BMP and the existing confirmation form.

`view` in `App.tsx` selects the visible workspace. The map stays mounted while hidden, so returning preserves its location. History keeps its filters when switching tabs, reloads when reopened or after submission, and resets for a different selected BMP. Report dialogs and the form still own their own state.

## Variables to know

| Name | What it means |
| --- | --- |
| `facility` | Current map selection passed into the history component. |
| `bmpId` | Facility whose completed reports we are listing. |
| `sort` / `page` | Newest or oldest first; zero-based page of 25 summaries. |
| `filters` | Applied `from`, `to`, `result`, and `inspector` values. Empty strings mean no restriction. |
| `draft` | Filter inputs being edited; Apply filters sends them to the list. |
| `reportId` | Inspection UUID opened in the report dialog. Demo IDs start with `DEMO-`. |
| `record` | One complete saved inspection, including facility snapshot, inspector, checklist, notes, and result. |
| `checklist.answers` | Object keyed by question ID. A `.note` key holds that question's comment. |
| `submittedAt` | When the report was submitted. This is different from the actual inspection date. |

## API and storage

- `GET /api/inspections?bmpId=...&sort=newest&page=0` returns summaries and `hasMore`. `server/src/inspection-history.js` verifies the GIS facility, then filters submitted records by facility source, BMP ID, organization, and inspector. Date ties use submission time and ID for consistent pages.
- `GET /api/inspections/:id` loads the full saved record using the existing route.
- `GET /api/inspections/:id/photos` lists attachments. The existing photo endpoint loads each image only after **Load attached photos** is pressed.

These are read operations. There is no new table or migration for history. Full reports and photos still belong to their creator; roles come later. The existing facility status summary has its separate organization-wide behavior.

## Filters

Choose a facility on the map (or the preview facility dropdown), then open **Filter inspections**. From/To use the inspection date and include both endpoints; either date can be left empty. Choose All results, Pass, Fail, Review required, or Not determined, then press **Apply filters**. An inspector dropdown appears when multiple inspectors are available. Preview includes two fictional inspectors; live history remains creator-only, so that dropdown is hidden for now.

**Clear filters** removes date/result/inspector restrictions, restores newest-first sorting and page one, and returns to the selected map facility (or `DEMO-BMP-001` without a selection in preview). It does not reset demo records. Changing the facility clears the inspector selection but keeps the date and result filters.

The list endpoint accepts optional `from=YYYY-MM-DD`, `to=YYYY-MM-DD`, `result=pass|fail|review|pending`, and an exact inspector username in `inspector`. Filters combine and run before pagination. Date and ownership filters run in SQL; older records without stored results are checked in batches using the existing result calculation. Asking for another inspector never overrides creator ownership. Invalid dates, reversed ranges, and unsupported results are rejected.

Facility details come from the inspection's saved snapshot, so later GIS edits do not rewrite an older report. Checklist labels use the saved template version. If an older template is unavailable, we show its original answer keys and values rather than guessing the labels.

## Testing without saving

Keep `VITE_INSPECTION_PREVIEW=true` in `.env`, then run `docker compose up --build -d` from `app/`. Preview uses fictional examples from `inspectionExamples.ts`; edits live in `inspectionPreview.ts` memory and reset on refresh. The API blocks writes. The sample attachment is clearly labeled as an illustration, not a field photo.

Try `DEMO-BMP-001`: it has a failed report, a passing report, an older report without a checklist, and an unfinished example. `DEMO-BMP-002` checks facility filtering. **Demo note revisions** remains a separate prototype; persisted revisions remain future work. Inspector and administrator roles are defined in [role permissions](roles.md); full reports remain owner-only.

## Adding more code

Keep history controls in `InspectionHistory`, report display in `InspectionReport`, and requests in `inspectionHistoryApi`. Use `ChecklistDetails` for answer formatting and `InspectionPhotoGallery` for attachments. There is no need to add inspection state to `App.tsx` or the map hook.

The production build and all 14 server tests passed. API tests use temporary PostgreSQL schemas and cover facility/owner filtering, inclusive dates, combined filters, all result choices, both date orders, pagination, validation, and saved report contents. A test also checks matches beyond a batch of older unscored records. Existing photo and submission tests also run.

In Edge, I checked both date orders, switching sample facilities, report details and question comments, missing checklist/photo messages, and loading the sample attachment in the compact map layout. The existing database row count and content checksum stayed unchanged. Real saved reports still need a signed-in browser check, and physical phone/tablet testing is separate.

I also checked the filter form in Edge: a reversed date range disables Apply, a single-day range combined with Fail and the second demo inspector returns one report, selecting the other inspector shows the no-match message, and Clear filters empties the fields and restores all three reports for the default demo facility.

The independent workspace was checked on desktop and Edge's iPhone 16 (393 × 852) and iPad Mini portrait/landscape presets (768 × 1024 and 1024 × 768). The report fits the phone view, the page scrolls under the main navigation, the map returns after switching tabs, and the selected date order is preserved. These are browser viewport checks, not physical-device tests.
