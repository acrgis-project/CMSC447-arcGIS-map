ALTER TABLE inspections ADD COLUMN IF NOT EXISTS failed_flag boolean NOT NULL DEFAULT false;

-- Existing drafts with explicit adverse outcomes remain easy to find after migration.
UPDATE inspections SET failed_flag = COALESCE(
  (checklist->'answers'->>'isPresent' = 'no'
    OR checklist->'answers'->>'outcome' IN ('maintenance', 'downgrade')), false)
WHERE checklist IS NOT NULL;

CREATE INDEX IF NOT EXISTS failed_inspection_drafts
ON inspections (updated_at DESC) WHERE failed_flag;
