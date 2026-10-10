// The shared header uses UMBC's official logo on a black background.
export default function AppHeader() {
  return (
    <header className="site-header">
      <img className="umbc-logo" src="/branding/umbc-logo-gold.png" alt="UMBC" />
      <div className="site-title">
        <p className="eyebrow">Campus facilities</p>
        <h1>Stormwater map</h1>
      </div>
      <span className="header-caption">University of Maryland, Baltimore County</span>
    </header>
  );
}
