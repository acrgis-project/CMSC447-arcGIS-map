// App roles are assigned by the server after ArcGIS verifies the organization account.
import { HttpError } from './errors.js';

export const rolePermissions = Object.freeze({
  inspector: Object.freeze({ manageOwnInspections: true, viewOwnReports: true,
    retryOwnNotifications: true, manageNotifications: false, sendTestEmail: false, manageAdmins: false, editFacilities: false }),
  administrator: Object.freeze({ manageOwnInspections: true, viewOwnReports: true,
    retryOwnNotifications: true, manageNotifications: true, sendTestEmail: true, manageAdmins: true, editFacilities: true }),
});

export function createAccess(arcgis, pool, configuredAdmins) {
  async function authenticate(req, res, next) {
    const token = req.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
    if (!token) throw new HttpError(401, 'Sign in with your UMBC ArcGIS account.');
    const inspector = await arcgis.inspector(token);
    const isAdmin = configuredAdmins.has(inspector.username) || (await pool.query(
      'SELECT is_admin FROM app_accounts WHERE org_id = $1 AND username = $2',
      [inspector.orgId, inspector.username]
    )).rows[0]?.is_admin;
    const role = isAdmin ? 'administrator' : 'inspector';
    req.arcgisToken = token;
    req.inspector = inspector;
    req.appUser = { username: inspector.username, name: inspector.name || inspector.username,
      role, permissions: rolePermissions[role] };
    res.set('Cache-Control', 'no-store');
    next();
  }
  return { authenticate };
}

export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.appUser?.permissions[permission]) throw new HttpError(403, 'This feature requires an administrator account.');
    next();
  };
}
