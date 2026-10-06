# UMBC Stormwater Map

This is the first, read-only slice of the app. It displays a campus map and, once configured, the real BMP feature layer from ArcGIS Online. The repository does not contain the GIS data or substitute sample facilities for a live connection.

## Run with Docker

1. Copy `.env.example` to `.env`.
2. Set `VITE_ARCGIS_LAYER_URL` to the published service URL. The service root ending in `/FeatureServer` works when it contains exactly one layer; otherwise use the BMP sublayer URL ending in `/FeatureServer/<layer number>`.
3. Register an ArcGIS Online OAuth app for **user authentication**, with `http://localhost:5173/` as its redirect URL. Put its client ID in `VITE_ARCGIS_CLIENT_ID`.
4. Run `docker compose up --build` and open <http://localhost:5173>.

The development server binds to `127.0.0.1`, so it is reachable only from this computer. The BMP service is private, and the app will ask for ArcGIS sign-in once the OAuth client ID is configured.

Without Docker, use Node.js 22 or newer: `npm ci`, then `npm run dev`. Use `npm run build` to check TypeScript and the production bundle.

## GIS connection

The browser cannot connect to a local ArcGIS Pro `.gdb` directly. The intended BMP feature class has already been published to ArcGIS Online. The published service requires a token, so the app uses OAuth sign-in through ArcGIS rather than a manually copied token. If the service contains more than one layer, set the exact BMP sublayer URL; its layer number is not necessarily `0`. Keep sharing limited to the intended audience. Publication makes a service copy, so edits to the local `.gdb` do not automatically appear in the app.

The current field names, `SWM_Tracki` and `Facility_T`, come from the supplied GIS notes and must be checked against the published service. Set `VITE_ARCGIS_NAME_FIELD` only after verifying an actual name field. Never put tokens, client secrets, or database passwords in variables beginning with `VITE_`; those variables are included in browser code.

The live check is to load the service metadata, query its feature count, display the real geometry, and click a known facility to compare its tracking number with ArcGIS. A basemap alone is not proof of a GIS connection.

To find the service URL, sign in at <https://www.arcgis.com> with the same UMBC ArcGIS account used in ArcGIS Pro. Open **Content → My content** (or **My organization** if someone else published it), search for the BMP feature layer, and open its item page. The **Overview** tab has a URL section. Open the BMP sublayer from the layer list and copy the URL that ends in `/FeatureServer/<layer number>`. The item-page link is also useful for identifying the right layer.

There is no token to copy by hand. Create a **Developer credentials → OAuth 2.0 credentials for user authentication** item in ArcGIS Online, with the exact redirect URL `http://localhost:5173/`. Copy only its client ID. An ArcGIS API key by itself is not a UMBC user login.

## Planned architecture

React and the ArcGIS Maps SDK will display facilities. A later Express API and PostgreSQL database will handle inspections, user roles, and reports. ArcGIS will own facility geometry. We will define stable facility IDs and how updates flow before adding writes.
