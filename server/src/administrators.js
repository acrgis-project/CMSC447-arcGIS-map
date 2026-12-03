// The account panel manages admin access for people who have signed in to this app.
import { Router } from 'express';
import { requirePermission } from './access.js';
import { HttpError } from './errors.js';

export function administratorRoutes(pool, access, arcgis) {
  const router = Router();
  router.use(access.authenticate, requirePermission('manageAdmins'));

  router.get('/', async (req, res) => {
    const { rows } = await pool.query(
      'SELECT username, is_admin FROM app_accounts WHERE org_id = $1 ORDER BY username', [req.inspector.orgId]);
    const admins = rows.filter(row => row.is_admin).map(({ username }) => ({ username }));
    const inspectors = rows.filter(row => !row.is_admin).map(row => row.username);
    res.json({ admins, inspectors });
  });

  router.put('/', async (req, res) => {
    let { username, isAdmin } = req.body ?? {};
    const actor = req.inspector;
    if (typeof username !== 'string' || !username.trim() || username.length > 128 || typeof isAdmin !== 'boolean') {
      throw new HttpError(400, 'Choose an account and a valid role.');
    }
    username = username.trim();
    if (isAdmin) {
      const known = await pool.query('SELECT 1 FROM app_accounts WHERE org_id=$1 AND username=$2', [actor.orgId, username]);
      if (!known.rowCount) username = await arcgis.memberUsername(username, req.arcgisToken);
    }
    if (username === actor.username) throw new HttpError(409, 'Another administrator must change your access.');

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Lock both accounts in the same order. Two admins cannot revoke each other at the same time.
      const { rows } = await client.query(
        'SELECT username, is_admin FROM app_accounts WHERE org_id = $1 AND username = ANY($2) ORDER BY username FOR UPDATE',
        [actor.orgId, [actor.username, username]]);
      if (!rows.some(row => row.username === actor.username && row.is_admin)) {
        throw new HttpError(403, 'Administrator access is required.');
      }
      if (isAdmin) {
        await client.query('INSERT INTO app_accounts (org_id, username) VALUES ($1,$2) ON CONFLICT DO NOTHING',
          [actor.orgId, username]);
      } else if (!rows.some(row => row.username === username)) throw new HttpError(404, 'This account has not signed in to this app.');
      await client.query('UPDATE app_accounts SET is_admin = $3 WHERE org_id = $1 AND username = $2',
        [actor.orgId, username, isAdmin]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    res.sendStatus(204);
  });
  return router;
}
