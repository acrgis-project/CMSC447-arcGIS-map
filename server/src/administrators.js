// The account panel manages admin access for people who have signed in to this app.
import { Router } from 'express';
import { requirePermission } from './access.js';
import { HttpError } from './errors.js';

export function administratorRoutes(pool, access, configuredAdmins) {
  const router = Router();
  router.use(access.authenticate, requirePermission('manageAdmins'));

  router.get('/', async (req, res) => {
    const { rows } = await pool.query(
      'SELECT username, is_admin FROM app_accounts WHERE org_id = $1 ORDER BY username', [req.inspector.orgId]);
    const admins = [...configuredAdmins].map(username => ({ username, configured: true }));
    const inspectors = [];
    for (const account of rows) {
      if (configuredAdmins.has(account.username)) continue;
      if (account.is_admin) admins.push({ username: account.username, configured: false });
      else inspectors.push(account.username);
    }
    res.json({ admins, inspectors });
  });

  router.put('/', async (req, res) => {
    const { username, isAdmin } = req.body ?? {};
    const actor = req.inspector;
    if (typeof username !== 'string' || !username.trim() || typeof isAdmin !== 'boolean') {
      throw new HttpError(400, 'Choose an account and a valid role.');
    }
    if (configuredAdmins.has(username)) throw new HttpError(409, 'This administrator is managed in the server configuration.');
    if (username === actor.username) throw new HttpError(409, 'Another administrator must change your access.');

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Lock both accounts in the same order. Two admins cannot revoke each other at the same time.
      const { rows } = await client.query(
        'SELECT username, is_admin FROM app_accounts WHERE org_id = $1 AND username = ANY($2) ORDER BY username FOR UPDATE',
        [actor.orgId, [actor.username, username]]);
      if (!configuredAdmins.has(actor.username) && !rows.some(row => row.username === actor.username && row.is_admin)) {
        throw new HttpError(403, 'Administrator access is required.');
      }
      if (!rows.some(row => row.username === username)) throw new HttpError(404, 'This account has not signed in to this app.');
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
