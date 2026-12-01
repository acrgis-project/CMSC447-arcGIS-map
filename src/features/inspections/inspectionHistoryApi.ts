// Read summaries first. Checklist answers and photos load only when a report is opened.
import { inspectionToken, type Inspection } from './inspectionApi';
import { getPreviewRecords, inspectionPreviewEnabled } from './inspectionPreview';

export type InspectionSummary = Pick<Inspection, 'id' | 'facility' | 'inspector' | 'inspectionDate' | 'submittedAt' | 'result'>;
export type HistoryPage = { inspections: InspectionSummary[]; hasMore: boolean };
export type DateOrder = 'newest' | 'oldest';
// Empty values leave that part of the history unrestricted.
export type HistoryFilters = { from: string; to: string; result: '' | Inspection['result']['status']; inspector: string };
export const emptyHistoryFilters: HistoryFilters = { from: '', to: '', result: '', inspector: '' };

async function read(path: string, signal?: AbortSignal) {
  const token = await inspectionToken();
  const response = await fetch(`/api/inspections${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(30000)]),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.message || 'Could not load inspection history. Try again.');
  return data;
}

export async function listInspectionHistory(bmpId: string, sort: DateOrder, page = 0, signal?: AbortSignal, filters: HistoryFilters = emptyHistoryFilters): Promise<HistoryPage> {
  if (inspectionPreviewEnabled) {
    const records = getPreviewRecords().filter((record) => record.facility.bmpId === bmpId && record.status === 'submitted'
      && (!filters.from || record.inspectionDate >= filters.from)
      && (!filters.to || record.inspectionDate <= filters.to)
      && (!filters.result || record.result.status === filters.result)
      && (!filters.inspector || record.inspector.username === filters.inspector));
    records.sort((a, b) => {
      const order = a.inspectionDate.localeCompare(b.inspectionDate)
        || (a.submittedAt ?? '').localeCompare(b.submittedAt ?? '') || a.id.localeCompare(b.id);
      return sort === 'oldest' ? order : -order;
    });
    return { inspections: records.slice(page * 25, (page + 1) * 25), hasMore: records.length > (page + 1) * 25 };
  }
  return read(`?${new URLSearchParams({ bmpId, sort, page: String(page), ...filters })}`, signal);
}

type ReportSettings = { title: string; footer: string };
export type CompletedReport = { inspection: Inspection; reportSettings: ReportSettings };
export const defaultReportSettings: ReportSettings = { title: 'Inspection report', footer: '' };

export async function getInspectionReport(id: string, signal?: AbortSignal): Promise<CompletedReport> {
  if (inspectionPreviewEnabled) {
    const record = getPreviewRecords().find((item) => item.id === id && item.status === 'submitted');
    if (!record) throw new Error('This demo report is no longer available. Return to the list.');
    return { inspection: record, reportSettings: defaultReportSettings };
  }
  const { inspection, reportSettings } = await read(`/${encodeURIComponent(id)}`, signal);
  inspection.facility.location ??= 'Not available';
  return { inspection, reportSettings: reportSettings ?? defaultReportSettings };
}
