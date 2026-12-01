// Reuse the current ArcGIS session. Never save its token in app storage.
import identityManager from '@arcgis/core/identity/IdentityManager.js';

export async function inspectionToken(): Promise<string> {
  try {
    const credential = await identityManager.checkSignInStatus('https://www.arcgis.com/sharing');
    return credential.token;
  } catch {
    throw new Error('Your ArcGIS session expired. Sign in again.');
  }
}
