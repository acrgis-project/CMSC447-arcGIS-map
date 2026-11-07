# UMBC Stormwater Map

Starting an inspection creates or reopens a PostgreSQL draft after the inspector confirms the selected BMP. The form starts with today's local date and fills the facility ID, asset tag, type, and location from ArcGIS; the verified inspector is read-only. Set `VITE_INSPECTION_PREVIEW=true` to use the optional memory-only history and revision demo; in that mode API database writes are blocked.

The app shows the published BMP facility layer, lets us filter by facility type, search for facilities, and show details when a BMP is selected. The GIS data stays in ArcGIS. Access depends on the user's ArcGIS account; `.env` holds the service URL, OAuth client ID, and field mappings.

Stories 1.2 through 1.5 are complete in this branch (SCRUM 82 and SCRUM 83 cover facility search and the responsive map UI). Search by BMP ID is working. Asset tag search is supported when the field is available, but its exact ArcGIS field name still needs confirmation.

See [development notes](docs/development.md) for the folder layout and local setup.
The [project guide](docs/project-structure.md) explains every folder, the search flow, and where to add code.
The [beginner guide](docs/beginner-guide.md) explains how the files, variables, and ArcGIS connection work, and compares the current app with the SRS.

The UI uses UMBC's official logo and black/gold colors. Phones and tablets use a map that fills the workspace, floating search and type controls, and a collapsible facility panel. Selecting a facility shows a compact summary first. The panel moves to the left in landscape. Campus view returns to the BMP facilities after zooming or panning.

Map and Inspections are separate main tabs. Inspections has a full-page history with a desktop filter sidebar, stacked tablet/phone controls, and read-only reports. Switching tabs preserves the map and filter choices; choosing a different map facility opens that BMP's history.

## Current architecture

React and ArcGIS display facilities. The [inspection flow](docs/inspection-start.md) confirms a BMP, creates or reopens a PostgreSQL draft, and opens the CBLP checklist editor. Express verifies the signed-in UMBC inspector, saves versioned answers and private photos, calculates a provisional result, and validates and stores submitted inspections. The facility panel shows its latest submitted result. [Inspection history](docs/inspection-history.md) lists completed reports by facility and date, with read-only checklists, comments, and photos. Full reports remain creator-only; roles, email alerts, persisted revisions, and report exports remain planned.

Run `docker compose up --build -d` from this folder. Set `POSTGRES_PASSWORD` in your local `.env` first. The database is local to each teammate; records are not shared through Git.
