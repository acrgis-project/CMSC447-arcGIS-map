# UMBC Stormwater Map

The app shows the published BMP facility layer, lets us filter by facility type, search for facilities, and show details when a BMP is selected. The GIS data stays in ArcGIS. Access depends on the user's ArcGIS account; `.env` holds the service URL, OAuth client ID, and field mappings.

Stories 1.2 through 1.5 are complete in this branch (SCRUM 82 and SCRUM 83 cover facility search and the responsive map UI). Search by BMP ID is working. Asset tag search is supported when the field is available, but its exact ArcGIS field name still needs confirmation.

See [development notes](docs/development.md) for the folder layout and local setup.
The [project guide](docs/project-structure.md) explains every folder, the search flow, and where to add code.
The [beginner guide](docs/beginner-guide.md) explains how the files, variables, and ArcGIS connection work, and compares the current app with the SRS.

The UI uses UMBC's official logo and black/gold colors. Phones and tablets use a map that fills the workspace, floating search and type controls, and a collapsible facility panel. Selecting a facility shows a compact summary first. The panel moves to the left in landscape. Campus view returns to the BMP facilities after zooming or panning.

See [adding features](docs/adding-features.md) before starting another story.

## Planned architecture

React and the ArcGIS Maps SDK will display facilities. A later Express API and PostgreSQL database will handle inspections, user roles, and reports. ArcGIS will own facility geometry. We will define stable facility IDs and how updates flow before adding writes.
