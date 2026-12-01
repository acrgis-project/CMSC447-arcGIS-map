-- Delivery state is separate from the completed inspection.
CREATE TABLE IF NOT EXISTS inspection_emails (
  inspection_id uuid PRIMARY KEY REFERENCES inspections(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  message_id text
);
