-- Keep the address used for the attempt, even if an admin changes settings later.
ALTER TABLE inspection_emails ADD COLUMN IF NOT EXISTS recipient text;
ALTER TABLE inspection_emails ADD COLUMN IF NOT EXISTS last_attempt_at timestamptz;
ALTER TABLE inspection_emails ADD COLUMN IF NOT EXISTS delivery_mode text;
