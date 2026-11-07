// Always show a text label; the result should make sense without its color.
import type { InspectionResult } from './inspectionApi';
import './inspection-history.css';

const labels = { pass: 'Pass', fail: 'Fail', review: 'Review required', pending: 'Not determined' };
export default function InspectionResultBadge({ result }: { result: InspectionResult }) {
  return <span className={`inspection-result-badge result-${result.status}`}>{labels[result.status]}</span>;
}
