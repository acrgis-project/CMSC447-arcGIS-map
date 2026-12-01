// Keep branding and the available workspaces together on every screen size.
import AppNavigation, { type NavigationProps } from './AppNavigation';

export default function AppHeader(props: NavigationProps) {
  return (
    <header className="site-header">
      <img className="umbc-logo" src="/branding/umbc-logo-gold.png" alt="UMBC" />
      <div className="site-title">
        <p className="eyebrow">Campus facilities</p>
        <h1>Stormwater</h1>
      </div>
      <AppNavigation {...props} />
    </header>
  );
}
