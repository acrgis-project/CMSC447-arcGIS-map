// List this inspector's completed reports for one verified GIS facility.
import { HttpError } from './errors.js';
import { calculateInspectionResult } from './inspection-results.js';

// Date inputs are calendar dates, not timestamps; reject impossible dates before SQL.
function validDate(value) {
  return value === '' || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && value >= '1900-01-01' && value <= '9999-12-31'
    && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value);
}

export function inspectionHistory(pool, arcgis) {
  return async (req, res) => {
    const { bmpId, sort = 'newest', page = '0', from = '', to = '', result: status = '', inspector = '' } = req.query;
    if (typeof bmpId !== 'string' || !bmpId.trim() || bmpId.length > 200
      || !['newest', 'oldest'].includes(sort) || typeof page !== 'string' || !/^\d{1,6}$/.test(page)) {
      throw new HttpError(400, 'Choose a facility, date order, and valid history page.');
    }
    if (!validDate(from) || !validDate(to) || (from && to && from > to)
      || !['', 'pass', 'fail', 'review', 'pending'].includes(status)
      || typeof inspector !== 'string' || inspector.length > 200) {
      throw new HttpError(400, 'Check the inspection date range, result, and inspector filters.');
    }
    const facility = await arcgis.facility(bmpId.trim(), req.arcgisToken);
    const direction = sort === 'oldest' ? 'ASC' : 'DESC';
    const offset = Number(page) * 25;
    const matches = [];
    let scanned = status ? 0 : offset;
    // Stored results filter in SQL. Older rows need the same fallback used by the report.
    // Read bounded batches until the requested page and one extra match are available.
    const batchSize = status ? 100 : 26;
    do {
      const result = await pool.query(`SELECT id, facility, inspector_username, inspector_name,
      inspection_date::text, submitted_at, submitted_result, checklist
      FROM inspections WHERE facility_source=$1 AND facility_id=$2 AND inspector_org_id=$3
      AND inspector_username=$4 AND status='submitted'
      AND ($5::date IS NULL OR inspection_date >= $5::date)
      AND ($6::date IS NULL OR inspection_date <= $6::date)
      AND ($7::text IS NULL OR inspector_username=$7)
      AND ($8::text IS NULL OR submitted_result->>'status'=$8 OR submitted_result IS NULL)
      ORDER BY inspection_date ${direction}, submitted_at ${direction} NULLS LAST, id ${direction}
      LIMIT $9 OFFSET $10`,
      [facility.source, facility.snapshot.bmpId, req.inspector.orgId, req.inspector.username,
        from || null, to || null, inspector || null, status || null, batchSize, scanned]);
      for (const row of result.rows) {
        const decision = row.submitted_result ?? calculateInspectionResult(row.checklist);
        if (!status || decision.status === status) matches.push({
          id: row.id, facility: row.facility,
          inspector: { username: row.inspector_username, name: row.inspector_name },
          inspectionDate: row.inspection_date, submittedAt: row.submitted_at, result: decision,
        });
      }
      scanned += result.rows.length;
      if (!status || result.rows.length < batchSize) break;
    } while (matches.length < offset + 26);
    const start = status ? offset : 0;
    res.json({ inspections: matches.slice(start, start + 25), hasMore: matches.length > start + 25 });
  };
}
