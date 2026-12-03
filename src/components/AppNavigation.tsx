// Main views share the header; switching views keeps the map and filters in memory.
export type AppView = 'map' | 'inspections' | 'reports' | 'admin';
export type NavigationProps = { view: AppView; onChange: (view: AppView) => void; showAdmin: boolean };

export default function AppNavigation({ view, onChange, showAdmin }: NavigationProps) {
  return <nav className="app-navigation" aria-label="Main views">
    <button type="button" aria-current={view === 'map' ? 'page' : undefined} aria-controls="map-workspace" onClick={() => onChange('map')}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16" /></svg>
      Map
    </button>
    <button type="button" aria-current={view === 'inspections' ? 'page' : undefined} aria-controls="inspection-workspace" onClick={() => onChange('inspections')}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 2h6v4H9zM8 11l2 2 5-5M8 17h8" /></svg>
      Inspections
    </button>
    {showAdmin && <button type="button" aria-current={view === 'admin' ? 'page' : undefined}
      aria-controls="admin-workspace" onClick={() => onChange('admin')}>Admin</button>}
    {showAdmin && <button type="button" aria-current={view === 'reports' ? 'page' : undefined} aria-controls="reports-workspace" onClick={() => onChange('reports')}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h8" /></svg>
      Reports
    </button>}
  </nav>;
}
