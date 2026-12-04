// Everything the issue panel needs in one call.

import { toTicket } from '../core/ticket.js';
import { prefilter } from '../core/prefilter.js';
import { caseClock, QUALIFIED_ROLES } from '../core/case.js';
import { statusBadge, highlightParts } from '../core/present.js';
import { PATHWAYS, localDate } from '../core/clock.js';
import { REGULATIONS } from '../core/regulations.js';
import { buildComplaintRecord } from '../core/complaint.js';
import { CATEGORY_INFO } from '../core/lexicon.js';

const PANEL_REGULATIONS = ['becomeAware', 'reportableEvent', 'seriousInjury', 'malfunction', 'decisionRecord', 'qualifiedPersons', 'complaintRecord'];

export async function getPanelData({ issueId, deps }) {
  const { jira, repo } = deps;
  const now = deps.now ? deps.now() : new Date();
  const settings = await repo.getSettings();
  const bundle = await jira.getIssueBundle(issueId);
  const ticket = toTicket(bundle);
  const caseData = await repo.getCase(bundle.id);
  const clock = caseClock(caseData, { now, timeZone: settings.timeZone, soonDays: settings.soonDays });
  const pf = prefilter(ticket.segments);
  const segments = ticket.segments.map((s) => ({
    id: s.id,
    label: s.label,
    at: s.at,
    date: s.at ? localDate(s.at, settings.timeZone) : null,
    parts: highlightParts(s.text, pf.hits.filter((h) => h.segmentId === s.id)),
    hasHits: pf.hits.some((h) => h.segmentId === s.id),
  }));
  const complaint = buildComplaintRecord({
    caseInfo: caseData ?? { issueKey: bundle.key, summary: ticket.summary },
    ticketText: ticket.segments.map((s) => s.text).join('\n'),
    reporterName: ticket.reporterName,
    entered: caseData?.complaint ?? {},
    timeZone: settings.timeZone,
  });
  return {
    issue: { id: bundle.id, key: bundle.key, summary: ticket.summary },
    caseData,
    clock,
    badge: statusBadge(caseData, clock),
    awareDate: caseData?.awareAt ? localDate(caseData.awareAt, settings.timeZone) : null,
    today: localDate(now, settings.timeZone),
    segments,
    keywordCategories: pf.categories.map((c) => ({ id: c, ...CATEGORY_INFO[c] })),
    pathways: Object.values(PATHWAYS).map((p) => ({ value: p.id, label: p.label, regulation: p.regulation, quote: p.quote })),
    roles: QUALIFIED_ROLES,
    complaint,
    regulations: PANEL_REGULATIONS.map((k) => ({ key: k, cite: REGULATIONS[k].cite, title: REGULATIONS[k].title, quote: REGULATIONS[k].quote })),
    settings: { timeZone: settings.timeZone, packs: settings.packs },
  };
}
