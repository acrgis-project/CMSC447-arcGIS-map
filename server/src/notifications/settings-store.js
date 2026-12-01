// Admins save email and report settings together.
import { HttpError } from '../errors.js';

export const defaultSubject = '[UMBC Stormwater] Failed inspection';
const defaultReportTitle = 'Inspection report';
export const defaultMessage = 'A stormwater facility inspection was submitted with a failed result. Please review the findings and arrange any needed follow-up.';

export function emailAddress(value, label) {
  const address = typeof value === 'string' ? value.trim() : '';
  if (address.length > 254 || /[\r\n]/.test(value ?? '')
    || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(address)) {
    throw new HttpError(400, `Enter one valid ${label} email address.`);
  }
  return address;
}

function validate(input) {
  const senderAddress = emailAddress(input?.senderAddress, 'sender');
  const recipientAddress = emailAddress(input?.recipientAddress, 'recipient');
  if (typeof input.defaultSubject !== 'string' || !input.defaultSubject.trim()
    || input.defaultSubject.length > 200 || /[\r\n\x00-\x1f\x7f]/.test(input.defaultSubject)) {
    throw new HttpError(400, 'Enter a subject on one line, up to 200 characters.');
  }
  if (typeof input.defaultMessage !== 'string' || !input.defaultMessage.trim()
    || input.defaultMessage.length > 10000 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(input.defaultMessage)) {
    throw new HttpError(400, 'Enter a message up to 10,000 characters.');
  }
  if (input.reportTitle !== undefined && (typeof input.reportTitle !== 'string' || !input.reportTitle.trim()
    || input.reportTitle.length > 120 || /[\x00-\x1f\x7f]/.test(input.reportTitle))) {
    throw new HttpError(400, 'Enter a report title on one line, up to 120 characters.');
  }
  if (input.reportFooter !== undefined && (typeof input.reportFooter !== 'string' || input.reportFooter.length > 1000
    || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(input.reportFooter))) {
    throw new HttpError(400, 'Enter a plain text report footer up to 1,000 characters.');
  }
  if (!Number.isInteger(input.version) || input.version < 0) throw new HttpError(400, 'Reload system settings before saving.');
  return { senderAddress, recipientAddress, defaultSubject: input.defaultSubject.trim(), defaultMessage: input.defaultMessage.trim(),
    reportTitle: input.reportTitle?.trim(), reportFooter: input.reportFooter?.trim() };
}

// Inspectors only need the two display fields when they open a completed report.
export async function loadReportSettings(pool) {
  const { rows } = await pool.query('SELECT report_title, report_footer FROM notification_settings WHERE id=1');
  return { title: rows[0]?.report_title ?? defaultReportTitle, footer: rows[0]?.report_footer ?? '' };
}

export function createSettingsStore(pool, env = process.env) {
  const defaults = {
    senderAddress: emailAddress(env.EMAIL_FROM || 'stormwater@example.test', 'sender'),
    recipientAddress: emailAddress(env.EMAIL_TEST_TO || 'stormwater-test@example.test', 'recipient'),
    defaultSubject, defaultMessage, reportTitle: defaultReportTitle, reportFooter: '',
    version: 0, updatedBy: null, updatedAt: null,
  };
  function record(row) {
    return { senderAddress: row.sender_address, recipientAddress: row.recipient_address,
      defaultSubject: row.default_subject, defaultMessage: row.default_message,
      reportTitle: row.report_title, reportFooter: row.report_footer,
      version: row.version, updatedBy: row.updated_by, updatedAt: row.updated_at };
  }
  async function load() {
    const result = await pool.query('SELECT * FROM notification_settings WHERE id=1');
    return result.rowCount ? record(result.rows[0]) : { ...defaults };
  }
  async function save(input, username) {
    const checked = validate(input);
    const values = [checked.senderAddress, checked.recipientAddress, checked.defaultSubject, checked.defaultMessage,
      username, input.version, checked.reportTitle, checked.reportFooter];
    // A stale browser must not overwrite another admin's newer configuration.
    const result = await pool.query(`INSERT INTO notification_settings
      (id, sender_address, recipient_address, default_subject, default_message, version, updated_by, report_title, report_footer)
      SELECT 1, $1, $2, $3, $4, 1, $5, COALESCE($7, $9), COALESCE($8, '') WHERE $6=0
      ON CONFLICT (id) DO NOTHING RETURNING *`,
    [...values, defaultReportTitle]);
    if (result.rowCount) return record(result.rows[0]);
    const updated = await pool.query(`UPDATE notification_settings SET sender_address=$1,
      recipient_address=$2, default_subject=$3, default_message=$4,
      report_title=COALESCE($7, report_title), report_footer=COALESCE($8, report_footer),
      version=version+1, updated_by=$5, updated_at=now() WHERE id=1 AND version=$6 RETURNING *`,
    values);
    if (!updated.rowCount) throw new HttpError(409, 'System settings changed. Reload settings before saving again.');
    return record(updated.rows[0]);
  }
  return { load, save };
}
