// Branding and the two main views stay available on every screen size.
import AppNavigation, { type AppView } from './AppNavigation';

export default function AppHeader({ view, onChange }: { view: AppView; onChange: (view: AppView) => void }) {
  return (
    <header className="site-header">
      <img className="umbc-logo" src="/branding/umbc-logo-gold.png" alt="UMBC" />
      <div className="site-title">
        <p className="eyebrow">Campus facilities</p>
        <h1>Stormwater</h1>
      </div>
      <AppNavigation view={view} onChange={onChange} />
    </header>
  );
}
