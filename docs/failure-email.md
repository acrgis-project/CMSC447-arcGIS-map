# Notification settings and test email

Open **Admin → System settings** or use the same shortcut in **Inspections**. Set the sender, recipient, default subject, and message under **Failure notifications**. Under **Inspection reports**, set a title and an optional footer. Click **Save system settings** to apply both sections. Use **Send test email** when ready to check delivery.

## Access and storage

The API verifies the ArcGIS login and checks the app administrator role. An existing admin can grant access under **Manage admins**. See [role permissions](roles.md).

Settings are stored in a separate PostgreSQL `notification_settings` table. They survive browser refreshes, API restarts, and container recreation while the database volume is kept. Each local installation has its own settings. They are not shared through Git. The row records the last editor, save time, and version. A stale browser gets a conflict instead of overwriting newer settings; use **Reload saved settings** to review them.

Preview mode still blocks inspection writes, but explicitly allows admins to save this configuration. No inspection answers are changed. `EMAIL_FROM` and `EMAIL_TEST_TO` supply defaults until the first save; changing those defaults later does not overwrite saved settings.

## Message behavior

The saved subject is followed by the facility ID and inspection date. The saved message is the opening text. The existing template adds facility information, asset tag, failure reasons, maintenance actions, notes, and record ID automatically. This keeps required details in every notification. Missing asset tags say **Not provided**; they are not replaced with SWM numbers.

Submitted failures use the saved settings. Passing inspections and drafts send nothing. Delivery happens after the inspection commits. A delivery error leaves the inspection saved, and its report offers a retry. Successful notifications are not resent by ordinary repeated requests. Delivery state remains in `inspection_emails`, separate from inspection results.

There is no background worker. Pending or failed notifications can be retried from the report. A crash between SMTP acceptance and saving its status can still cause a duplicate on retry; SMTP is not an exactly-once delivery system.

## Notification details with the inspection

The submission confirmation and failed inspection report show notification status, recipient used, sent date/time, last attempt, and attempt count. Dates are stored as PostgreSQL timestamps with time zone and displayed in the viewer's local time.

Migration `008_notification_delivery_details.sql` adds the recipient, last attempt time, and delivery mode to `inspection_emails`. Each row holds the latest attempt for one inspection. A failed attempt has no sent time. A successful retry records its recipient and sent time; ordinary retries after success return the existing record without changing it. Admin settings changes do not rewrite these saved details.

Old rows without a recipient say **Not recorded**. We do not guess an old address from current settings. Preview reports still say no email was sent; they do not load real notification records. Existing report ownership checks also protect notification details.

`sent` means the mail service accepted the message, not confirmed inbox delivery. `mode=local-test` adds an explicit Mailpit notice. Gmail mode records Gmail acceptance; bounce and confirmed delivery tracking are not implemented.

`inspectionEmailApi.ts` returns an `EmailNotification` object with `status`, `recipient`, `sentAt`, `lastAttemptAt`, `attempts`, and `mode`. `InspectionEmailStatus.tsx` displays those values and handles retries. `inspection-email.js` returns the same saved metadata from GET, submission, and retry requests.

## Test later

The API supports two providers: `EMAIL_PROVIDER=mailpit` captures messages locally, while `EMAIL_PROVIDER=gmail` sends real emails through Gmail. Entering an address alone does not authorize its account; Gmail requires server-side credentials. The settings panel shows the active provider and whether credentials have been configured. Credentials being configured does not mean the Gmail login has been verified.

From `app/`, start Docker with:

```sh
docker compose up --build -d
```

When ready, open the settings panel and click **Send test email**, then open **http://localhost:8025**. That action uses the saved sender, recipient, subject, and message and creates no inspection. In Mailpit mode, messages appear in the local inbox and disappear when its container is recreated. In Gmail mode, check the real recipient inbox and spam folder.

The separate CLI command `docker compose exec api npm run test:email` sends a fictional example using environment defaults, not the saved portal settings. `node server/scripts/preview-failure-email.js` only prints the original template.

## Files and tools

| File | What it does |
| --- | --- |
| `src/features/admin/SystemSettingsPanel.tsx` | React form, local input state, save/reload actions, and optional test button. |
| `src/features/admin/systemSettingsApi.ts` | TypeScript settings type and authenticated API requests. |
| `src/features/admin/system-settings.css` | Responsive form styling for desktop, tablet, and phone. |
| `server/src/notifications/email-settings.js` | Express routes, ArcGIS identity check, and admin access. |
| `server/src/notifications/settings-store.js` | Validates inputs and loads/saves settings in PostgreSQL. |
| `server/src/migrations/007_notification_settings.sql` | Adds the settings table without changing inspections. |
| `server/src/notifications/failure-email.js` | Builds plain-text failure notices with the saved subject/message. |
| `server/src/notifications/inspection-email.js` | Sends after submission and tracks retries. |
| `server/src/notifications/mailer.js` | Provider selection and local test SMTP connection. |
| `server/src/notifications/gmail-mailer.js` | TLS Gmail transport, App Password authentication, sender validation, and safe errors. |
| `server/scripts/verify-email.js` | Verifies the Gmail login without sending mail. |
| `compose.yaml` | Runs React/Vite, Express, PostgreSQL, and Mailpit in Docker. |

`draft` is the form being edited. `settings` is the last loaded/saved configuration. `dirty` means those differ. `version` stops conflicting saves. `notificationAdmins` comes from server configuration, never browser input.

## Verification

From `app/`:

```sh
npm run build
docker compose run --rm --no-deps api npm test
```

Rebuild the API image after editing tests or dependencies. The settings tests use temporary PostgreSQL schemas, mock mail delivery, and remove their test data afterward. They check admin rejection, persistence through a new store instance, input validation, conflicting saves, custom template text, mail error handling, and unchanged inspection preview protections.

References: [Mailpit Docker setup](https://mailpit.axllent.org/docs/install/docker/) and [Nodemailer SMTP transport](https://nodemailer.com/smtp).

## Connect a personal Gmail account

In the private `app/.env` file, set:

```dotenv
EMAIL_PROVIDER=gmail
GMAIL_USER=your-sender@gmail.com
GMAIL_APP_PASSWORD=your-google-app-password
```

Use a Google App Password, not your normal password. The app accepts the spaces Google displays between password groups. Keep this key server-only and out of Git; no `VITE_` prefix. The settings API never returns it.

Apply environment changes from `app/`:

```sh
docker compose up -d --build api
docker compose exec api npm run verify:email
```

Verification checks SMTP authentication without sending mail or writing inspections. Missing credentials leave the API available and show a setup message. Gmail errors do not fall back to Mailpit, so a failed real send cannot look like a successful test send.

In **Admin → System settings**, use the same address as `GMAIL_USER` in the sender field, then save the intended recipient and template. The API checks that the sender matches the authenticated Gmail account. **Send test email** sends a real email in Gmail mode.

To change Gmail accounts later, update `GMAIL_USER` and that account's App Password, recreate the API container, and save the matching sender in the panel. To return to local capture, set `EMAIL_PROVIDER=mailpit` and recreate the API container. Existing delivery records retain their original mode and recipient.
