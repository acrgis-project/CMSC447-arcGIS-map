# UMBC Stormwater Map

This is the first, read-only slice of the app. It displays a campus map and, once configured, the real BMP feature layer from ArcGIS Online. The repository does not contain the GIS data or substitute sample facilities for a live connection.

## Planned architecture

React and the ArcGIS Maps SDK will display facilities. A later Express API and PostgreSQL database will handle inspections, user roles, and reports. ArcGIS will own facility geometry. We will define stable facility IDs and how updates flow before adding writes.
