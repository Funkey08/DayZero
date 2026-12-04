// Converts a Jira issue (with its comments) into the plain ticket shape the
// screener reads: an ordered list of dated text segments.

import { adfToText } from './adf.js';

/** Every comment Day Zero writes starts with this marker. */
export const APP_MARKER = '[Day Zero]';

const toIso = (t) => (t ? new Date(t).toISOString() : undefined);

/**
 * @param {{ id: string, key: string, fields: object, comments?: object[] }} bundle
 */
export function toTicket(bundle) {
  const f = bundle.fields ?? {};
  const created = toIso(f.created);
  const segments = [];
  if (f.summary) segments.push({ id: 'summary', label: 'Summary', text: String(f.summary), at: created });
  const description = adfToText(f.description);
  if (description) {
    const who = f.reporter?.displayName ? ` from ${f.reporter.displayName}` : '';
    segments.push({ id: 'description', label: `Description${who}`, text: description, at: created });
  }
  for (const c of bundle.comments ?? []) {
    const text = adfToText(c.body);
    if (!text || text.startsWith(APP_MARKER) || c.author?.accountType === 'app') continue;
    const visibility = c.jsdPublic === false ? 'internal note' : c.jsdPublic === true ? 'reply to customer' : 'comment';
    segments.push({
      id: `comment:${c.id}`,
      label: `Comment by ${c.author?.displayName ?? 'someone'} (${visibility})`,
      text,
      at: toIso(c.created),
    });
  }
  return {
    id: bundle.id,
    key: bundle.key,
    projectKey: f.project?.key ?? bundle.key?.split('-')[0],
    summary: f.summary ?? '',
    reporterName: f.reporter?.displayName ?? '',
    created,
    segments,
  };
}
