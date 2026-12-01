// Facility history shows small summaries; opening a report loads its full saved details.
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Facility } from '../../gis/facilities';
import { listInspectionHistory, emptyHistoryFilters, type HistoryFilters, type DateOrder, type HistoryPage } from './inspectionHistoryApi';
import InspectionHistoryFilters from './InspectionHistoryFilters';
import { getPreviewRecords, subscribeToPreview, inspectionPreviewEnabled, resetPreview } from './inspectionPreview';
import InspectionReport from './InspectionReport';
import InspectionResultBadge from './InspectionResultBadge';
import InspectionPreviewWork from './InspectionPreviewWork';
import './inspection-history.css';

export default function InspectionHistory({ facility, active, refresh }: { facility: Facility | null; active: boolean; refresh: number }) {
  const preview = useSyncExternalStore(subscribeToPreview, getPreviewRecords);
  const [section, setSection] = useState<'history' | 'progress'>('history');
  const [bmpId, setBmpId] = useState(facility?.bmpId ?? (inspectionPreviewEnabled ? 'DEMO-BMP-001' : ''));
  const [sort, setSort] = useState<DateOrder>('newest');
  const [filters, setFilters] = useState<HistoryFilters>({ ...emptyHistoryFilters });
  const [page, setPage] = useState(0);
  const [data, setData] = useState<HistoryPage>({ inspections: [], hasMore: false });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [reportId, setReportId] = useState<string | null>(null);
  const [workId, setWorkId] = useState<string | null>(null);
  const choices = new Map(preview.map((item) => [item.facility.bmpId, item.facility.bmpName]));
  if (facility) choices.set(facility.bmpId, facility.bmpName);
  const ongoing = preview.filter((item) => item.facility.bmpId === bmpId && (item.status === 'draft' || item.revisionDraft));
  const work = preview.find((item) => item.id === workId);
  // Options come from all examples for this facility, not just the current result page.
  const inspectors = inspectionPreviewEnabled ? [...new Map(preview
    .filter((item) => item.facility.bmpId === bmpId && item.status === 'submitted')
    .map((item) => [item.inspector.username, item.inspector])).values()] : [];

  function changeFacility(id: string) {
    setBmpId(id); setPage(0); setWorkId(null);
    setFilters((current) => ({ ...current, inspector: '' }));
  }
  function clearFilters() {
    setFilters({ ...emptyHistoryFilters });
    setBmpId(facility?.bmpId ?? (inspectionPreviewEnabled ? 'DEMO-BMP-001' : ''));
    setSort('newest'); setPage(0); setWorkId(null);
  }

  useEffect(() => {
    const controller = new AbortController();
    setData({ inspections: [], hasMore: false }); setError('');
    if (!active || !bmpId || section !== 'history') { setLoading(false); return; }
    setLoading(true);
    void listInspectionHistory(bmpId, sort, page, controller.signal, filters).then((result) => {
      if (!controller.signal.aborted) setData(result);
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not load history.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [active, bmpId, sort, page, section, preview, attempt, filters, refresh]);

  return <div className="inspection-history history-layout">
    <aside className="history-sidebar" aria-label="Facility and inspection filters">
      <p className="eyebrow">Selected facility</p>
      {inspectionPreviewEnabled ? <>
      <label className="history-control">Facility
        <select value={bmpId} onChange={(event) => changeFacility(event.target.value)}>
          {[...choices].map(([id, name]) => <option key={id} value={id}>{name} ({id})</option>)}
        </select>
      </label>
      <p className="inspection-note">Fictional examples for testing. Changes reset on refresh.</p>
      </> : <div className="history-facility-summary">
        <h3>{facility?.bmpName ?? 'No facility selected'}</h3>
        <p>{facility?.bmpId ?? 'Choose a BMP from the map to load its inspections.'}</p>
        {facility && <p className="inspection-note">{facility.type} · {facility.trackingNumber}</p>}
      </div>}
      {bmpId && section === 'history' && <InspectionHistoryFilters filters={filters} inspectors={inspectors}
        onApply={(next) => { setFilters({ ...next }); setPage(0); }} onClear={clearFilters} />}
      {!inspectionPreviewEnabled && bmpId && <p className="inspection-note">Completed reports are private to their inspector. Administrators manage notification settings.</p>}
      {inspectionPreviewEnabled && <button type="button" className="text-button history-reset" onClick={() => { resetPreview(); setWorkId(null); setPage(0); }}>Reset demo examples</button>}
    </aside>
    <section className="history-results" aria-label="Facility inspection history">
      <div className="history-results-toolbar">
      {inspectionPreviewEnabled ?
      <nav className="history-tabs" aria-label="Inspection sections">
        <button type="button" aria-pressed={section === 'history'} onClick={() => { setSection('history'); setWorkId(null); }}>Completed</button>
        <button type="button" aria-pressed={section === 'progress'} onClick={() => { setSection('progress'); setWorkId(null); }}>In progress ({ongoing.length})</button>
      </nav> : <h3>Completed inspections</h3>}
      {section === 'history' && bmpId && <label className="history-control history-sort">Sort by inspection date
        <select value={sort} onChange={(event) => { setSort(event.target.value as DateOrder); setPage(0); }}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
        </select>
      </label>}
      </div>
      {!bmpId && <div className="history-empty"><h3>Your facility records, in one place.</h3><p>Choose a facility on the map, then return here to review its inspections.</p></div>}
    {work ? <InspectionPreviewWork key={`${work.id}-${section}`} record={work} editing={section === 'progress'} onBack={() => setWorkId(null)} />
      : section === 'progress' ? <ul className="history-list">
        {ongoing.map((record) => <li key={record.id}><button type="button" onClick={() => setWorkId(record.id)}>
          <strong>{record.revisionDraft ? 'Revision in progress' : 'Inspection draft'}</strong>
          <span>{record.facility.bmpName} ({record.inspectionDate})</span><span>{record.inspector.name}</span>
          <span>Continue demo</span>
        </button></li>)}
        {!ongoing.length && <li className="history-empty">No ongoing demo work for this facility.</li>}
      </ul> : bmpId && <>
        {loading && <p role="status">Loading inspections...</p>}
        {error && <div role="alert"><p>{error}</p><button type="button" onClick={() => setAttempt((value) => value + 1)}>Retry history</button></div>}
        {!loading && !error && <>
          <ul className="history-list">
            {data.inspections.map((record) => <li key={record.id}>
              <button type="button" className="history-report-card" onClick={() => setReportId(record.id)}>
                <span className="history-report-identity"><span className="history-field-label">Inspection date</span><strong>{record.inspectionDate}</strong><span>{record.facility.bmpId}</span></span>
                <span className="history-report-inspector"><span className="history-field-label">Inspector</span><span>{record.inspector.name}</span></span>
                <InspectionResultBadge result={record.result} />
                <span className="history-action">View report <span aria-hidden="true">↗</span></span>
              </button>
              {inspectionPreviewEnabled && <button type="button" className="history-revisions" onClick={() => setWorkId(record.id)}>Demo note revisions</button>}
            </li>)}
            {!data.inspections.length && <li className="history-empty"><h3>No matching inspections</h3><p>Try a different facility or clear the filters{inspectionPreviewEnabled ? ' to see more examples' : ' to see your completed reports'}.</p><button type="button" className="text-button" onClick={clearFilters}>Clear filters</button></li>}
          </ul>
          {(page > 0 || data.hasMore) && <nav className="history-pagination" aria-label="History pages">
            <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {page + 1}</span><button type="button" disabled={!data.hasMore} onClick={() => setPage(page + 1)}>Next</button>
          </nav>}
        </>}
      </>}
    </section>
    {reportId && <InspectionReport key={reportId} id={reportId} onClose={() => setReportId(null)} />}
  </div>;
}
