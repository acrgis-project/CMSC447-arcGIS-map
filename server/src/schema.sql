-- The facility snapshot preserves what GIS said when this inspection started.
CREATE TABLE IF NOT EXISTS inspections (
  id uuid PRIMARY KEY,
  facility_source text NOT NULL,
  facility_id text NOT NULL,
  facility_global_id text,
  facility jsonb NOT NULL,
  inspector_username text NOT NULL,
  inspector_org_id text NOT NULL,
  inspector_name text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),
  inspection_date date NOT NULL,
  notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 10000),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Reopening or retrying a start resumes this inspector's draft for the facility.
CREATE UNIQUE INDEX IF NOT EXISTS one_facility_draft_per_inspector
ON inspections (facility_source, facility_id, inspector_org_id, inspector_username)
WHERE status = 'draft';
