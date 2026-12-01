// Each dashboard option opens the tool that owns that part of the app.
import { useState } from 'react';
import type { AppSession } from '../../auth/useAppSession';
import type { Facility } from '../../gis/facilities';
import FacilityManagement from '../facilities/FacilityManagement';
import AdminManager from '../accounts/AdminManager';
import SystemSettingsPanel from './SystemSettingsPanel';
import { checklistCatalog } from '../inspections/checklist';
import './dashboard.css';

type FacilityActions = { facility: Facility | null; onMap: () => void; onSaved: (updated: Facility) => void };

function InspectionConfiguration() {
  return <>
    <p>Active checklist version <strong>{checklistCatalog.version}</strong></p>
    <p>Review the sections inspectors see for each template. The project maintains these templates in <code>checklist-templates.json</code>.</p>
    {checklistCatalog.templates.map(template => <details key={template.id}>
      <summary>{template.title}</summary>
      <ul>{template.sections.map(section => <li key={section.id}>{section.title}</li>)}</ul>
    </details>)}
  </>;
}

export default function AdminDashboard({ user, facility, onMap, onSaved }: FacilityActions & { user: AppSession }) {
  const [section, setSection] = useState<'facilities' | 'inspections' | 'admins' | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const titles = { facilities: 'Facility management', inspections: 'Inspection configuration', admins: 'Manage admins' };
  const descriptions = {
    facilities: 'Edit facility information, status and document links.',
    inspections: 'Review active checklist templates and sections.',
    admins: 'Grant or remove administrator access for teammates.',
  };

  return <main className="admin-workspace" id="admin-workspace" aria-label="Administration">
    <div className="admin-inner">
      <h2>Admin dashboard</h2>
      <nav className="admin-options" aria-label="System management">
        {(['facilities', 'inspections', 'admins'] as const).map(key =>
          (key !== 'admins' || user.permissions.manageAdmins) && <button key={key} type="button"
            aria-expanded={section === key} onClick={() => setSection(section === key ? null : key)}>
            <strong>{titles[key]}</strong><span>{descriptions[key]}</span>
          </button>)}
        {user.permissions.manageNotifications && <button type="button" aria-haspopup="dialog" onClick={() => setSettingsOpen(true)}>
          <strong>System settings</strong><span>Set the email recipient, failure notification template, and inspection report wording.</span>
        </button>}
      </nav>
      {section && <section className="panel admin-detail" aria-label={titles[section]}>
        <h3>{titles[section]}</h3>
        {section === 'facilities' && <FacilityManagement facility={facility} onMap={onMap}
          onSaved={user.permissions.editFacilities ? onSaved : undefined} />}
        {section === 'inspections' && <InspectionConfiguration />}
        {section === 'admins' && user.permissions.manageAdmins && <AdminManager currentUser={user.username} />}
      </section>}
      {settingsOpen && user.permissions.manageNotifications && <SystemSettingsPanel onClose={() => setSettingsOpen(false)} />}
    </div>
  </main>;
}
