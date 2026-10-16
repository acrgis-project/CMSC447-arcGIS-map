# UMBC Stormwater Map

Inspection testing currently uses `VITE_INSPECTION_PREVIEW=true`: the Inspections tab shows temporary drafts, completed examples, and revision history. All inspection changes stay in memory, and API database writes are blocked. Refresh to reset. Existing database records are untouched.

The app shows the published BMP facility layer, lets us filter by facility type, search for facilities, and show details when a BMP is selected. The GIS data stays in ArcGIS. Access depends on the user's ArcGIS account; `.env` holds the service URL, OAuth client ID, and field mappings.

Stories 1.2 through 1.5 are complete in this branch (SCRUM 82 and SCRUM 83 cover facility search and the responsive map UI). Search by BMP ID is working. Asset tag search is supported when the field is available, but its exact ArcGIS field name still needs confirmation.

See [development notes](docs/development.md) for the folder layout and local setup.
The [project guide](docs/project-structure.md) explains every folder, the search flow, and where to add code.
The [beginner guide](docs/beginner-guide.md) explains how the files, variables, and ArcGIS connection work, and compares the current app with the SRS.

The UI uses UMBC's official logo and black/gold colors. Phones and tablets use a map that fills the workspace, floating search and type controls, and a collapsible facility panel. Selecting a facility shows a compact summary first. The panel moves to the left in landscape. Campus view returns to the BMP facilities after zooming or panning.

## Current architecture

React and ArcGIS display facilities. The [inspection flow](docs/inspection-start.md) confirms a BMP, creates or reopens a PostgreSQL draft, and opens its date/notes form. Express verifies the signed-in UMBC inspector and controls draft access. Checklist completion, final submission, photos, revisions, and reports remain planned.

Run `docker compose up --build -d` from this folder. Set `POSTGRES_PASSWORD` in your local `.env` first. The database is local to each teammate; records are not shared through Git.
