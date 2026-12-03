// First installation only. Later grants go through Manage admins.
import pg from 'pg';

const pool = new pg.Pool();
const client = await pool.connect();
try {
  const username = process.argv[2]?.trim();
  if (!username) throw new Error('Pass the exact username of a teammate who has signed in.');
  await client.query('BEGIN');
  await client.query('LOCK TABLE app_accounts IN SHARE ROW EXCLUSIVE MODE');
  const result = await client.query(`UPDATE app_accounts SET is_admin=true WHERE org_id=$1 AND username=$2
    AND NOT EXISTS (SELECT 1 FROM app_accounts WHERE org_id=$1 AND is_admin)`, [process.env.ARCGIS_ORG_ID, username]);
  if (!result.rowCount) throw new Error('Check that the account has signed in and this organization has no administrators.');
  await client.query('COMMIT');
  console.log('First administrator assigned.');
} catch (error) {
  await client.query('ROLLBACK');
  console.error(error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
