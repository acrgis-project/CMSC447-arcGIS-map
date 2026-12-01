// Pick a verified teammate to promote or remove admin access from the list.
import { useEffect, useState } from 'react';
import { loadDirectory, setAdministrator, type AdminDirectory } from './adminApi';

export default function AdminManager({ currentUser }: { currentUser: string }) {
  const [directory, setDirectory] = useState<AdminDirectory | null>(null);
  const [selected, setSelected] = useState('');
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Read the latest list when the panel opens and after each change.
  useEffect(() => {
    const controller = new AbortController();
    loadDirectory(controller.signal).then(setDirectory).catch(cause => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not load accounts.');
    });
    return () => controller.abort();
  }, [revision]);

  function refresh() {
    setError('');
    setSelected('');
    setDirectory(null);
    setRevision(value => value + 1);
  }

  async function changeRole(username: string, isAdmin: boolean) {
    if (!isAdmin && !window.confirm(`Remove administrator access for ${username}?`)) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await setAdministrator(username, isAdmin);
      setMessage(`${username} is now an ${isAdmin ? 'administrator' : 'inspector'}.`);
      refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this account.');
    } finally {
      setSaving(false);
    }
  }

  return <section className="admin-manager" aria-label="Manage administrators">
    <h3>Administrators</h3>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {!directory && !error && <p>Loading accounts…</p>}
    {directory && <>
      <ul>{directory.admins.map(({ username, configured }) => <li key={username}>
        <strong>{username}</strong>
        {configured ? <small>Managed in .env</small>
          : username === currentUser ? <small>Your account</small>
          : <button type="button" disabled={saving} aria-label={`Remove admin access for ${username}`}
              onClick={() => void changeRole(username, false)}>Remove</button>}
      </li>)}</ul>
      {directory.inspectors.length > 0 ? <form onSubmit={event => {
        event.preventDefault();
        if (selected) void changeRole(selected, true);
      }}>
        <label htmlFor="admin-account">Inspector to promote</label>
        <select id="admin-account" required disabled={saving} value={selected} onChange={event => setSelected(event.target.value)}>
          <option value="">Choose a username</option>
          {directory.inspectors.map(username => <option key={username}>{username}</option>)}
        </select>
        <button disabled={!selected || saving}>Add admin</button>
      </form> : <p>No inspectors available to promote.</p>}
      <p>Teammates appear after they open the app and sign in on this server.</p>
    </>}
    <button type="button" className="text-button" disabled={saving || (!directory && !error)} onClick={refresh}>Refresh list</button>
  </section>;
}
