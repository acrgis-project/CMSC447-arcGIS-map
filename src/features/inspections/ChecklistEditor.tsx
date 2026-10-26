import { checklistCatalog, newChecklist, type Checklist, type ChecklistAnswer } from './checklist';
import './checklist.css';

type Props = {
  checklist: Checklist | null;
  onChange: (checklist: Checklist) => void;
  errors: Record<string, string>;
  disabled: boolean;
};

const yesNoUnable = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'unable', label: 'Unable to verify' },
];
const outcomes = [
  { value: 'functioning', label: 'BMP is functioning properly and as designed for pollutant removal.' },
  { value: 'maintenance', label: 'BMP requires corrective or preventative maintenance or rehabilitation.' },
  { value: 'downgrade', label: 'BMP recommended to be downgraded for pollutant removal.' },
];

export default function ChecklistEditor({ checklist, onChange, errors, disabled }: Props) {
  const template = checklistCatalog.templates.find((item) => item.id === checklist?.templateId);
  const answers = checklist?.answers ?? {};
  const answer = (key: string) => answers[key];
  const string = (key: string) => typeof answer(key) === 'string' ? answer(key) as string : '';
  const selected = (key: string) => Array.isArray(answer(key)) ? answer(key) as string[] : [];

  //adds the checklist and notifies the parent inspection form whenever an answer changes
  function set(key: string, value: ChecklistAnswer, clear: string[] = []) {
    if (!checklist) return;
    const next = { ...answers, [key]: value };
    for (const other of clear) delete next[other];
    onChange({ ...checklist, answers: next });
  }

  function questionNote(key: string) {
  return (
    <label
      className="checklist-text"
      htmlFor={`checklist-${key}-note`}
    >
      Additional notes (optional)
      <textarea
        id={`checklist-${key}-note`}
        rows={2}
        maxLength={2000}
        value={string(`${key}.note`)}
        disabled={disabled}
        placeholder="Add comments about this question..."
        onChange={(event) =>
          set(`${key}.note`, event.target.value)
        }
      />
      {errors[`${key}.note`] && (
        <span className="checklist-error">
          {errors[`${key}.note`]}
        </span>
      )}
    </label>
  );
}
  //generates checklists yes/no questions
  function choice(key: string, label: string, options: { value: string; label: string }[], required = false,
    clear: string[] = []) {
    return <fieldset className="checklist-question" aria-invalid={Boolean(errors[key])}>
      <legend>{label}{required && <span className="required-mark"> Required</span>}</legend>
      <div className="checklist-choices">
        {options.map((option) => <label key={option.value}>
          <input type="radio" name={key} value={option.value} checked={string(key) === option.value}
            disabled={disabled} onChange={() => set(key, option.value, clear)} />{option.label}
        </label>)}
      </div>
      {errors[key] && (
        <p className="checklist-error">
          {errors[key]}
        </p>
      )}

      {questionNote(key)}
    </fieldset>;
  }

  function multi(key: string, label: string, options: string[], required = false) {
    return <fieldset className="checklist-question" aria-invalid={Boolean(errors[key])}>
      <legend>{label}{required && <span className="required-mark"> Required</span>}</legend>
      <div className="checklist-choices checklist-multi">
        {options.map((option) => <label key={option}>
          <input type="checkbox" checked={selected(key).includes(option)} disabled={disabled}
            onChange={(event) => {
              let next = event.target.checked
                ? [...selected(key).filter((item) => item !== 'None'), option]
                : selected(key).filter((item) => item !== option);
              if (option === 'None' && event.target.checked) next = ['None'];
              set(key, next, option === 'None' ? [`${key.slice(0, -'components'.length)}componentOther`] : []);
            }} />{option}
        </label>)}
      </div>
      {errors[key] && <p className="checklist-error">{errors[key]}</p>}
      {questionNote(key)}
    </fieldset>;
  }

  function field(key: string, label: string, multiline = false, required = false, maxLength = 2000) {
    return <label className="checklist-text" htmlFor={`checklist-${key}`}>
      {label}{required && <span className="required-mark"> Required</span>}
      {multiline
        ? <textarea id={`checklist-${key}`} rows={3} maxLength={maxLength} value={string(key)} disabled={disabled}
            onChange={(event) => set(key, event.target.value)} />
        : <input id={`checklist-${key}`} type="text" maxLength={maxLength} value={string(key)} disabled={disabled}
            onChange={(event) => set(key, event.target.value)} />}
      {errors[key] && <span className="checklist-error">{errors[key]}</span>}
    </label>;
  }

  return <section className="checklist-editor" aria-labelledby="checklist-title">
    <h3 id="checklist-title">CBLP verification checklist</h3>
    <p className="inspection-note">Choose the PDF form that applies to this facility. If none fits, leave it unselected and save the draft. The inspection result updates when checklist answers are saved.</p>
    <label className="checklist-text" htmlFor="checklist-template">Checklist family <span className="required-mark">Required</span>
      <select id="checklist-template" value={checklist?.templateId ?? ''} disabled={disabled}
        onChange={(event) => {
          const id = event.target.value;
          if (!id) return;
          if (checklist && checklist.templateId !== id && Object.keys(checklist.answers).length
            && !window.confirm('Switching checklists clears the answers already entered. Continue?')) return;
          onChange(newChecklist(id));
        }}>
        <option value="">Choose a checklist</option>
        {checklistCatalog.templates.map((item) => <option key={item.id} value={item.id}>{item.title} (PDF pages {item.pages})</option>)}
      </select>
      {errors.templateId && <span className="checklist-error">{errors.templateId}</span>}
    </label>
    {checklist && !template && <p role="alert">This checklist version is no longer available. Contact the project administrator before editing it.</p>}
    {template && checklist?.version !== checklistCatalog.version && <p role="alert">This draft uses an older checklist version. Contact the project administrator before editing it.</p>}
    {template && checklist?.version === checklistCatalog.version && <>
      <div className="checklist-section">
        <h4>Inspection header</h4>
        {choice('inspectionType', 'Type of inspection', [
          { value: 'first', label: 'Verification 1st inspection for permit cycle' },
          { value: 'reinspection', label: 'Verification re-inspection to confirm corrective actions' },
        ], true)}
        {choice('bmpCategory', 'BMP type on the CBLP form', [
          { value: 'retrofit', label: 'Stormwater retrofit' },
          { value: 'new_lid', label: 'New LID practice' },
          { value: 'old_practice', label: 'Old stormwater practice' },
          { value: 'homeowner', label: 'Homeowner BMP' },
        ], true)}
        {choice('isPresent', 'Is BMP still present?', yesNoUnable.slice(0, 2), true)}
        <div className="checklist-pair">
          {field('planNumber', 'Plan/BMP number, if applicable', false, false, 200)}
          <label className="checklist-text" htmlFor="checklist-placedInService">Date BMP placed into service
            <input id="checklist-placedInService" type="date" value={string('placedInService')} disabled={disabled}
              onChange={(event) => set('placedInService', event.target.value)} />
            {errors.placedInService && <span className="checklist-error">{errors.placedInService}</span>}
          </label>
          {field('inspectorCredentials', 'Inspector credentials', false, false, 300)}
          {field('photoNumbers', 'Photo numbers taken at site', false, false, 500)}
        </div>
      </div>

      {template.sections.map((section, index) => {
        const prefix = `s.${section.id}`;
        return <section className="checklist-section" key={section.id} aria-labelledby={`checklist-section-${section.id}`}>
          <h4 id={`checklist-section-${section.id}`}>{index + 1}. {section.title}</h4>
          {section.components && multi(`${prefix}.components`, 'Components present', section.components)}
          {section.components && selected(`${prefix}.components`).includes('Other')
            && field(`${prefix}.componentOther`, 'Describe other component', false, true, 500)}
          {section.issues && choice(`${prefix}.issuesObserved`, 'Were any of the listed issues observed?', yesNoUnable, true,
            [`${prefix}.issues`, `${prefix}.issueOther`])}
          {section.issues && string(`${prefix}.issuesObserved`) === 'yes'
            && multi(`${prefix}.issues`, 'Issues observed', section.issues, true)}
          {section.issues && selected(`${prefix}.issues`).includes('Other')
            && field(`${prefix}.issueOther`, 'Describe other issue', false, true, 500)}
          {section.coveragePercent && <label className="checklist-text" htmlFor={`checklist-${prefix}-coverage`}>
            Vegetation coverage (%)
            <input id={`checklist-${prefix}-coverage`} type="number" min="0" max="100" step="any"
              value={answer(`${prefix}.coveragePercent`) ?? ''} disabled={disabled}
              onChange={(event) => set(`${prefix}.coveragePercent`, event.target.value === '' ? '' : Number(event.target.value))} />
            {errors[`${prefix}.coveragePercent`] && <span className="checklist-error">{errors[`${prefix}.coveragePercent`]}</span>}
          </label>}
          {section.runOnSurfaces && multi(`${prefix}.runOnSurfaces`, 'Run-on surface types', section.runOnSurfaces)}
          {section.runOnRatio && field(`${prefix}.runOnRatio`, 'Approximate ratio of run-on area to permeable area', false, false, 100)}
          {field(`${prefix}.observations`, 'Observations', true,
            string(`${prefix}.issuesObserved`) === 'unable')}
          {section.verifications?.map((verification) => {
            const key = `${prefix}.v.${verification.id}`;
            return <div className="checklist-verification" key={key}>
              <p className="eyebrow">Verification from shaded PDF cell</p>
              {choice(key, verification.label, yesNoUnable, true, [`${key}.details`])}
              {['no', 'unable'].includes(string(key))
                && field(`${key}.details`, verification.detail, true, true)}
            </div>;
          })}
        </section>;
      })}

      <div className="checklist-section">
        <h4>Other observations and referrals</h4>
        {field('otherObservations', 'Other observations', true)}
        {field('referrals', 'Issues to refer to higher authority', true)}
      </div>
      <div className="checklist-section">
        <h4>Final verification</h4>
        {choice('outcome', 'Choose the CBLP verification outcome', outcomes, true, ['maintenanceActions'])}
        {string('outcome') === 'maintenance'
          && field('maintenanceActions', 'Actions to be completed within one year', true, true)}
      </div>
    </>}
  </section>;
}
