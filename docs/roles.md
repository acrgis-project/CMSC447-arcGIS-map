# App roles

I added two app roles. ArcGIS still handles sign-in and verifies the UMBC organization. Our API assigns the app role after that check; the browser cannot choose its own role.

| Permission | Inspector | Administrator |
| --- | --- | --- |
| View the BMP map and search facilities with GIS access | Yes | Yes |
| Create, save, and submit own inspections | Yes | Yes |
| Read own completed reports, photos, and notification details | Yes | Yes |
| Retry notifications for own failed inspections | Yes | Yes |
| Change notification sender, recipient, subject, and message | No | Yes |
| Change the title and footer on completed reports | No | Yes |
| Send settings test emails | No | Yes |
| Open the admin dashboard and manage app administrators | No | Yes |
| Edit another inspector's draft or open their full report | No | No |
| Change submitted inspection answers | No | No |

Both roles can see the existing latest-result summary for a facility. That summary does not include another inspector's notes, full checklist, photos, or notification details. Automatic failure notifications remain part of submitting an inspection.

## Assign roles

For the first administrator or a recovery account, set the exact ArcGIS username in the server-only `app/.env` file.

```dotenv
APP_ADMIN_USERNAMES=azaghab2_umbc
```

Use commas for multiple recovery accounts. Run `docker compose up -d api` after changing this setting. These accounts appear as **Managed in .env**. The older `NOTIFICATION_ADMIN_USERNAMES` setting provides a fallback when the new setting is absent.

For everyday changes:

1. Have the teammate open this deployment and sign in with their UMBC ArcGIS account. They start as an inspector.
2. Open **Admin → Manage admins**, select their verified username, and choose **Add admin**. **Map → Account → Manage admins** opens the same tool. Use **Refresh list** if they just signed in.
3. Have them refresh or switch back to their browser tab. The API enforces the saved role on their next request.

Use **Remove** to return a teammate to the inspector role. Another admin must change your own access. Each deployment keeps its grants in PostgreSQL across restarts. A teammate using a separate local database has a separate admin list.

## Dashboard

| Option | Where it goes |
| --- | --- |
| Facility management | Choose a BMP by ID or name to open its record. A map selection is optional. The app checks admin permission before sending edits to ArcGIS, which enforces the layer's editing rules. |
| System settings | Save the email recipient and template, configure the report title and footer, or send a test email. |
| Inspection configuration | Read-only list of the active checklist templates, version and sections. The form and validator share the versioned catalog. |
| Manage admins | Verified teammates and their app admin access. |

## Files to know

| File | What it does |
| --- | --- |
| `server/src/access.js` | Defines `rolePermissions`, verifies login, assigns the role, and provides `requirePermission`. |
| `server/src/administrators.js` | Lists known accounts and changes database-managed grants for the verified organization. |
| `server/src/migrations/009_app_accounts.sql` | Stores verified usernames and admin grants by organization. |
| `src/features/accounts/` | Account picker and its authenticated API requests. |
| `src/features/admin/AdminDashboard.tsx` | Dashboard links, hosted facility data and checklist configuration view. |
| `server/src/app.js` | Creates access checks and exposes `GET /api/session` for the current user. |
| `server/src/index.js` | Reads the configured admin usernames. |
| `server/src/inspections.js` | Applies inspection permissions; existing SQL still checks owner and organization. |
| `server/src/notifications/email-settings.js` | Requires notification management permission; test sends also require `sendTestEmail`. |
| `src/auth/arcgisToken.ts` | Gets the current ArcGIS token without storing another copy. |
| `src/auth/useAppSession.ts` | Loads the verified username, role, and permissions; refreshes on focus/sign-in. |
| `src/components/ConnectionPanel.tsx` | Displays the account and role with a retry action. |
| `src/features/inspections/InspectionsPage.tsx` | Shows admin settings only when the session permits them. |

`appUser` is the server-verified account for one request. React reads `access.user.permissions` to decide which tools to show.

To add a future admin feature, add a named permission in `access.js`, enforce it in its API route, and use the returned permission to show the UI. A hidden button alone is never the permission check. Do not remove the existing record-owner checks when adding a role.

Tests cover missing/expired login, wrong organization, forged role claims, inspector rejection from admin endpoints, administrator access, empty admin configuration, and record ownership. They use fake ArcGIS identities and isolated database schemas; no real emails are sent.
