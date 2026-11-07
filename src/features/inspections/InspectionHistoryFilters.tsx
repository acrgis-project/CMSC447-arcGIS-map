// Keep filter inputs here. Apply sends one set of values to the history list.
import { useEffect, useState } from 'react';
import type { HistoryFilters } from './inspectionHistoryApi';

type Props = {
  filters: HistoryFilters;
  inspectors: { username: string; name: string }[];
  onApply: (filters: HistoryFilters) => void;
  onClear: () => void;
};

export default function InspectionHistoryFilters({ filters, inspectors, onApply, onClear }: Props) {
  const [draft, setDraft] = useState(filters);
  // Desktop starts expanded. Smaller screens can open filters when they need them.
  const [expanded, setExpanded] = useState(() => window.matchMedia('(min-width: 1000px)').matches);
  useEffect(() => { setDraft(filters); }, [filters]);
  const invalidRange = !!draft.from && !!draft.to && draft.from > draft.to;
  const activeCount = Object.values(filters).filter(Boolean).length;

  return <details className="history-filters" open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}>
    <summary>Filter inspections{activeCount > 0 ? ` (${activeCount} active)` : ''}</summary>
    <form onSubmit={(event) => { event.preventDefault(); if (!invalidRange) onApply(draft); }}>
      <p className="inspection-note">Use the inspection date. Both dates are included.</p>
      <div className="history-date-range">
        <label className="history-control">From
          <input type="date" min="1900-01-01" max="9999-12-31" value={draft.from}
            onChange={(event) => setDraft({ ...draft, from: event.target.value })} />
        </label>
        <label className="history-control">To
          <input type="date" min="1900-01-01" max="9999-12-31" value={draft.to}
            onChange={(event) => setDraft({ ...draft, to: event.target.value })} />
        </label>
      </div>
      {invalidRange && <p role="alert">The From date must be on or before the To date.</p>}
      <label className="history-control">Inspection result
        <select value={draft.result} onChange={(event) => setDraft({ ...draft, result: event.target.value as HistoryFilters['result'] })}>
          <option value="">All results</option><option value="pass">Pass</option><option value="fail">Fail</option>
          <option value="review">Review required</option><option value="pending">Not determined</option>
        </select>
      </label>
      {inspectors.length > 1 && <label className="history-control">Inspector
        <select value={draft.inspector} onChange={(event) => setDraft({ ...draft, inspector: event.target.value })}>
          <option value="">All available inspectors</option>
          {inspectors.map((inspector) => <option key={inspector.username} value={inspector.username}>{inspector.name} ({inspector.username})</option>)}
        </select>
      </label>}
      <div className="history-actions">
        <button type="submit" disabled={invalidRange}>Apply filters</button>
        <button type="button" onClick={onClear}>Clear filters</button>
      </div>
    </form>
  </details>;
}
