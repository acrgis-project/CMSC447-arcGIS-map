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
      <ul>{directory.admins.map(({ username }) => <li key={username}>
        <strong>{username}</strong>
        {username === currentUser ? <small>Your account</small>
          : <button type="button" disabled={saving} aria-label={`Remove admin access for ${username}`}
              onClick={() => void changeRole(username, false)}>Remove</button>}
      </li>)}</ul>
      <form onSubmit={event => {
        event.preventDefault();
        if (selected.trim()) void changeRole(selected.trim(), true);
      }}>
        <label htmlFor="admin-account">UMBC ArcGIS username</label>
        <input id="admin-account" list="known-inspectors" required maxLength={128} disabled={saving}
          autoCapitalize="none" spellCheck={false} value={selected} onChange={event => setSelected(event.target.value)} />
        <datalist id="known-inspectors">{directory.inspectors.map(username => <option key={username} value={username} />)}</datalist>
        <button disabled={!selected.trim() || saving}>Add admin</button>
      </form>
      <p>Enter a UMBC ArcGIS username or choose a previous inspector. They can use admin tools on their next sign-in.</p>
    </>}
    <button type="button" className="text-button" disabled={saving || (!directory && !error)} onClick={refresh}>Refresh list</button>
  </section>;
}
