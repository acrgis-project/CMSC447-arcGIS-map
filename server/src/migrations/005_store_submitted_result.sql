-- Freeze the decision that was shown when the inspection was submitted.
ALTER TABLE inspections ADD COLUMN IF NOT EXISTS submitted_result jsonb;
