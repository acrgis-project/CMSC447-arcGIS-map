// Send only saved failures. A mail error must never undo the inspection submission.
import { createFailureEmail } from './failure-email.js';

export function createInspectionEmail(pool, mailer, settingsStore) {
  function record(row) {
    return { status: row?.status ?? 'not_sent', recipient: row?.recipient ?? null,
      sentAt: row?.sent_at ?? null, lastAttemptAt: row?.last_attempt_at ?? null,
      attempts: row?.attempts ?? 0, mode: row?.delivery_mode ?? null };
  }
  async function status(id) {
    const result = await pool.query('SELECT * FROM inspection_emails WHERE inspection_id=$1', [id]);
    return record(result.rows[0]);
  }

  async function send(inspection) {
    if (inspection.status !== 'submitted' || inspection.result.status !== 'fail') return { status: 'skipped' };
    let client;
    try {
      client = await pool.connect();
      await client.query('BEGIN');
      // Serialize retries for this report so double clicks do not send two messages.
      await client.query('SELECT id FROM inspections WHERE id=$1 FOR UPDATE', [inspection.id]);
      await client.query('INSERT INTO inspection_emails (inspection_id) VALUES ($1) ON CONFLICT DO NOTHING', [inspection.id]);
      const existing = await client.query('SELECT * FROM inspection_emails WHERE inspection_id=$1', [inspection.id]);
      if (existing.rows[0].status === 'sent') {
        await client.query('COMMIT');
        return record(existing.rows[0]);
      }
      let messageId, deliveryStatus, recipient = null, mode = null;
      try {
        const mailConfig = await mailer.settings?.();
        const settings = settingsStore ? await settingsStore.load() : {};
        recipient = settings.recipientAddress ?? mailConfig?.testRecipient ?? null;
        mode = mailConfig?.mode ?? null;
        messageId = await mailer.send({ ...createFailureEmail(inspection, settings),
          messageId: `<inspection-${inspection.id}@example.test>` }, settingsStore ? settings : undefined);
        deliveryStatus = 'sent';
      } catch {
        deliveryStatus = 'failed';
        console.warn('Test inspection email failed; retry is available:', inspection.id);
      }
      const saved = await client.query(`UPDATE inspection_emails SET status=$2, attempts=attempts+1,
        sent_at=CASE WHEN $2='sent' THEN clock_timestamp() ELSE NULL END, message_id=$3,
        recipient=$4, last_attempt_at=clock_timestamp(), delivery_mode=$5 WHERE inspection_id=$1 RETURNING *`,
      [inspection.id, deliveryStatus, messageId ?? null, recipient, mode]);
      await client.query('COMMIT');
      return record(saved.rows[0]);
    } catch {
      await client?.query('ROLLBACK').catch(() => {});
      console.warn('Could not record email delivery; inspection remains saved:', inspection.id);
      return { status: 'failed' };
    } finally { client?.release(); }
  }
  return { status, send };
}
