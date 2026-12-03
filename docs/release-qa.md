# Release checks

Local QA uses its own database, photos and Mailpit inbox. The existing signed-in development map was used only for read-only GIS checks.

| Check | Result |
| --- | --- |
| Production frontend and proxy | Built the release images, opened the map and sign-in panel on localhost:5180 in Chrome, and received OK from /api/health through nginx. |
| GIS facilities and BMP ID search | Chrome on localhost:5173 displayed 121 facilities. UMBC98BMP0005 returned one result, Lot 8 Peat/Sand Filter-N. Selecting it zoomed to the highlighted footprint and showed the matching BMP ID. |
| Independent marker selection, GIS/database ID comparison, asset tags | The selected GIS ID UMBC98BMP0005 also matched the existing submitted database row and the downloaded annual CSV. For an independent second sample, click UMBC98BMP0006, compare it with its GIS attributes, confirm the facility in the inspection form, then compare the submitted row's facility_id. Confirm the published asset-tag field with GIS. |
| Submission, photos, history and email | API integration tests passed using temporary schemas and test identities. Checks cover pass without delivery, failure, retry, duplicate prevention, notification recipient/status and timestamps, photo retrieval, and history filters. The QA inbox contained the two expected failed BMP-1 visits dated October 22 and 23. Browser walkthrough pending. |
| Annual report | Aggregation, empty year, year validation, organization filter and size limit passed automated tests. Chrome generated the 2026 report and downloaded its CSV. The file contained one failed inspection for UMBC98BMP0005, matching the signed-in installation?s database count and facility ID. Reconciliation with newly submitted QA visits is pending. |
| Sender settings | Automated tests passed for verified replacement, failed replacement, encryption, disconnect, QA lock and access control. Chrome displayed the Gmail address, password, verify and disconnect controls for the signed-in admin. A live credential replacement was not exercised. |
| Database restore | Restored a custom-format QA dump to a separate restore_qa database. All 11 migrations were present. A restore with a saved inspection and photo still needs checking. |
| GIS errors and performance | Chrome displayed ArcGIS Invalid redirect_uri when signing in from localhost:5180. Register http://localhost:5180/ on the OAuth app, retry sign-in, then test expired authorization, an interrupted layer request, and recovery. Record three cold loads and three search-to-highlight times on desktop and tablet. |
| UMBC deployment | Requires the assigned host, HTTPS address, deployment access and production OAuth redirect registration. |

For browser acceptance, submit one labeled passing visit with a photo, then a failing visit with a unique reason. Check both in history, compare the database facility IDs, and match the single failure email with its saved notification. Generate the annual report for that year and inspect its totals and export.
