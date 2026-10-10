# Where things go

We kept the app in three parts: components draw the page, the hook connects the page to ArcGIS, and GIS files read data or control the map. UI changes usually stay in components and styles.

```text
app/
├── public/
│   └── branding/
│       ├── umbc-logo-gold.png       Official logo, served as an image
│       └── README.md               Logo source and color references
├── src/
│   ├── App.tsx                     Page layout; passes values and actions as props
│   ├── main.tsx                    Uses localhost for local OAuth, starts React
│   ├── styles.css                  Shared colors, fonts, and buttons
│   ├── components/
│   │   ├── AppHeader.tsx           UMBC logo and app title
│   │   ├── FacilitySearch.tsx      Input text, submit, clear, and opening results
│   │   ├── SearchResults.tsx       Match list and result buttons
│   │   ├── FacilityTypeFilter.tsx  Type dropdown
│   │   ├── FacilityDetails.tsx     Selected BMP fields and empty state
│   │   ├── ConnectionPanel.tsx     Sign-in, status, errors, and sign-out
│   │   ├── MapPanel.tsx            Compact summary, panel expansion, Facility/Account views
│   │   └── MapCanvas.tsx           HTML element that holds the ArcGIS map
│   ├── hooks/
│   │   └── useStormwaterMap.ts     Map lifecycle, connection, search, selection
│   ├── gis/
│   │   ├── layers.ts              Loads the BMP feature layer
│   │   ├── facilities.ts          Finds GIS fields, reads details and types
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
│   └── previews/                  Desktop and tablet UI screenshots
├── README.md                      Project overview and links to the guides
├── .env                           Local ArcGIS settings; keep out of Git
├── .env.example                   Settings template for teammates
├── .gitignore                     Files Git should ignore
├── .dockerignore                  Files excluded from Docker builds
├── compose.yaml                   Runs the app container and local port
├── Dockerfile                     Builds the development environment
├── index.html                     Browser page where React starts
├── package.json                   Dependencies and npm commands
├── package-lock.json              Exact installed dependency versions
└── tsconfig.json                  TypeScript checks and compiler settings
```

`node_modules/` holds installed packages. `dist/` holds the production build. Both are generated and ignored by Git. The facility database stays in ArcGIS; these folders do not store it.


- [Phone compact summary](previews/phone-map.jpg)
- [Portrait tablet details](previews/tablet-details.jpg)
- [Landscape tablet details](previews/tablet-landscape.jpg)
