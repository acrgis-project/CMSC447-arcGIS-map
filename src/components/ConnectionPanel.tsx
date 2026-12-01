// This panel explains the current ArcGIS connection state.
import type { MapConnection } from "../hooks/useStormwaterMap";
import type { SessionAccess } from '../auth/useAppSession';
import AdminManager from '../features/accounts/AdminManager';
import { useState } from 'react';

type Props = {
  connection: MapConnection;
  onSignIn: () => void;
  onSignOut: () => void;
  access: SessionAccess;
};

export default function ConnectionPanel({ connection, onSignIn, onSignOut, access }: Props) {
  const [manageOpen, setManageOpen] = useState(false);
  return (
    <section className="panel connection-panel" aria-live="polite">
      <p className="eyebrow">GIS connection</p>
      {connection.state === "unconfigured" && (
        <>
          <h2>Layer not connected</h2>
          <p>Add the published BMP layer URL to <code>VITE_ARCGIS_LAYER_URL</code> in <code>.env</code>, then restart the app.</p>
        </>
      )}
      {connection.state === "auth-unconfigured" && (
        <>
          <h2>ArcGIS sign-in setup needed</h2>
          <p>Add the ArcGIS OAuth client ID to <code>VITE_ARCGIS_CLIENT_ID</code> in <code>.env</code>.</p>
        </>
      )}
      {connection.state === "signed-out" && (
        <>
          <h2>Sign in to view facilities</h2>
          <p>Use an ArcGIS account that can open the stormwater service.</p>
          <button type="button" onClick={onSignIn}>Sign in with ArcGIS</button>
        </>
      )}
      {connection.state === "loading" && <p>Checking ArcGIS sign-in and map layers...</p>}
      {connection.state === "connected" && (
        <>
          <div className="connection-summary"><span className="connection-dot" aria-hidden="true" />Map connected</div>
          <p>{connection.count} BMP facilities available.</p>
          {access.loading && <p>Loading account and permissions...</p>}
          {access.user && <dl>
            <dt>Signed in as</dt><dd>{access.user.name} ({access.user.username})</dd>
            <dt>App role</dt><dd>{access.user.role === 'administrator' ? 'Administrator' : 'Inspector'}</dd>
          </dl>}
          {access.user?.permissions.manageAdmins && <div>
            <button type="button" aria-expanded={manageOpen} onClick={() => setManageOpen(!manageOpen)}>Manage admins</button>
            {manageOpen && <AdminManager key={access.user.username} currentUser={access.user.username} />}
          </div>}
          {access.error && <div role="alert"><p>{access.error}</p>
            <button type="button" onClick={access.retry}>Retry account</button></div>}
          <button type="button" className="text-button" onClick={onSignOut}>Sign out</button>
        </>
      )}
      {connection.state === "error" && (
        <>
          <h2>Connection needs attention</h2>
          <p role="alert">{connection.message}</p>
          <button type="button" onClick={() => window.location.reload()}>Retry connection</button>
          <button type="button" className="text-button" onClick={onSignOut}>Clear app sign-in</button>
        </>
      )}
    </section>
  );
}
