// Load the server-assigned role once signed in; refresh it when the app regains focus.
import { useEffect, useState } from 'react';
import { inspectionToken } from './arcgisToken';

export type AppSession = {
  username: string;
  name: string;
  role: 'inspector' | 'administrator';
  permissions: { manageOwnInspections: boolean; viewOwnReports: boolean;
    retryOwnNotifications: boolean; manageNotifications: boolean; sendTestEmail: boolean; manageAdmins: boolean; editFacilities: boolean };
};
export type SessionAccess = { user: AppSession | null; error: string; loading: boolean; retry: () => void };

export function useAppSession(signedIn: boolean): SessionAccess {
  const [user, setUser] = useState<AppSession | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!signedIn) { setUser(null); setError(''); return; }
    const controller = new AbortController();
    setError(''); setLoading(true);
    async function load() {
      try {
        const token = await inspectionToken();
        const response = await fetch('/api/session', { headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]) });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.user) throw new Error(result?.message || 'Could not load your app role.');
        if (!controller.signal.aborted) setUser(result.user);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setUser(null);
          setError(cause instanceof Error ? cause.message : 'Could not load your app role.');
        }
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [signedIn, attempt]);
  useEffect(() => {
    if (!signedIn) return;
    const refresh = () => setAttempt((value) => value + 1);
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [signedIn]);
  return { user: signedIn ? user : null, error: signedIn ? error : '', loading: signedIn && loading,
    retry: () => setAttempt((value) => value + 1) };
}
