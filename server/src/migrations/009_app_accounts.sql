-- Only accounts verified by ArcGIS appear in the admin picker.
CREATE TABLE app_accounts (
  org_id text NOT NULL,
  username text NOT NULL,
  is_admin boolean NOT NULL DEFAULT false,
  PRIMARY KEY (org_id, username)
);
