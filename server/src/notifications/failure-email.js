// Build the default failure notice from a saved inspection. Sending belongs elsewhere.

function text(value, fallback = 'Not provided') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

// Header values stay on one line; notes in the message keep their line breaks.
function line(value, fallback) {
  return text(value, fallback).replace(/[\r\n\t]+/g, ' ');
}

export function createFailureEmail(inspection, { inspectionLink, defaultSubject, defaultMessage } = {}) {
  if (inspection?.status !== 'submitted' || inspection.result?.status !== 'fail') {
    throw new Error('A failure email requires a submitted inspection with a failed result.');
  }
  const bmpId = line(inspection.facility?.bmpId, '');
  const recordId = line(inspection.id, '');
  const date = inspection.inspectionDate;
  if (!bmpId || bmpId === 'Not available' || !recordId || typeof date !== 'string'
    || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))
    || new Date(date).toISOString().slice(0, 10) !== date) {
    throw new Error('The saved inspection needs a facility ID, record ID, and valid inspection date.');
  }

  // Only use a report link supplied by the app. Do not invent a URL from the record ID.
  let link = '';
  if (inspectionLink) {
    let url;
    try { url = new URL(inspectionLink); } catch { throw new Error('The inspection link must be an absolute HTTP or HTTPS URL.'); }
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
      throw new Error('The inspection link must be an HTTP or HTTPS URL without embedded credentials.');
    }
    link = url.href;
  }

  const reasons = Array.isArray(inspection.result.reasons)
    ? inspection.result.reasons.filter((reason) => typeof reason === 'string' && reason.trim()) : [];
  const failureDetails = reasons.length
    ? reasons.map((reason) => `- ${line(reason)}`).join('\n')
    : '- No failure reasons were recorded. Review the completed checklist for details.';
  const maintenance = text(inspection.checklist?.answers?.maintenanceActions, '');
  const sections = [
    'Hello,',
    text(defaultMessage, 'A stormwater facility inspection was submitted with a failed result. Please review the findings and arrange any needed follow-up.'),
    [
      `Facility ID: ${bmpId}`,
      `Facility name: ${line(inspection.facility?.bmpName)}`,
      `Asset tag: ${line(inspection.facility?.assetTag)}`,
      `Inspection date: ${date}`,
      `Inspector: ${line(inspection.inspector?.name || inspection.inspector?.username)}`,
      `Inspection record: ${recordId}`,
      'Result: Fail',
    ].join('\n'),
    `Failure details:\n${failureDetails}`,
    ...(maintenance ? [`Recommended maintenance:\n${maintenance}`] : []),
    `Inspection notes:\n${text(inspection.notes, 'No general notes were recorded.')}`,
    link
      ? `View inspection: ${link}\nSign in with an authorized account to view this report.`
      : 'Inspection link is not available. Open the Inspections tab, select this facility, and locate the inspection using the date and record ID above. Report access depends on your account permissions.',
    'UMBC Stormwater',
  ];
  return { subject: `${line(defaultSubject, '[UMBC Stormwater] Failed inspection')} - ${bmpId} - ${date}`, text: sections.join('\n\n') };
}
