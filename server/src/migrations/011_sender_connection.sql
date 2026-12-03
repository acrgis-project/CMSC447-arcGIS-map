-- No row means this installation still uses its original mail configuration.
CREATE TABLE sender_connection (
  id integer PRIMARY KEY CHECK (id = 1),
  address text,
  credential bytea,
  verified_at timestamptz,
  CHECK ((address IS NULL) = (credential IS NULL))
);
