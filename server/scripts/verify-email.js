// Check the configured Gmail login without sending an email or changing inspections.
import { createMailer } from '../src/notifications/mailer.js';

try {
  const mailer = createMailer();
  if (mailer.settings().mode !== 'gmail') throw new Error('Set EMAIL_PROVIDER=gmail before checking Gmail.');
  await mailer.verify();
  console.log('Gmail login verified. No email was sent.');
} catch (error) {
  console.error(error.status ? error.message : 'Could not verify the configured email provider. Check the local server settings.');
  process.exitCode = 1;
}
