// These routes create, retrieve, and save drafts owned by the verified inspector.
import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { HttpError } from './errors.js';
import { validateChecklist } from './checklists.js';
import { calculateInspectionResult } from './inspection-results.js';
import { photoRoutes } from './photos.js';
import { inspectionHistory } from './inspection-history.js';
import { loadReportSettings } from './notifications/settings-store.js';
import { requirePermission } from './access.js';
import { annualReport } from './annual-report.js';

function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && value >= '1900-01-01' && value <= '9999-12-31'
    && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

function record(row) {
  return {
    id: row.id, facility: row.facility, inspector: {
      username: row.inspector_username, name: row.inspector_name,
    }, status: row.status, inspectionDate: row.inspection_date,
    notes: row.notes, checklist: row.checklist ?? null,
    result: row.status === 'submitted' && row.submitted_result
      ? row.submitted_result : calculateInspectionResult(row.checklist ?? null),
    version: row.version, createdAt: row.created_at, updatedAt: row.updated_at,
    submittedAt: row.submitted_at ?? null,
  };
}

export function inspectionRoutes(pool, arcgis, photoStorageDir, inspectionEmail, access) {
  const router = Router();
  router.use(access.authenticate, (req, res, next) => {
    const permission = ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? 'viewOwnReports' : 'manageOwnInspections';
    requirePermission(permission)(req, res, next);
  });

  router.post('/', async (req, res) => {
    const { bmpId, inspectionDate, confirmedFacility } = req.body ?? {};
    if (typeof bmpId !== 'string' || !bmpId.trim() || bmpId.length > 200 || !validDate(inspectionDate)) {
      throw new HttpError(400, 'A valid BMP ID and inspection date are required.');
    }
    const facility = await arcgis.facility(bmpId.trim(), req.arcgisToken);
    // Make the user review changed GIS values instead of silently attaching a different snapshot.
    // The map and server can round geometry centers differently; location is refreshed from GIS.
    if (!confirmedFacility || Object.keys(facility.snapshot).some((key) =>
      key !== 'location' && confirmedFacility[key] !== facility.snapshot[key])) {
      throw new HttpError(409, 'Facility details changed. Close this form, select the BMP again, and confirm its current details.');
    }
    const user = req.inspector;
    const values = [facility.source, facility.snapshot.bmpId, user.orgId, user.username];
    const inserted = await pool.query(`INSERT INTO inspections
      (id, facility_source, facility_id, inspector_org_id, inspector_username,
       facility_global_id, facility, inspector_name, inspection_date)
      VALUES ($5, $1, $2, $3, $4, $6, $7, $8, $9)
      ON CONFLICT DO NOTHING RETURNING *, inspection_date::text`,
      [...values, randomUUID(), facility.globalId, facility.snapshot, user.name, inspectionDate]);
    const row = inserted.rows[0] ?? (await pool.query(`SELECT *, inspection_date::text FROM inspections
      WHERE facility_source=$1 AND facility_id=$2 AND inspector_org_id=$3 AND inspector_username=$4 AND status='draft'`, values)).rows[0];
    if (!row || (row.facility_global_id && row.facility_global_id !== facility.globalId)) {
      throw new HttpError(409, 'The source facility changed. Ask the GIS team to check the existing draft association.');
    }
    res.status(inserted.rowCount ? 201 : 200).json({ inspection: record(row), resumed: !inserted.rowCount });
  });

  // The facility is owned by ArcGIS; this is its newest submitted inspection in our database.
  router.get('/latest', async (req, res) => {
    const bmpId = req.query.bmpId;
    if (typeof bmpId !== 'string' || !bmpId.trim() || bmpId.length > 200) {
      throw new HttpError(400, 'A valid BMP ID is required.');
    }
    const facility = await arcgis.facility(bmpId.trim(), req.arcgisToken);
    const result = await pool.query(`SELECT id, inspection_date::text, submitted_at, checklist, submitted_result
      FROM inspections WHERE facility_source=$1 AND facility_id=$2 AND inspector_org_id=$3 AND status='submitted'
      ORDER BY inspection_date DESC, submitted_at DESC, id DESC LIMIT 1`,
    [facility.source, facility.snapshot.bmpId, req.inspector.orgId]);
    const row = result.rows[0];
    res.json({ latestInspection: row ? {
      id: row.id, inspectionDate: row.inspection_date, submittedAt: row.submitted_at,
      result: row.submitted_result ?? calculateInspectionResult(row.checklist),
    } : null });
  });

  router.get('/annual-report', requirePermission('manageNotifications'), annualReport(pool));
  router.get('/', inspectionHistory(pool, arcgis));

  router.param('id', (req, res, next, id) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new HttpError(400, 'Invalid inspection ID.');
    }
    next();
  });

  router.get('/:id', async (req, res) => {
    const result = await pool.query(`SELECT *, inspection_date::text FROM inspections
      WHERE id=$1 AND inspector_org_id=$2 AND inspector_username=$3`,
      [req.params.id, req.inspector.orgId, req.inspector.username]);
    if (!result.rowCount) throw new HttpError(404, 'Inspection not found.');
    const inspection = record(result.rows[0]);
    if (inspection.status === 'submitted') {
      return res.json({ inspection, reportSettings: await loadReportSettings(pool) });
    }
    res.json({ inspection });
  });

  // Email actions use the same report ownership check as the completed checklist.
  router.route('/:id/email').all(async (req, res, next) => {
    const found = await pool.query(`SELECT *, inspection_date::text FROM inspections
      WHERE id=$1 AND inspector_org_id=$2 AND inspector_username=$3`,
    [req.params.id, req.inspector.orgId, req.inspector.username]);
    if (!found.rowCount) throw new HttpError(404, 'Inspection not found.');
    req.emailInspection = record(found.rows[0]);
    if (req.emailInspection.status !== 'submitted' || req.emailInspection.result.status !== 'fail') {
      throw new HttpError(409, 'Email notifications are only for submitted, failed inspections.');
    }
    next();
  }).get(async (req, res) => {
    res.json({ emailNotification: inspectionEmail ? await inspectionEmail.status(req.params.id) : { status: 'disabled' } });
  }).post(requirePermission('retryOwnNotifications'), async (req, res) => {
    const emailNotification = inspectionEmail ? await inspectionEmail.send(req.emailInspection) : { status: 'disabled' };
    res.status(emailNotification.status === 'failed' ? 503 : 200).json({ emailNotification });
  });

  router.patch('/:id', async (req, res) => {
    const { inspectionDate, notes, version, checklist, requireComplete = false } = req.body ?? {};
    if (!validDate(inspectionDate) || typeof notes !== 'string' || notes.length > 10000
      || !Number.isInteger(version) || version < 1 || typeof requireComplete !== 'boolean') {
      throw new HttpError(400, 'Check the date and notes before saving.');
    }
    const checkedChecklist = validateChecklist(checklist, requireComplete);
    const inspectionResult = calculateInspectionResult(checkedChecklist);
    const result = await pool.query(`UPDATE inspections SET inspection_date=$4, notes=$5,
      checklist=COALESCE($7::jsonb, checklist),
      failed_flag=CASE WHEN $7::jsonb IS NULL THEN failed_flag ELSE $8 END,
      version=version+1, updated_at=now() WHERE id=$1 AND inspector_org_id=$2
      AND inspector_username=$3 AND version=$6 AND status='draft' RETURNING *, inspection_date::text`,
      [req.params.id, req.inspector.orgId, req.inspector.username, inspectionDate, notes, version, checkedChecklist, inspectionResult.flagged]);
    if (!result.rowCount) throw new HttpError(409, 'This draft changed or is unavailable. Copy your unsaved notes, then close and reopen it.');
    res.json({ inspection: record(result.rows[0]), checklistValidated: requireComplete });
  });

  router.post('/:id/submit', async (req, res) => {
    const { inspectionDate, notes, checklist, version } = req.body ?? {};
    if (!validDate(inspectionDate) || typeof notes !== 'string' || notes.length > 10000
      || !Number.isInteger(version) || version < 1) {
      throw new HttpError(400, 'Check the inspection date and notes before submitting.');
    }
    const client = await pool.connect();
    let row, photoCount, alreadySubmitted = false;
    try {
      await client.query('BEGIN');
      const found = await client.query(`SELECT *, inspection_date::text FROM inspections
        WHERE id=$1 AND inspector_org_id=$2 AND inspector_username=$3 FOR UPDATE`,
      [req.params.id, req.inspector.orgId, req.inspector.username]);
      if (!found.rowCount) throw new HttpError(404, 'Inspection not found.');
      const current = found.rows[0];
      if (current.status === 'submitted') {
        const sameChecklist = await client.query('SELECT $1::jsonb = $2::jsonb AS same',
          [current.checklist, checklist]);
        if (current.version !== version + 1 || current.inspection_date !== inspectionDate
          || current.notes !== notes || !sameChecklist.rows[0].same) {
          throw new HttpError(409, 'This inspection has already been submitted. Reopen its saved record to review it.');
        }
        row = current;
        alreadySubmitted = true;
      } else {
        if (current.status !== 'draft' || current.version !== version) {
          throw new HttpError(409, 'This draft changed. Close and reopen it before submitting.');
        }
        const checkedChecklist = validateChecklist(checklist, true);
        const inspectionResult = calculateInspectionResult(checkedChecklist);
        if (inspectionResult.status === 'review') {
          const error = new HttpError(422, 'Resolve the checklist answers marked for review before submitting.');
          error.fields = { outcome: 'The functioning outcome conflicts with issue or verification answers. Resolve them or choose the appropriate outcome.' };
          throw error;
        }
        const updated = await client.query(`UPDATE inspections SET inspection_date=$2, notes=$3,
          checklist=$4::jsonb, failed_flag=$5, submitted_result=$6::jsonb,
          status='submitted', submitted_at=now(),
          version=version+1, updated_at=now()
          WHERE id=$1 RETURNING *, inspection_date::text`,
        [req.params.id, inspectionDate, notes, checkedChecklist, inspectionResult.flagged, inspectionResult]);
        row = updated.rows[0];
      }
      photoCount = (await client.query('SELECT count(*)::integer AS total FROM inspection_photos WHERE inspection_id=$1',
        [req.params.id])).rows[0].total;
      if (inspectionEmail && record(row).result.status === 'fail') {
        await client.query('INSERT INTO inspection_emails (inspection_id) VALUES ($1) ON CONFLICT DO NOTHING', [row.id]);
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally { client.release(); }
    const inspection = record(row);
    // The report is committed before contacting SMTP. A retry uses the saved report.
    const emailNotification = inspectionEmail ? await inspectionEmail.send(inspection) : { status: 'disabled' };
    res.status(alreadySubmitted ? 200 : 201).json({ inspection, photoCount, alreadySubmitted, emailNotification });
  });
  router.use('/:id/photos', photoRoutes(pool, photoStorageDir));
  return router;
}
