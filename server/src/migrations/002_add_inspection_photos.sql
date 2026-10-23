CREATE TABLE IF NOT EXISTS inspection_photos (
  id uuid PRIMARY KEY,
  inspection_id uuid NOT NULL REFERENCES inspections(id) ON DELETE CASCADE,
  storage_key text NOT NULL UNIQUE,
  original_name text NOT NULL,
  content_type text NOT NULL,
  byte_size integer NOT NULL CHECK (byte_size > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS inspection_photos_by_inspection
ON inspection_photos (inspection_id, created_at, id);
