// Fictional input lets us review the wording without a database or mail account.
import { createFailureEmail } from '../src/notifications/failure-email.js';

const inspection = {
  id: 'DEMO-FAILED', status: 'submitted', inspectionDate: '2026-11-02',
  facility: { bmpId: 'DEMO-BMP-001', bmpName: 'Example rain garden', assetTag: 'DEMO-TAG-001' },
  inspector: { name: 'Demo inspector' },
  result: { status: 'fail', reasons: ['The selected outcome requires maintenance or rehabilitation.'] },
  checklist: { answers: { maintenanceActions: 'Clear the inlet and inspect it again.' } },
  notes: 'Leaves obstruct the inlet. This is fictional test data, not a field inspection.',
};

const email = createFailureEmail(inspection);
console.log(`LOCAL PREVIEW ONLY - no email sent\n\nSubject: ${email.subject}\n\n${email.text}`);
