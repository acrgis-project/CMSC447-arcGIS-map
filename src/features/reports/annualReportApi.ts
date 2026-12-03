import { inspectionToken } from '../inspections/inspectionApi';
import { getPreviewRecords, inspectionPreviewEnabled } from '../inspections/inspectionPreview';

export type ReportStatus = 'pass' | 'fail' | 'review' | 'pending';
export type StatusCounts = Record<ReportStatus, number>;
export type AnnualInspection = {
  id: string; inspectionDate: string; submittedAt: string | null;
  inspector: string; status: ReportStatus; reasons: string[];
  notes: string; maintenanceActions: string;
};
export type AnnualFacility = {
  bmpId: string; name: string; type: string; location: string;
  counts: StatusCounts; inspections: AnnualInspection[];
};
export type FailedInspection = AnnualInspection & { bmpId: string; facilityName: string };
export type AnnualReport = {
  year: number; generatedAt: string;
  summary: StatusCounts & { facilities: number; total: number; passRate: number };
  facilities: AnnualFacility[]; failed: FailedInspection[];
};
const emptyCounts = (): StatusCounts => ({ pass: 0, fail: 0, review: 0, pending: 0 });

function previewAnnualReport(year: number): AnnualReport {
  const records = getPreviewRecords().filter((item) => item.status === 'submitted'
    && item.inspectionDate.startsWith(`${year}-`));
  const facilities = new Map<string, AnnualFacility>();
  const counts = emptyCounts();
  for (const record of records) {
    const status = record.result.status;
    counts[status]++;
    if (!facilities.has(record.facility.bmpId)) {
      facilities.set(record.facility.bmpId, {
        bmpId: record.facility.bmpId, name: record.facility.bmpName,
        type: record.facility.type, location: record.facility.location,
        counts: emptyCounts(), inspections: [],
      });
    }
    const facility = facilities.get(record.facility.bmpId)!;
    facility.counts[status]++;
    facility.inspections.push({
      id: record.id, inspectionDate: record.inspectionDate, submittedAt: record.submittedAt,
      inspector: record.inspector.name, status,
      reasons: record.result.reasons, notes: record.notes,
      maintenanceActions: String(record.checklist?.answers?.maintenanceActions ?? ''),
    });
  }
  const list = [...facilities.values()].sort((a, b) => a.name.localeCompare(b.name) || a.bmpId.localeCompare(b.bmpId));
  for (const facility of list) facility.inspections.sort((a, b) => b.inspectionDate.localeCompare(a.inspectionDate) || b.id.localeCompare(a.id));
  return {
    year, generatedAt: new Date().toISOString(),
    summary: { facilities: list.length, total: records.length, ...counts,
      passRate: records.length ? Math.round(counts.pass / records.length * 1000) / 10 : 0 },
    facilities: list,
    failed: list.flatMap((facility) => facility.inspections.filter((record) => record.status === 'fail')
      .map((record) => ({ ...record, bmpId: facility.bmpId, facilityName: facility.name })))
      .sort((a, b) => b.inspectionDate.localeCompare(a.inspectionDate)),
  };
}

export async function getAnnualReport(year: number, signal?: AbortSignal): Promise<AnnualReport> {
  if (inspectionPreviewEnabled) return previewAnnualReport(year);
  const token = await inspectionToken();
  const response = await fetch(`/api/inspections/annual-report?${new URLSearchParams({ year: String(year) })}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(30000)]),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.message || 'Could not generate the annual report.');
  return data as AnnualReport;
}

export function downloadReportCsv(report: AnnualReport) {
  const headers = ['Year', 'BMP ID', 'Facility', 'Type', 'Inspection date', 'Inspector', 'Status', 'Failure/review reasons', 'Notes', 'Maintenance actions'];
  const rows = report.facilities.flatMap((facility) => facility.inspections.map((record) => [
    report.year, facility.bmpId, facility.name, facility.type, record.inspectionDate,
    record.inspector, record.status, record.reasons.join('; '), record.notes, record.maintenanceActions,
  ]));
  const safeCell = (value: unknown) => {
    let string = String(value ?? '');
    // Avoid spreadsheet formula execution when data is opened in Excel.
    if (/^[\s]*[=+\-@]/.test(string)) string = `'${string}`;
    return `"${string.replaceAll('"', '""')}"`;
  };
  const blob = new Blob(['\uFEFF', [headers, ...rows].map((row) => row.map(safeCell).join(',')).join('\r\n')],
    { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = `UMBC-Stormwater-Annual-Report-${report.year}.csv`;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
