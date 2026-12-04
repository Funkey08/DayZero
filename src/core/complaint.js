// Complaint record builder for 21 CFR 820.35(a).
//
// For complaints that must be reported, or that are investigated, the
// regulation lists seven items the record must contain. Day Zero fills what
// the ticket already shows, marks the rest as missing, and lets a person
// complete it. Nothing here is sent anywhere automatically.

import { COMPLAINT_FIELDS } from './regulations.js';
import { localDate } from './clock.js';

const ID_PATTERNS = [
  { label: 'Lot', regex: /\b(?:lot|batch)\s*(?:#|no\.?|number|:)?\s*((?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]{2,})\b/gi },
  { label: 'SN', regex: /\b(?:serial(?:\s+number|\s+no\.?|\s*#)?|s\/n|sn)\s*[:#]?\s*((?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]{2,})\b/gi },
  { label: 'UDI', regex: /(\(01\)\d{14})/g },
];

/** Lot numbers, serial numbers and GS1 UDI device identifiers found in text. */
export function findDeviceIdentifiers(text) {
  const found = [];
  for (const { label, regex } of ID_PATTERNS) {
    regex.lastIndex = 0;
    let m;
    while ((m = regex.exec(text ?? '')) !== null) found.push({ index: m.index, value: `${label} ${m[1]}` });
  }
  found.sort((a, b) => a.index - b.index);
  return [...new Set(found.map((f) => f.value))];
}

/**
 * @param {{ caseInfo: object, ticketText: string, reporterName?: string, entered?: Record<string,string>, timeZone?: string }} args
 * @returns {{ key: string, label: string, cite: string, value: string, status: 'from-ticket'|'partial'|'entered'|'missing' }[]}
 */
export function buildComplaintRecord({ caseInfo, ticketText, reporterName, entered = {}, timeZone = 'UTC' }) {
  const evidence = (caseInfo?.screening?.checks ?? [])
    .filter((c) => c.flagged && c.evidence)
    .map((c) => `"${c.evidence}"`);
  const received = caseInfo?.awareAt ?? caseInfo?.createdAt;
  const ids = findDeviceIdentifiers(ticketText);
  const found = {
    deviceName: caseInfo?.product ? { value: caseInfo.product, status: 'from-ticket' } : null,
    dateReceived: received ? { value: localDate(received, timeZone), status: 'from-ticket' } : null,
    deviceIdentifier: ids.length ? { value: ids.join('; '), status: 'from-ticket' } : null,
    complainant: reporterName
      ? { value: `${reporterName} (address and phone not in the ticket)`, status: 'partial' }
      : null,
    nature: caseInfo?.summary || evidence.length
      ? { value: [caseInfo?.summary, evidence.join(' ')].filter(Boolean).join('. '), status: 'from-ticket' }
      : null,
    correctiveAction: null,
    reply: null,
  };
  return COMPLAINT_FIELDS.map((f) => {
    const typed = typeof entered?.[f.key] === 'string' ? entered[f.key].trim() : '';
    if (typed) return { ...f, value: typed, status: 'entered' };
    if (found[f.key]) return { ...f, ...found[f.key] };
    return { ...f, value: '', status: 'missing' };
  });
}

/** Plain-text version, posted as an internal comment when a person asks. */
export function complaintRecordText(record, caseInfo) {
  const lines = [`Complaint record for ${caseInfo?.issueKey ?? 'this ticket'} (21 CFR 820.35(a))`];
  for (const f of record) lines.push(`- ${f.label}: ${f.value || '(missing)'}`);
  lines.push('Prepared by Day Zero from the ticket. A person must review and complete it before filing.');
  return lines.join('\n');
}
