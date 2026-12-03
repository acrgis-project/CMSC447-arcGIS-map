INSERT INTO app_accounts (org_id, username, is_admin)
SELECT DISTINCT current_setting('stormwater.org'), trim(name), true
FROM unnest(string_to_array(current_setting('stormwater.legacy_admins'), ',')) AS name
WHERE trim(name) <> '' AND current_setting('stormwater.org') <> ''
ON CONFLICT (org_id, username) DO UPDATE SET is_admin = true;
