// Keep HTTP setup separate so tests can run against a temporary database.
import express from 'express';
import { inspectionRoutes } from './inspections.js';
import { emailSettingsRoutes } from './notifications/email-settings.js';
import { createAccess } from './access.js';
import { administratorRoutes } from './administrators.js';
import { facilityRoutes } from './facilities.js';

export function createApp(pool, arcgis, { allowWrites = true, photoStorageDir = process.env.PHOTO_STORAGE_DIR || '/server/photos', inspectionEmail, mailer, settingsStore, notificationAdmins = [], adminUsernames = notificationAdmins } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));
  const configuredAdmins = new Set(adminUsernames);
  const access = createAccess(arcgis, pool, configuredAdmins);
  app.get('/api/session', access.authenticate, async (req, res) => {
    // Remember the verified username so an admin can select it later.
    await pool.query('INSERT INTO app_accounts (org_id, username) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.inspector.orgId, req.inspector.username]);
    res.json({ user: req.appUser });
  });
  app.use('/api/administrators', administratorRoutes(pool, access, configuredAdmins));
  app.use('/api/facilities', facilityRoutes(pool, arcgis, access));
  app.use('/api/email-settings', emailSettingsRoutes(access, mailer, settingsStore));
  app.get('/api/health', async (req, res) => {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  });
  app.use('/api/inspections', (req, res, next) => {
    if (!allowWrites && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      return res.status(403).json({ message: 'Inspection preview is enabled. Database writes are disabled.' });
    }
    next();
  }, inspectionRoutes(pool, arcgis, photoStorageDir, inspectionEmail, access));
  app.use((error, req, res, next) => {
    const status = error.status || 500;
    // Do not log request headers or ArcGIS tokens.
    if (status >= 500) console.error('Inspection request failed:', error.code || error.name);
    res.status(status).json({ message: status === 500 ? 'Could not save or load the inspection. Try again.'
      : error.type === 'entity.parse.failed' ? 'Invalid JSON request.' : error.message,
    ...(error.fields ? { fields: error.fields } : {}) });
  });
  return app;
}
