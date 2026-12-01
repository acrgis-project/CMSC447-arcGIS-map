-- A single configuration shared by this installation. Inspection data is untouched.
CREATE TABLE IF NOT EXISTS notification_settings (
  id integer PRIMARY KEY CHECK (id=1),
  sender_address text NOT NULL,
  recipient_address text NOT NULL,
  default_subject text NOT NULL,
  default_message text NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  updated_by text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
