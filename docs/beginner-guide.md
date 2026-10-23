# How the app works

## The big picture

```text
App.tsx puts the screen together
   ↓ gives data and callbacks to
Components show the search, map, filters, and details
   ↓ user action calls back to
useStormwaterMap keeps shared map state and actions
   ↓ asks for GIS work from
gis/ files, which talk to the ArcGIS service
```

When I type in search, `FacilitySearch` keeps the text. When I press Search, it calls a function it received from `App.tsx`. That function leads to `useStormwaterMap`, which asks `gis/search.ts` to query ArcGIS. The results come back through React state and appear in `SearchResults`.

When I choose a result, the hook asks ArcGIS for that feature's shape, tells the map to highlight and zoom to it, and updates the selected facility. React then passes that facility to `MapPanel` and `FacilityDetails` to display it.

## The main files

| File or folder | What I use it for |
| --- | --- |
| `src/main.tsx` | Starts React and loads the styles. It also keeps local ArcGIS sign-in on `localhost`, because the redirect address must match the registered one. |
| `src/App.tsx` | The page layout. It connects components by passing them current values and functions. It should stay focused on what goes where. |
| `src/components/` | The visible pieces of the page. Each component handles one part, such as search, results, the filter, the map space, or the details panel. |
| `src/components/FacilitySearch.tsx` | The search text field, its local text value, and submit/clear behavior. It does not query ArcGIS itself. |
| `src/components/SearchResults.tsx` | The list of matches and the buttons for choosing one. |
| `src/components/FacilityTypeFilter.tsx` | The facility type dropdown. It reports the chosen type to the app. |
| `src/components/MapCanvas.tsx` | An empty HTML space that ArcGIS uses to draw the map into. |
| `src/components/MapPanel.tsx` | The compact facility summary, expanded details, and Account view. It owns whether the panel is open. |
| `src/components/FacilityDetails.tsx` | Shows the selected BMP ID, name, type, and SWM number. |
| `src/components/ConnectionPanel.tsx` | Shows ArcGIS sign-in, connection status, or a connection error. |
| `src/hooks/useStormwaterMap.ts` | Connects the screen to the one live ArcGIS map. It keeps shared state and runs actions like search, filtering, selection, and zooming. |
| `src/gis/layers.ts` | Loads the published BMP feature layer from its ArcGIS URL. |
| `src/gis/facilities.ts` | Finds the ArcGIS field names and turns a selected GIS feature into a small facility object React can display. |
| `src/gis/search.ts` | Reads facility attributes from ArcGIS, finds matches, and fetches the selected feature's geometry. |
| `src/gis/map.ts` | Creates the ArcGIS map and handles clicks, highlights, and clearing selection. |
| `src/gis/symbols.ts` | Sets the colors and outlines used to draw BMP features. |
| `src/gis/mapLayout.ts` | Gives ArcGIS extra map space around floating controls and the open panel, so a zoomed facility does not end up hidden underneath them. |
| `src/styles.css` and `src/styles/` | Colors, layout, search, panels, and phone/tablet rules. These change appearance, not GIS data. |
| `public/branding/` | The UMBC logo image and a note about its source. |
| `docs/` | Guides for setup, project structure, adding features, and screenshots. |

At the root, `package.json` lists the libraries and commands, and `package-lock.json` records their exact installed versions. `Dockerfile` and `compose.yaml` let us run the same development setup together. `.env` holds local ArcGIS settings and should stay private; `.env.example` shows the setting names without personal credentials. `README.md` is the quick project introduction.

## The main variables in `App.tsx`

`App` calls `useStormwaterMap()` once and receives the values and actions it needs. It passes them down to components as props.

| Name | Meaning |
| --- | --- |
| `mapNode` | Ref for the HTML space where ArcGIS draws the map. |
| `controlsNode` | Ref for search and filter controls, used to keep zoomed map content visible around them. |
| `panelNode` | Ref for the details/account panel, also used when working out visible map space. |
| `facility` | The BMP currently selected, or `null` when no BMP is selected. |
| `facilityTypes` | The type names read from ArcGIS for the dropdown. |
| `selectedType` | The current type filter. An empty string means show all types. |
| `typeFilterError` | A message if the type list could not be read. |
| `searchResults` | An array (a list) of matching facilities. |
| `searching` | `true` while an ArcGIS search is still running. |
| `hasSearched` | Whether the latest search finished, including when it found no matches. |
| `searchError` | A message if the search could not finish. |
| `assetTagAvailable` | Whether the ArcGIS layer has an asset tag field. The field name still needs confirmation. |
| `connection` | ArcGIS connection status, result count, or error information. |
| `signIn`, `signOut` | Start or clear ArcGIS sign-in. |
| `filterByType` | Tell the BMP layer to show the selected type. |
| `searchFacilities` | Ask the GIS search file to find matches. |
| `selectSearchResult` | Get the chosen facility's shape, highlight it, and zoom to it. |
| `clearSearch` | Clear stale matches after the text or filter changes. |
| `showCampus` | Zoom back out to the extent of the BMP facilities. |

Inside the hook, `mapView` and `bmpLayer` are refs to live ArcGIS objects. `facility`, `searchResults`, `selectedType`, and `connection` are React state because their values affect what appears on screen. You may see `useState` and `useRef` at the top of the file: `useState` is for screen-changing values; `useRef` is for keeping an object or value available without triggering a screen update.

## The facility data shape

The app uses a plain TypeScript object for the selected BMP:

```ts
type Facility = {
  bmpId: string;
  bmpName: string;
  assetTag: string | null;
  type: string;
  trackingNumber: string;
};
```

`bmpId` is the readable facility identifier such as `UMBC98BMP0005`. `trackingNumber` holds the `SWM_Tracki` value shown as the SWM number. A `FacilitySearchResult` is a different, smaller object for a search match: it has ArcGIS `objectId`, the BMP ID and name, and an optional asset tag.

ArcGIS `objectId` is the service's internal row number. `bmpId` is the identifier people use. The search result keeps both because the BMP ID is good to display and search, while `objectId` is how the app asks ArcGIS for that exact feature's geometry.

In the hook, `facility` is one object or `null`. `searchResults` is a list of result objects. `facilityTypes` is a list of text values. `connection` is one of several named states such as `loading`, `connected`, or `error`, so the screen can show the right message.

## What is not in this app yet

The app now has React, ArcGIS, an Express API, and PostgreSQL inspection drafts and submissions. The confirmed facility and verified ArcGIS inspector are associated with each record. Date, notes, checklist answers, and photo references are saved; completed inspections can be submitted and the facility panel shows the latest result. Submitted-report history, email alerts, admin settings, and administrator permissions remain future work. See [inspection start](inspection-start.md) for the files and variables.

The SRS Word file is currently alongside the project in the `agents` folder, rather than inside this `app` folder. Teammates will need access to that SRS document as well as the code repository.
