// Inspections get their own workspace; the map only supplies the selected facility.
import { hasFacilityId, type Facility } from '../../gis/facilities';
import InspectionHistory from './InspectionHistory';
import { useState } from 'react';
import SystemSettingsPanel from '../admin/SystemSettingsPanel';
import './inspections-page.css';

type Props = {
  facility: Facility | null;
  active: boolean;
  canStart: boolean;
  canManageNotifications: boolean;
  refresh: number;
  onMap: () => void;
  onStart: (facility: Facility) => void;
};

export default function InspectionsPage({ facility, active, canStart, canManageNotifications, refresh, onMap, onStart }: Props) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  return <main id="inspection-workspace" className="inspections-page" hidden={!active} aria-labelledby="inspections-title">
    <div className="inspections-page-inner">
      <header className="inspections-page-heading">
        <div><p className="eyebrow">Facility records</p><h2 id="inspections-title">Inspections</h2>
          <p>Review visits, check results, and keep track of follow-up work.</p></div>
        <div className="inspections-page-actions">
          {canManageNotifications && <button type="button" className="text-button" onClick={() => setSettingsOpen(true)}>System settings</button>}
          <button type="button" className="text-button" onClick={onMap}>{facility ? 'Change facility on map' : 'Choose facility on map'}</button>
          {facility && <button type="button" disabled={!canStart || !hasFacilityId(facility)} onClick={() => onStart(facility)}>Start inspection</button>}
        </div>
      </header>
      <InspectionHistory key={facility?.bmpId ?? 'no-facility'} facility={facility} active={active} refresh={refresh} />
      {settingsOpen && canManageNotifications && <SystemSettingsPanel onClose={() => setSettingsOpen(false)} />}
    </div>
  </main>;
}
