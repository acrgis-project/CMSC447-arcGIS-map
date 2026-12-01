// Start the API after PostgreSQL is ready and the initial schema is installed.
import pg from 'pg';
import { createApp } from './app.js';
import { createArcgis } from './arcgis.js';
import { installSchema } from './install-schema.js';
import { createMailer } from './notifications/mailer.js';
import { createInspectionEmail } from './notifications/inspection-email.js';
import { createSettingsStore } from './notifications/settings-store.js';

const config = {
  orgId: process.env.ARCGIS_ORG_ID,
  layerUrl: process.env.ARCGIS_LAYER_URL,
  appOrigin: process.env.APP_ORIGIN || 'http://localhost:5173/',
  idField: process.env.ARCGIS_ID_FIELD, nameField: process.env.ARCGIS_NAME_FIELD,
  assetTagField: process.env.ARCGIS_ASSET_TAG_FIELD, typeField: process.env.ARCGIS_TYPE_FIELD,
  trackingField: process.env.ARCGIS_TRACKING_FIELD,
  locationField: process.env.ARCGIS_LOCATION_FIELD,
  statusField: process.env.ARCGIS_STATUS_FIELD,
  documentFields: process.env.ARCGIS_DOCUMENT_FIELDS,
};
if (!config.orgId || !config.layerUrl || !process.env.PGPASSWORD) {
  throw new Error('Set ARCGIS_ORG_ID, ARCGIS_LAYER_URL, and PGPASSWORD for the API.');
}
const layerUrl = new URL(config.layerUrl);
if (layerUrl.protocol !== 'https:' || !/\/FeatureServer(?:\/\d+)?\/?$/i.test(layerUrl.pathname)) {
  throw new Error('ARCGIS_LAYER_URL must be an HTTPS FeatureServer URL.');
}
const pool = new pg.Pool({ connectionTimeoutMillis: 5000, statement_timeout: 15000 });
await installSchema(pool);
const settingsStore = createSettingsStore(pool);
const mailer = createMailer(process.env, settingsStore);
const server = createApp(pool, createArcgis(config), {
  allowWrites: process.env.INSPECTION_PREVIEW !== 'true',
  mailer,
  settingsStore,
  // Keep the old notification-only variable as a fallback for existing checkouts.
  adminUsernames: (process.env.APP_ADMIN_USERNAMES ?? process.env.NOTIFICATION_ADMIN_USERNAMES ?? '')
    .split(',').map((name) => name.trim()).filter(Boolean),
  inspectionEmail: createInspectionEmail(pool, mailer, settingsStore),
}).listen(3001, '0.0.0.0', () => {
  console.log('Inspection API listening on port 3001');
});
process.on('SIGTERM', () => server.close(() => void pool.end()));
