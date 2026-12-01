// Check the Docker mail connection with fictional data and no database writes.
import { createTestMailer } from '../src/notifications/mailer.js';
import { createFailureEmail } from '../src/notifications/failure-email.js';

try {
  const email = createFailureEmail({
    id: 'DEMO-EMAIL-TEST', status: 'submitted', inspectionDate: new Date().toISOString().slice(0, 10),
    facility: { bmpId: 'DEMO-BMP-001', bmpName: 'Example rain garden', assetTag: 'DEMO-TAG-001' },
    inspector: { name: 'Demo inspector' },
    result: { status: 'fail', reasons: ['The inlet needs maintenance. This is fictional test data.'] },
    notes: 'SMTP connection test. No inspection was saved.',
  });
  await createTestMailer().send({ ...email, subject: `[TEST] ${email.subject}` });
  console.log('Test email accepted. Open http://localhost:8025 to read it.');
} catch {
  console.error('Test email could not be sent. Check that the Mailpit container is running, then retry.');
  process.exitCode = 1;
}
