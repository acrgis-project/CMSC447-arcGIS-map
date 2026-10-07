# UMBC Stormwater Map

This read-only app displays the published stormwater layers from ArcGIS Online. It shows BMP details when a facility is selected. The repository does not contain the GIS data or substitute sample facilities for a live connection.

Stories 1.2 and 1.3 are complete in this branch. Story 1.4 search is still a TODO.

See [development notes](docs/development.md) for the folder layout and local setup.

## Planned architecture

React and the ArcGIS Maps SDK will display facilities. A later Express API and PostgreSQL database will handle inspections, user roles, and reports. ArcGIS will own facility geometry. We will define stable facility IDs and how updates flow before adding writes.
