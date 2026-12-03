import { useEffect, useState } from 'react';
import { downloadReportCsv, getAnnualReport, type AnnualReport, type ReportStatus } from './annualReportApi';
import './annual-report.css';

const statusText: Record<ReportStatus, string> = { pass: 'Passed', fail: 'Failed', review: 'Review', pending: 'Pending' };
const longDate = (value: string) => new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString('en-US',
  { year: 'numeric', month: 'short', day: 'numeric' });

export default function AnnualReportPage() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [report, setReport] = useState<AnnualReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setReport(null);
    void getAnnualReport(year, controller.signal).then((data) => {
      if (!controller.signal.aborted) setReport(data);
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not load report.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [year, reload]);

  return <main id="reports-workspace" className="annual-page">
    <div className="annual-container">
      <header className="annual-toolbar report-hide-print">
        <div><p className="eyebrow">Facilities management / Annual reporting</p>
          <h2>Annual inspection report</h2><p>Inspect yearly stormwater performance, maintenance needs, and facility history.</p></div>
        <div className="annual-controls">
          <label htmlFor="annual-year">Reporting year</label>
          <select id="annual-year" value={year} onChange={(event) => setYear(Number(event.target.value))}>
            {Array.from({ length: 15 }, (_, i) => new Date().getFullYear() + 1 - i).map((option) =>
              <option key={option} value={option}>{option}</option>)}
          </select>
          <button className="annual-outline" onClick={() => setReload((n) => n + 1)} disabled={loading}>Refresh</button>
          <button className="annual-outline" onClick={() => report && downloadReportCsv(report)} disabled={!report || !report.summary.total}>Export CSV</button>
          <button onClick={() => window.print()} disabled={!report || !report.summary.total}>Print / Save PDF</button>
        </div>
      </header>
      {loading && <p role="status" className="annual-feedback">Loading inspections for {year}…</p>}
      {error && <div className="annual-feedback annual-error" role="alert">{error} <button onClick={() => setReload((n) => n + 1)}>Try again</button></div>}
      {report && <article className="annual-document" aria-label={`${year} UMBC annual stormwater report`}>
        <header className="annual-document-header">
          <img src="/branding/umbc-logo-gold.png" alt="UMBC" />
          <div><p>Facilities Management · Stormwater Program</p><h2>Annual Inspection Report</h2>
            <p className="annual-report-year">Reporting year {year}</p></div>
        </header>
        <div className="annual-meta"><span>Campus: University of Maryland, Baltimore County</span>
          <span>Generated: {new Date(report.generatedAt).toLocaleString('en-US')}</span></div>
        <section className="annual-section" aria-labelledby="annual-overview"><h3 id="annual-overview">01 / Executive overview</h3>
          <p>This report summarizes submitted stormwater facility inspections recorded for calendar year {year}.
            Results reflect saved inspection decisions; draft inspections and visits from other years are excluded.</p>
          <div className="annual-metrics">
            <div><span>Facilities inspected</span><strong>{report.summary.facilities}</strong></div>
            <div><span>Submitted inspections</span><strong>{report.summary.total}</strong></div>
            <div><span>Passed</span><strong>{report.summary.pass}</strong></div>
            <div className="annual-metric-fail"><span>Failed</span><strong>{report.summary.fail}</strong></div>
            <div><span>Pass rate</span><strong>{report.summary.passRate}%</strong></div>
          </div>
          <p className="annual-summary-text">{report.summary.total === 0
            ? 'No submitted inspections were found for this reporting year.'
            : `${report.summary.pass} of ${report.summary.total} inspections passed. ${report.summary.fail} failed, ${report.summary.review} require review, and ${report.summary.pending} remain pending or lack a final recorded result.`}</p>
        </section>
        <section className="annual-section" aria-labelledby="annual-facilities"><h3 id="annual-facilities">02 / Facility performance</h3>
          <p>Each row summarizes the inspections recorded for an individual BMP facility. The latest status is based on the most recent inspection date.</p>
          <div className="annual-table-scroll"><table><thead><tr><th>BMP ID / Facility</th><th>Type</th><th>Inspections</th><th>Passed</th><th>Failed</th><th>Latest result</th></tr></thead>
            <tbody>{report.facilities.map((facility) => <tr key={facility.bmpId}>
              <td><strong>{facility.bmpId}</strong><span className="annual-subtext">{facility.name}</span></td>
              <td>{facility.type}</td><td>{facility.inspections.length}</td><td>{facility.counts.pass}</td><td>{facility.counts.fail}</td>
              <td><span className={`annual-status annual-${facility.inspections[0].status}`}>{statusText[facility.inspections[0].status]}</span></td>
            </tr>)}</tbody></table></div>
          {!report.facilities.length && <p className="annual-empty">No facility records are available for {year}.</p>}
        </section>
        <section className="annual-section" aria-labelledby="annual-failures"><h3 id="annual-failures">03 / Failed inspections and maintenance</h3>
          <p>These records were marked failed in the submitted checklist. Maintenance notes are reproduced from the inspector's entries, not automatically generated recommendations.</p>
          {report.failed.length ? report.failed.map((failure) => <div className="annual-failure" key={failure.id}>
            <div className="annual-failure-top"><div><strong>{failure.facilityName}</strong><span>{failure.bmpId} · {longDate(failure.inspectionDate)} · {failure.inspector}</span></div>
              <span className="annual-status annual-fail">Failed</span></div>
            <p><b>Failure reason:</b> {failure.reasons.join('; ') || 'Not recorded'}</p>
            <p><b>Maintenance actions:</b> {failure.maintenanceActions || 'Not recorded'}</p>
            <p><b>Inspector notes:</b> {failure.notes || 'Not recorded'}</p>
          </div>) : <p className="annual-empty">No failed inspections were recorded for this year.</p>}
        </section>
        <section className="annual-section" aria-labelledby="annual-details"><h3 id="annual-details">04 / Detailed inspection log</h3>
          {report.facilities.map((facility) => <div className="annual-facility-detail" key={facility.bmpId}>
            <h4>{facility.name} <span>({facility.bmpId})</span></h4>
            <p className="annual-location">{facility.type} · {facility.location}</p>
            {facility.inspections.map((inspection) => <div className="annual-inspection" key={inspection.id}>
              <div className="annual-inspection-heading"><strong>{longDate(inspection.inspectionDate)}</strong>
                <span>{inspection.inspector}</span><span className={`annual-status annual-${inspection.status}`}>{statusText[inspection.status]}</span></div>
              {inspection.status !== 'pass' && <p><b>Assessment:</b> {inspection.reasons.join('; ') || 'No details recorded'}</p>}
              {inspection.notes && <p><b>Notes:</b> {inspection.notes}</p>}
              {inspection.maintenanceActions && <p><b>Maintenance:</b> {inspection.maintenanceActions}</p>}
            </div>)}
          </div>)}
        </section>
        <footer className="annual-document-footer">UMBC Facilities Management · Generated from submitted stormwater inspections · {year}</footer>
      </article>}
    </div>
  </main>;
}
