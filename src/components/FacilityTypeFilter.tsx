// This panel filters the visible BMP facilities by their GIS type.
type Props = {
  types: string[];
  selectedType: string;
  error: string | null;
  disabled: boolean;
  onChange: (type: string) => void;
};

export default function FacilityTypeFilter({ types, selectedType, error, disabled, onChange }: Props) {
  return (
    <div className="type-filter">
      <label className="control-label" htmlFor="facility-type">Facility type</label>
      <select
        id="facility-type"
        value={selectedType}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled || types.length === 0}
      >
        <option value="">All facility types</option>
        {types.map((type) => <option key={type} value={type}>{type}</option>)}
      </select>
      {!disabled && types.length === 0 && !error && <p className="control-hint" role="status">Loading facility types…</p>}
      {error && <p className="control-hint error-message" role="status">{error}</p>}
    </div>
  );
}
