# Where things go

Saved inspection drafts and submissions use PostgreSQL. The optional inspection history demo is memory-only; it does not load or change database records, and refreshing clears demo changes.

Components draw the page, the map hook connects the page to ArcGIS, and GIS files read data or control the map. Larger features get their own folder. Inspections now live in `features/inspections/`, with their form state kept out of the map hook.

```text
app/
├── public/
│   └── branding/
│       ├── umbc-logo-gold.png       Official logo, served as an image
│       └── README.md               Logo source and color references
├── src/
│   ├── App.tsx                     Page layout and the facility chosen for inspection
│   ├── main.tsx                    Uses localhost for local OAuth, starts React
│   ├── styles.css                  Shared colors, fonts, and buttons
│   ├── components/
│   │   ├── AppHeader.tsx           UMBC logo and app title
│   │   ├── FacilitySearch.tsx      Input text, submit, clear, and opening results
│   │   ├── SearchResults.tsx       Match list and result buttons
│   │   ├── FacilityTypeFilter.tsx  Type dropdown
│   │   ├── FacilityDetails.tsx     Selected BMP fields and Start Inspection button
│   │   ├── ConnectionPanel.tsx     Sign-in, status, errors, and sign-out
│   │   ├── MapPanel.tsx            Compact summary and Facility/Inspections/Account views
│   │   └── MapCanvas.tsx           HTML element that holds the ArcGIS map
│   ├── features/
│   │   └── inspections/
│   │       ├── InspectionForm.tsx       Modal, draft state, inputs, save and discard actions
│   │       ├── FacilityConfirmation.tsx BMP identity and confirm action
│   │       ├── ChecklistEditor.tsx      CBLP questions, responses, and field errors
│   │       ├── checklist.ts             Shared template types for the frontend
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
│       ├── search.css             Search bar, results dropdown, and type filter
│       ├── panels.css             Details and connection cards
│       └── mobile-map.css         Floating controls and responsive map panel
├── docs/
│   ├── development.md             Local setup and collaboration notes
│   ├── project-structure.md       This file-by-file guide
│   ├── beginner-guide.md         Explanation of React and the map variables
│   ├── inspection-start.md       Current inspection flow and teammate notes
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


- [Phone compact summary](previews/phone-map.jpg)
- [Portrait tablet details](previews/tablet-details.jpg)
- [Landscape tablet details](previews/tablet-landscape.jpg)
