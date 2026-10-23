ALTER TABLE inspections ADD COLUMN IF NOT EXISTS submitted_at timestamptz;

UPDATE inspections SET submitted_at = updated_at
WHERE status = 'submitted' AND submitted_at IS NULL;

CREATE INDEX IF NOT EXISTS latest_submitted_inspection_by_facility
ON inspections (inspector_org_id, facility_source, facility_id, inspection_date DESC, submitted_at DESC, id DESC)
WHERE status = 'submitted';
