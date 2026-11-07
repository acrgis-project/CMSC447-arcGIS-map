# Where things go

Saved inspection drafts and submissions use PostgreSQL. The optional inspection history demo is memory-only; it does not load or change database records, and refreshing clears demo changes.

Components draw the page, the map hook connects the page to ArcGIS, and GIS files read data or control the map. Larger features get their own folder. Inspections now live in `features/inspections/`, with their form state kept out of the map hook.

```text
app/
├── public/
│   ├── demo/                       Clearly labeled sample attachment for preview testing
│   └── branding/
│       ├── umbc-logo-gold.png       Official logo, served as an image
│       └── README.md               Logo source and color references
├── src/
│   ├── App.tsx                     Page layout and the facility chosen for inspection
│   ├── main.tsx                    Uses localhost for local OAuth, starts React
│   ├── styles.css                  Shared colors, fonts, and buttons
│   ├── components/
│   │   ├── AppHeader.tsx           UMBC logo, app title, and main navigation
│   │   ├── AppNavigation.tsx       Map and Inspections view buttons
│   │   ├── FacilitySearch.tsx      Input text, submit, clear, and opening results
│   │   ├── SearchResults.tsx       Match list and result buttons
│   │   ├── FacilityTypeFilter.tsx  Type dropdown
│   │   ├── FacilityDetails.tsx     Selected BMP fields and Start Inspection button
│   │   ├── ConnectionPanel.tsx     Sign-in, status, errors, and sign-out
│   │   ├── MapPanel.tsx            Compact map summary and Facility/Account views
│   │   └── MapCanvas.tsx           HTML element that holds the ArcGIS map
│   ├── features/
│   │   └── inspections/
│   │       ├── InspectionsPage.tsx      Independent inspections workspace and page actions
│   │       ├── inspections-page.css    Desktop columns, tablet layout, and phone report cards
│   │       ├── InspectionForm.tsx       Modal, draft state, inputs, save and discard actions
│   │       ├── FacilityConfirmation.tsx BMP identity and confirm action
│   │       ├── ChecklistEditor.tsx      CBLP questions, responses, and field errors
│   │       ├── PhotoUploader.tsx        Uploads and previews draft photos
│   │       ├── InspectionHistory.tsx    Facility history, date sorting, and pagination
│   │       ├── InspectionHistoryFilters.tsx  Date/result/inspector inputs, apply and clear
│   │       ├── InspectionReport.tsx     Read-only completed report dialog
│   │       ├── ChecklistDetails.tsx     Saved answers and question comments
│   │       ├── InspectionPhotoGallery.tsx  Loads attached photos when requested
│   │       ├── InspectionResultBadge.tsx   Text and color for the saved result
│   │       ├── inspectionApi.ts         Inspection types, start/save/submit requests
│   │       ├── inspectionHistoryApi.ts  History summaries and full report requests
│   │       ├── photoApi.ts              Authenticated photo requests and image URLs
│   │       ├── inspectionPreview.ts     Temporary records and demo note revisions
│   │       ├── inspectionExamples.ts    Fictional sample records and attachment metadata
│   │       ├── InspectionPreviewWork.tsx   Demo notes editor and previous versions
│   │       ├── checklist.ts             Shared template types for the frontend
│   │       ├── checklist.css            Checklist editor layout
│   │       ├── photos.css               Photo upload layout
│   │       ├── inspection-history.css   History list and read-only report layout
│   │       └── inspections.css          Form layout for desktop, tablets, and phones
│   ├── hooks/
│   │   └── useStormwaterMap.ts     Map lifecycle, connection, search, selection
│   ├── gis/
│   │   ├── layers.ts              Loads the BMP feature layer
│   │   ├── facilities.ts          Reads BMP details/location, asset tag, and types; checks BMP ID
│   │   ├── search.ts              Queries matching IDs/tags and selected geometry
│   │   ├── map.ts                 Creates the map view and highlight
│   │   ├── mapLayout.ts           Keeps zoom targets clear of floating controls
│   │   └── symbols.ts             BMP footprint color and outline
│   └── styles/
│       ├── layout.css             Desktop header, page grid, and map size
│       ├── navigation.css         Main Map/Inspections buttons and phone header layout
│       ├── search.css             Search bar, results dropdown, and type filter
│       ├── panels.css             Details and connection cards
│       └── mobile-map.css         Floating controls and responsive map panel
├── server/
│   ├── src/
│   │   ├── index.js                   Starts API and applies database migrations
│   │   ├── app.js                     Express setup, write guard, and error handling
│   │   ├── arcgis.js                  Verifies inspector and facility against ArcGIS
│   │   ├── inspections.js             Start, save, submit, and retrieve inspection records
│   │   ├── inspection-history.js      Completed reports by facility, owner, and date
│   │   ├── photos.js                  Private photo uploads, metadata, and image reads
│   │   ├── checklists.js              Validates saved answers
│   │   ├── checklist-templates.json   Shared CBLP question definitions
│   │   ├── inspection-results.js      Existing provisional result rules
│   │   ├── errors.js                  HTTP errors sent to the frontend
│   │   ├── schema.sql                 Base inspection table
│   │   ├── install-schema.js          Applies schema and numbered migrations
│   │   └── migrations/                Additive changes to database storage
│   ├── test/                         API tests using isolated PostgreSQL schemas
│   ├── Dockerfile                    API container environment
│   └── package.json / package-lock.json  Server dependencies and scripts
├── docs/
│   ├── development.md             Local setup and collaboration notes
│   ├── project-structure.md       This file-by-file guide
│   ├── beginner-guide.md         Explanation of React and the map variables
│   ├── inspection-start.md       Current inspection flow and teammate notes
│   ├── inspection-history.md     Report viewing, variables, API, and preview testing
│   ├── inspection-plan.md        Remaining inspection stages and SRS requirements
│   ├── checklist-guide.md        CBLP form families and questions for stakeholders
│   └── previews/                  Desktop and tablet UI screenshots
├── README.md                      Project overview and links to the guides
├── .env                           Local ArcGIS settings; keep out of Git
├── .env.example                   Settings template for teammates
├── .gitignore                     Files Git should ignore
├── .dockerignore                  Files excluded from Docker builds
├── compose.yaml                   Runs web, API, and PostgreSQL containers
├── Dockerfile                     Builds the development environment
├── index.html                     Browser page where React starts
├── package.json                   Dependencies and npm commands
├── package-lock.json              Exact installed dependency versions
└── tsconfig.json                  TypeScript checks and compiler settings
```

`node_modules/` holds installed packages. `dist/` holds the production build. Both are generated and ignored by Git. The facility database stays in ArcGIS; these folders do not store it.

## Follow Start Inspection

1. A map click or search selection becomes a `Facility` through `gis/facilities.ts`. That object now includes `assetTag`, which is `null` when absent.
2. `FacilityDetails` calls `onStartInspection(facility)`. `MapPanel` passes that callback through from `App`.
3. `App` checks the connection and BMP ID, then copies the facility into `inspectionFacility`. That opens `InspectionForm` with a fixed facility identity.
4. `FacilityConfirmation` displays the identity. Confirming calls `inspectionApi.ts`; Express verifies the ArcGIS account and facility, then creates or retrieves a PostgreSQL draft. Only then does the form open.
5. `InspectionForm` keeps date, notes, and checklist inputs locally. Save draft persists them through the API; submission checks required answers and stores a read-only report with its photo references. The facility panel shows the latest submitted result from PostgreSQL. The verified inspector is read-only. Closing warns about unsaved edits; saved draft values return when the same inspector reopens that BMP.

`facility` is the current map selection. `inspectionFacility` is the copy chosen when the form opens. `inspection` is the saved record. `facilityConfirmed` means that record loaded successfully. `isDirty` means inputs differ from the saved record. `version` prevents overwriting newer edits. The two facility values are separate so map changes cannot silently move an inspection to a different BMP.

We reuse `Facility` and define `Inspection` beside its API calls. Missing asset tags are shown clearly. Each inspection stores a facility snapshot, a verified inspector, and versioned checklist answers. The question definitions live in `server/src/checklist-templates.json`; migrations add checklist storage, photo references, a failure flag, and submission time. Report revisions and alerts remain future work. See [inspection start](inspection-start.md) before extending this feature.

## Follow inspection history

`AppNavigation` switches between Map and Inspections. `App` keeps both views mounted and hides the inactive one, preserving the map position and inspection filters. `InspectionsPage` receives the selected facility and passes it to `InspectionHistory`; history requests run only while that page is active. The history component keeps date order, page, and selected report ID locally. `InspectionHistoryFilters` owns filter inputs, and `inspectionHistoryApi` loads summaries. `InspectionReport` opens a record, `ChecklistDetails` formats its answers, and `InspectionPhotoGallery` loads attachments on request. Full saved reports remain creator-only until we add roles. See [history guide](inspection-history.md) for details.


- [Phone compact summary](previews/phone-map.jpg)
- [Portrait tablet details](previews/tablet-details.jpg)
- [Landscape tablet details](previews/tablet-landscape.jpg)
