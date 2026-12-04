// User actions on a case. Each one validates through the core functions,
// saves the case, refreshes the issue property, and writes an internal note
// so the Jira issue history carries the same record as the app.
// Authorisation (can this user edit the issue?) is checked by the caller.

import { recordDecision, setAwareness, flagManually, markSubmitted, caseClock, QUALIFIED_ROLES } from '../core/case.js';
import { issueProperty } from '../core/present.js';
import { PATHWAYS, localDate } from '../core/clock.js';
import { toTicket, APP_MARKER } from '../core/ticket.js';
import { buildComplaintRecord, complaintRecordText } from '../core/complaint.js';

const roleLabel = (r) => QUALIFIED_ROLES.find((x) => x.value === r)?.label ?? r;

async function loadCase(issueId, deps) {
  const existing = await deps.repo.getCase(issueId);
  if (existing) return existing;
  const bundle = await deps.jira.getIssueBundle(issueId);
  const t = toTicket(bundle);
  return {
    issueId: bundle.id,
    issueKey: bundle.key,
    projectKey: t.projectKey,
    summary: t.summary,
    reporterName: t.reporterName,
    createdAt: new Date(deps.now ? deps.now() : Date.now()).toISOString(),
    state: 'unscreened',
    flaggedBy: null,
    awareAt: null,
    awareSegmentId: null,
    awarenessSource: null,
    pathway: null,
    suggestedPathways: [],
    due: null,
    product: '',
    missing: [],
    decision: null,
    previousDecisions: [],
    submission: null,
    sample: false,
    audit: [],
  };
}

async function save(c, deps, note) {
  const now = deps.now ? deps.now() : new Date();
  const settings = await deps.repo.getSettings();
  const saved = await deps.repo.putCase(c);
  const clock = caseClock(saved, { now, timeZone: settings.timeZone, soonDays: settings.soonDays });
  await deps.jira.setIssueProperty(saved.issueId, issueProperty(saved, clock, new Date(now).toISOString()));
  if (note) await deps.jira.addInternalComment(saved.issueId, `${APP_MARKER} ${note}`);
  return saved;
}

export async function decide({ issueId, input, user, deps }) {
  const settings = await deps.repo.getSettings();
  const c = await loadCase(issueId, deps);
  const now = deps.now ? deps.now() : new Date();
  const next = recordDecision(c, { ...input, by: user, now, timeZone: settings.timeZone });
  const d = next.decision;
  const note =
    d.outcome === 'reportable'
      ? `Decision recorded by ${d.byName}: Reportable, ${PATHWAYS[d.pathway].label}, due ${next.due}. Rationale: ${d.rationale}`
      : `Decision recorded by ${d.byName} (${roleLabel(d.role)}): Not reportable. Rationale: ${d.rationale} The basis is kept in the event file (21 CFR 803.20(c)(2)).`;
  return save(next, deps, note);
}

export async function changeAwareness({ issueId, input, user, deps }) {
  const settings = await deps.repo.getSettings();
  const c = await loadCase(issueId, deps);
  const now = deps.now ? deps.now() : new Date();
  const next = setAwareness(c, { ...input, by: user, now, timeZone: settings.timeZone });
  const due = next.due ? ` The due date is now ${next.due}.` : '';
  return save(next, deps, `Awareness date set to ${localDate(next.awareAt, settings.timeZone)} by ${user?.name ?? 'a user'}. Reason: ${input.reason}.${due}`);
}

export async function flagIssue({ issueId, input, user, deps }) {
  const settings = await deps.repo.getSettings();
  const c = await loadCase(issueId, deps);
  const now = deps.now ? deps.now() : new Date();
  const next = flagManually(c, { ...input, by: user, now, timeZone: settings.timeZone });
  return save(next, deps, `Flagged by ${user?.name ?? 'a user'} as a possible reportable event: ${input.reason} Clock: ${PATHWAYS[next.pathway].label}, due ${next.due}.`);
}

export async function submitReport({ issueId, input, user, deps }) {
  const settings = await deps.repo.getSettings();
  const c = await loadCase(issueId, deps);
  const next = markSubmitted(c, { ...input, by: user, timeZone: settings.timeZone });
  const timing = next.submission.onTime === false ? ' after the due date' : next.submission.onTime ? ' on time' : '';
  return save(next, deps, `Report ${next.submission.reportNumber} marked as submitted${timing} by ${user?.name ?? 'a user'}.`);
}

export async function postComplaintRecord({ issueId, input, user, deps }) {
  const settings = await deps.repo.getSettings();
  const c = await loadCase(issueId, deps);
  const bundle = await deps.jira.getIssueBundle(issueId);
  const ticket = toTicket(bundle);
  const entered = { ...(c.complaint ?? {}), ...(input?.entered ?? {}) };
  const record = buildComplaintRecord({
    caseInfo: c,
    ticketText: ticket.segments.map((s) => s.text).join('\n'),
    reporterName: ticket.reporterName,
    entered,
    timeZone: settings.timeZone,
  });
  const text = complaintRecordText(record, c);
  const now = deps.now ? deps.now() : new Date();
  const next = {
    ...c,
    complaint: entered,
    audit: [...c.audit, { at: new Date(now).toISOString(), by: user?.accountId ?? null, byName: user?.name ?? 'Unknown user', action: 'complaint-record', detail: 'Complaint record posted as an internal note.' }],
  };
  await save(next, deps, text);
  return text;
}
