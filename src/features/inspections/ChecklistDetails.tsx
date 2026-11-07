// Render saved answers as text. Viewing a report must never edit its checklist.
import { checklistCatalog, type Checklist, type ChecklistAnswer } from './checklist';

const headerLabels: Record<string, string> = {
  inspectionType: 'Type of inspection', bmpCategory: 'BMP category', isPresent: 'Is BMP still present?',
  planNumber: 'Plan/BMP number', placedInService: 'Date placed into service',
  inspectorCredentials: 'Inspector credentials', photoNumbers: 'Site photo references',
  otherObservations: 'Other observations', referrals: 'Referrals', outcome: 'Verification outcome',
  maintenanceActions: 'Maintenance actions',
};
const answerLabels: Record<string, string> = {
  yes: 'Yes', no: 'No', unable: 'Unable to verify', first: 'First verification for permit cycle',
  reinspection: 'Re-inspection to confirm corrective actions', retrofit: 'Stormwater retrofit',
  new_lid: 'New LID practice', old_practice: 'Old stormwater practice', homeowner: 'Homeowner BMP',
  functioning: 'Functioning properly and as designed for pollutant removal',
  maintenance: 'Requires maintenance or rehabilitation', downgrade: 'Recommended pollutant-removal downgrade',
};
const sectionLabels: Record<string, string> = {
  components: 'Components present', componentOther: 'Other component', issuesObserved: 'Issues observed?',
  issues: 'Observed issues', issueOther: 'Other issue', observations: 'Observations', coveragePercent: 'Vegetation coverage (%)',
  runOnRatio: 'Run-on area ratio', runOnSurfaces: 'Run-on surface types',
};

export default function ChecklistDetails({ checklist }: { checklist: Checklist | null }) {
  if (!checklist) return <section><h3>Completed checklist</h3><p>No checklist was saved with this report.</p></section>;
  const template = checklist.version === checklistCatalog.version
    ? checklistCatalog.templates.find((item) => item.id === checklist.templateId) : undefined;
  function label(key: string): string {
    if (!template) return key;
    if (key.endsWith('.note')) return `${label(key.slice(0, -5))} — comment`;
    if (key.endsWith('.details')) return `${label(key.slice(0, -8))} — explanation`;
    if (headerLabels[key]) return headerLabels[key];
    const [, sectionId, field, verificationId] = key.split('.');
    const section = template.sections.find((item) => item.id === sectionId);
    return (field === 'v' ? section?.verifications?.find((item) => item.id === verificationId)?.label : sectionLabels[field]) ?? key;
  }
  function value(key: string, answer: ChecklistAnswer) {
    if (Array.isArray(answer)) return answer.length ? answer.join(', ') : 'None selected';
    if (answer === '') return 'Not recorded';
    // Translate only choice fields; never rewrite a user's free-text comment.
    const isChoice = ['inspectionType', 'bmpCategory', 'isPresent', 'outcome'].includes(key)
      || key.endsWith('.issuesObserved') || /^s\.[^.]+\.v\.[^.]+$/.test(key);
    return isChoice && template ? answerLabels[String(answer)] ?? String(answer) : String(answer);
  }
  const entries = Object.entries(checklist.answers);
  const groups = template ? [
    { title: 'Inspection information', entries: entries.filter(([key]) => !key.startsWith('s.')) },
    ...template.sections.map((section) => ({ title: section.title, entries: entries.filter(([key]) => key.startsWith(`s.${section.id}.`)) })),
    { title: 'Other saved answers', entries: entries.filter(([key]) => key.startsWith('s.') && !template.sections.some((section) => key.startsWith(`s.${section.id}.`))) },
  ] : [{ title: 'Saved answers', entries }];

  return <section className="report-checklist">
    <h3>Completed checklist</h3>
    <p>{template?.title ?? checklist.templateId}<br /><small>Saved version: {checklist.version}</small></p>
    {!template && <p role="note">This version's question labels are unavailable. The original answer keys and values are shown below.</p>}
    {!entries.length && <p>No checklist answers were recorded.</p>}
    {groups.filter((group) => group.entries.length).map((group) => <details key={group.title} open>
      <summary>{group.title}</summary>
      <dl>{group.entries.map(([key, answer]) => <div key={key} className={key.endsWith('.note') ? 'report-question-comment' : ''}>
        <dt>{label(key)}</dt><dd>{value(key, answer)}</dd>
      </div>)}</dl>
    </details>)}
  </section>;
}
