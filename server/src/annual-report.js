// Annual reporting uses saved inspection snapshots; no ArcGIS facility lookup is needed.
import { HttpError } from './errors.js';
import { calculateInspectionResult } from './inspection-results.js';

const statuses = ['pass', 'fail', 'review', 'pending'];
const countStatuses = () => Object.fromEntries(statuses.map((status) => [status, 0]));

export function buildAnnualReport(year, rows) {
  const counts = countStatuses();
  const byFacility = new Map();
  for (const row of rows) {
    const result = row.submitted_result ?? calculateInspectionResult(row.checklist);
    const status = statuses.includes(result?.status) ? result.status : 'pending';
    counts[status]++;
    const key = `${row.facility_source}::${row.facility_id}`;
    if (!byFacility.has(key)) {
      byFacility.set(key, {
        bmpId: row.facility_id,
        name: row.facility?.bmpName || row.facility_id,
        type: row.facility?.type || 'Not recorded',
        location: row.facility?.location || 'Not recorded',
        counts: countStatuses(), inspections: [],
      });
    }
    const facility = byFacility.get(key);
    facility.counts[status]++;
    facility.inspections.push({
      id: row.id, inspectionDate: row.inspection_date, submittedAt: row.submitted_at,
      inspector: row.inspector_name, status, reasons: result?.reasons ?? [],
      notes: row.notes || '',
      maintenanceActions: row.checklist?.answers?.maintenanceActions || '',
    });
  }
  const facilities = [...byFacility.values()].sort((a, b) =>
    a.name.localeCompare(b.name) || a.bmpId.localeCompare(b.bmpId));
  for (const facility of facilities) {
    facility.inspections.sort((a, b) => b.inspectionDate.localeCompare(a.inspectionDate)
      || String(b.submittedAt ?? '').localeCompare(String(a.submittedAt ?? '')) || b.id.localeCompare(a.id));
  }
  const failed = facilities.flatMap((facility) => facility.inspections
    .filter((inspection) => inspection.status === 'fail').map((inspection) => ({
      ...inspection, bmpId: facility.bmpId, facilityName: facility.name,
    }))).sort((a, b) => b.inspectionDate.localeCompare(a.inspectionDate));
  const total = rows.length;
  return {
    year, generatedAt: new Date().toISOString(),
    summary: {
      facilities: facilities.length, total, ...counts,
      passRate: total ? Math.round((counts.pass / total) * 1000) / 10 : 0,
    },
    facilities, failed,
  };
}

export function annualReport(pool) {
  return async (req, res) => {
    const { year } = req.query;
    if (typeof year !== 'string' || !/^(19|20|21)\d{2}$/.test(year)) {
      throw new HttpError(400, 'Select a valid reporting year (1900–2199).');
    }
    // Dates refer to the inspection visit, not the subsequent submission date.
    // Every inspector in the authenticated ArcGIS organization is included.
    const result = await pool.query(`SELECT id, facility_source, facility_id, facility,
       inspector_name, inspection_date::text AS inspection_date, submitted_at,
       submitted_result, checklist, notes
       FROM inspections
       WHERE inspector_org_id=$1 AND status='submitted'
       AND inspection_date >= $2::date AND inspection_date < $3::date
       ORDER BY inspection_date DESC, submitted_at DESC NULLS LAST, id DESC
       LIMIT 10001`,
      [req.inspector.orgId, `${year}-01-01`, `${Number(year) + 1}-01-01`]);
    if (result.rows.length > 10000) {
      throw new HttpError(413, 'More than 10,000 inspections match this year. Contact the project team for a larger export.');
    }
    res.json(buildAnnualReport(Number(year), result.rows));
  };
}
