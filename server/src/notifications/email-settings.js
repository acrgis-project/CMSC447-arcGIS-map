// Only configured app admins can read, save, or test notification settings.
import { Router } from 'express';
import { HttpError } from '../errors.js';
import { requirePermission } from '../access.js';

export function emailSettingsRoutes(access, mailer, settingsStore) {
  const router = Router();
  router.use(access.authenticate, requirePermission('manageNotifications'), (req, res, next) => {
    if (!mailer || !settingsStore) throw new HttpError(503, 'Notification settings are not configured.');
    res.set('Cache-Control', 'no-store');
    next();
  });
  async function providerInfo() {
    const info = await mailer.settings?.();
    return { mode: info?.mode ?? 'local-test', ready: info?.ready ?? true,
      editable: info?.editable ?? false, verifiedAt: info?.verifiedAt ?? null, authenticatedSender: info?.authenticatedSender ?? null };
  }
  router.get('/', async (req, res) => res.json({ ...await settingsStore.load(), ...await providerInfo() }));
  router.put('/', async (req, res) => {
    const provider = await providerInfo();
    if (provider.mode === 'gmail' && (typeof req.body?.senderAddress !== 'string'
      || req.body.senderAddress.trim().toLowerCase() !== provider.authenticatedSender)) {
      throw new HttpError(400, 'The sender must match the connected Gmail account. Use Sender connection to change accounts.');
    }
    res.json({ ...await settingsStore.save(req.body, req.inspector.username), ...provider });
  });
  router.put('/sender', async (req, res) => {
    await mailer.connect(req.body);
    res.sendStatus(204);
  });
  router.delete('/sender', async (req, res) => {
    await mailer.disconnect();
    res.sendStatus(204);
  });
  router.post('/test', requirePermission('sendTestEmail'), async (req, res) => {
    try {
      const settings = await settingsStore.load();
      await mailer.send({ subject: `[TEST] ${settings.defaultSubject}`,
        text: `${settings.defaultMessage}\n\nThis is a notification settings test. No inspection was created.` }, settings);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(503, (await providerInfo()).mode === 'gmail'
        ? 'Could not send the test email through Gmail. Check the server email configuration and retry.'
        : 'Could not send the test email. Check that Mailpit is running, then try again.');
    }
    res.json({ message: (await providerInfo()).mode === 'gmail'
      ? 'Gmail accepted the test email. Check the recipient inbox and spam folder.'
      : 'Test email accepted. Open the local test inbox to read it.' });
  });
  return router;
}
