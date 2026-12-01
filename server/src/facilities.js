import { Router } from 'express';
import { requirePermission } from './access.js';
import { HttpError } from './errors.js';

export function facilityRoutes(pool, arcgis, access) {
  const router = Router();
  router.use(access.authenticate);
  router.get('/', async (req, res) => {
    res.json(await arcgis.listFacilities(req.arcgisToken));
  });
  router.param('bmpId', (req, res, next, id) => {
    if (!id.trim() || id.length > 200) throw new HttpError(400, 'Choose a valid BMP ID.');
    next();
  });
  router.get('/:bmpId', async (req, res) => {
    res.json(await arcgis.facilityRecord(req.params.bmpId, req.arcgisToken));
  });
  router.patch('/:bmpId', requirePermission('editFacilities'), async (req, res) => {
    // Serialize the revision check and GIS write for edits made through this app.
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(447, hashtext($1))', [req.params.bmpId.toLowerCase()]);
      await arcgis.updateFacility(req.params.bmpId, req.arcgisToken, req.body);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    res.sendStatus(204);
  });
  return router;
}
