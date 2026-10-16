// Start the API after PostgreSQL is ready and the initial schema is installed.
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createApp } from './app.js';
import { createArcgis } from './arcgis.js';

const config = {
  orgId: process.env.ARCGIS_ORG_ID,
  layerUrl: process.env.ARCGIS_LAYER_URL,
  appOrigin: process.env.APP_ORIGIN || 'http://localhost:5173/',
  idField: process.env.ARCGIS_ID_FIELD, nameField: process.env.ARCGIS_NAME_FIELD,
  assetTagField: process.env.ARCGIS_ASSET_TAG_FIELD, typeField: process.env.ARCGIS_TYPE_FIELD,
  trackingField: process.env.ARCGIS_TRACKING_FIELD,
};
if (!config.orgId || !config.layerUrl || !process.env.PGPASSWORD) {
  throw new Error('Set ARCGIS_ORG_ID, ARCGIS_LAYER_URL, and PGPASSWORD for the API.');
}
const layerUrl = new URL(config.layerUrl);
if (layerUrl.protocol !== 'https:' || !/\/FeatureServer(?:\/\d+)?\/?$/i.test(layerUrl.pathname)) {
  throw new Error('ARCGIS_LAYER_URL must be an HTTPS FeatureServer URL.');
}
const pool = new pg.Pool({ connectionTimeoutMillis: 5000, statement_timeout: 15000 });
await pool.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
const server = createApp(pool, createArcgis(config), {
  allowWrites: process.env.INSPECTION_PREVIEW === 'false',
}).listen(3001, '0.0.0.0', () => {
  console.log('Inspection API listening on port 3001');
});
process.on('SIGTERM', () => server.close(() => void pool.end()));
