// The case: everything Day Zero knows about one ticket, plus an append-only
// audit trail. Cases are plain JSON so they can live in Forge storage and be
// mirrored onto the Jira issue as an entity property for JQL.
//
// States
//   screened-clear     screened, nothing found
//   awaiting-decision  a possible event; a qualified person must decide
//   reportable         decided reportable; the clock keeps running
//   not-reportable     decided not reportable, with the basis recorded
//   submitted          report sent to FDA (report number recorded)

import { PATHWAYS, dueDate, localDate, clockStatus } from './clock.js';

export const QUALIFIED_ROLES = [
  { value: 'physician', label: 'Physician' },
  { value: 'nurse', label: 'Nurse' },
  { value: 'risk-manager', label: 'Risk manager' },
  { value: 'biomedical-engineer', label: 'Biomedical engineer' },
  { value: 'other-qualified', label: 'Other qualified person' },
];
const ROLE_VALUES = new Set(QUALIFIED_ROLES.map((r) => r.value));
const MIN_RATIONALE = 20;
const OPEN_STATES = new Set(['awaiting-decision', 'reportable']);
const DECIDED_STATES = new Set(['reportable', 'not-reportable', 'submitted']);

const iso = (t) => new Date(t ?? Date.now()).toISOString();

function entry(at, by, action, detail) {
  return { at: iso(at), by: by?.accountId ?? 'day-zero', byName: by?.name ?? 'Day Zero', action, detail };
}

function describeScreening(s) {
  if (s.outcome !== 'possible') {
    return s.reason === 'no-keywords'
      ? 'Screened: nothing found (no warning words).'
      : 'Screened: nothing found (AI checks found no reportable event).';
  }
  const flagged = (s.checks ?? []).filter((c) => c.flagged).map((c) => `${c.id} (${c.verdict}, ${Math.round((c.score ?? 0) * 100)}%)`);
  const clock = s.primaryPathway ? ` Clock: ${PATHWAYS[s.primaryPathway].short} due ${s.due}.` : ' No expedited clock suggested.';
  const fallback = s.reason === 'fallback' ? ' AI check unavailable; flagged on warning words.' : '';
  return `Possible event: ${flagged.join(', ')}.${clock}${fallback}`;
}

function earlier(a, b) {
  if (!a) return b;
  if (!b) return a;
  return new Date(a) <= new Date(b) ? a : b;
}

function summarizeScreening(s) {
  return {
    screenedAt: s.screenedAt,
    outcome: s.outcome,
    reason: s.reason,
    score: s.score,
    checks: s.checks,
    hits: s.hits,
    awareAt: s.awareAt,
    awareSegmentId: s.awareSegmentId,
    pathways: s.pathways,
    usage: s.usage,
  };
}

/**
 * Folds a new screening result into the case for a ticket.
 * @param {{ existing: object|null, issue: { id: string, key: string, projectKey?: string, summary?: string }, screening: object, timeZone?: string }} args
 */
export function applyScreening({ existing, issue, screening, timeZone = 'UTC' }) {
  const base = existing ?? {
    issueId: issue.id,
    issueKey: issue.key,
    projectKey: issue.projectKey ?? issue.key.split('-')[0],
    summary: issue.summary ?? '',
    createdAt: screening.screenedAt,
    state: 'screened-clear',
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
  const c = {
    ...base,
    issueKey: issue.key ?? base.issueKey,
    summary: issue.summary ?? base.summary,
    screening: summarizeScreening(screening),
    audit: [...base.audit],
  };

  if (screening.outcome !== 'possible') {
    c.audit.push(entry(screening.screenedAt, null, 'screened', describeScreening(screening)));
    return c;
  }

  // Keep the earliest awareness unless a person set it by hand.
  if (c.awarenessSource !== 'manual') {
    const aware = earlier(c.awareAt, screening.awareAt);
    if (aware !== c.awareAt) {
      c.awareAt = aware;
      c.awareSegmentId = aware === screening.awareAt ? screening.awareSegmentId : c.awareSegmentId;
      c.awarenessSource = 'screen';
    }
  }
  c.suggestedPathways = screening.pathways ?? [];
  c.product = c.product || screening.product || '';
  c.missing = [...new Set([...(c.missing ?? []), ...(screening.missing ?? [])])];
  c.flaggedBy = c.flaggedBy ?? 'screen';

  const reopen = c.state === 'not-reportable' && c.decision && new Date(screening.awareAt ?? 0) > new Date(c.decision.at);
  if (c.state === 'screened-clear' || reopen) {
    if (reopen) {
      c.previousDecisions = [...(c.previousDecisions ?? []), c.decision];
      c.decision = null;
    }
    c.state = 'awaiting-decision';
  }
  if (!DECIDED_STATES.has(c.state) || reopen) {
    c.pathway = c.pathway && PATHWAYS[c.pathway] ? c.pathway : screening.primaryPathway;
  }
  c.due = c.pathway && c.awareAt ? dueDate({ awareAt: c.awareAt, pathway: c.pathway, timeZone }) : null;

  c.audit.push(
    entry(
      screening.screenedAt,
      null,
      reopen ? 'reopened' : 'screened',
      reopen ? `New information after the decision; reopened. ${describeScreening(screening)}` : describeScreening(screening),
    ),
  );
  return c;
}

/**
 * Records a qualified person's decision.
 * @param {object} c case
 * @param {{ outcome: 'reportable'|'not-reportable', pathway?: string, rationale: string, role?: string, by: { accountId?: string, name?: string }, now?: string, timeZone?: string }} d
 */
export function recordDecision(c, { outcome, pathway, rationale, role, by, now, timeZone = 'UTC' }) {
  if (outcome !== 'reportable' && outcome !== 'not-reportable') throw new Error('Choose an outcome: reportable or not reportable.');
  const why = String(rationale ?? '').trim();
  if (why.length < MIN_RATIONALE) throw new Error(`Write a rationale of at least ${MIN_RATIONALE} characters; it is kept in the event file.`);
  if (outcome === 'not-reportable' && !ROLE_VALUES.has(role)) {
    throw new Error('Select the role of the qualified person making a "not reportable" judgment.');
  }
  const chosen = outcome === 'reportable' ? pathway ?? c.pathway : c.pathway;
  if (outcome === 'reportable' && !PATHWAYS[chosen]) throw new Error('Choose a reporting pathway for a reportable event.');

  const at = iso(now);
  const decision = {
    outcome,
    pathway: outcome === 'reportable' ? chosen : null,
    rationale: why,
    role: role ?? null,
    by: by?.accountId ?? null,
    byName: by?.name ?? 'Unknown user',
    at,
    basedOnScreenedAt: c.screening?.screenedAt ?? null,
  };
  const next = { ...c, decision, state: outcome, audit: [...c.audit] };
  if (outcome === 'reportable') {
    next.pathway = chosen;
    next.due = next.awareAt ? dueDate({ awareAt: next.awareAt, pathway: chosen, timeZone }) : null;
  }
  const label = outcome === 'reportable' ? `Reportable (${PATHWAYS[chosen].short}, due ${next.due})` : 'Not reportable';
  next.audit.push(entry(at, by, 'decided', `${label}. Rationale: ${why}`));
  return next;
}

/** Moves the awareness date (for example, the customer phoned first). */
export function setAwareness(c, { awareAt, reason, by, now, timeZone = 'UTC' }) {
  const why = String(reason ?? '').trim();
  if (!why) throw new Error('Give a reason for changing the awareness date.');
  if (!awareAt || Number.isNaN(new Date(awareAt).getTime())) throw new Error('Enter a valid awareness date.');
  const next = { ...c, awareAt: iso(awareAt), awarenessSource: 'manual', awareSegmentId: 'manual', audit: [...c.audit] };
  next.due = next.pathway ? dueDate({ awareAt: next.awareAt, pathway: next.pathway, timeZone }) : null;
  next.audit.push(entry(now, by, 'awareness-changed', `Awareness set to ${localDate(next.awareAt, timeZone)}. Reason: ${why}`));
  return next;
}

/** A person flags a ticket the screen did not catch. The clock starts now unless told otherwise. */
export function flagManually(c, { reason, by, now, awareAt, pathway = 'device-30', timeZone = 'UTC' }) {
  const why = String(reason ?? '').trim();
  if (!why) throw new Error('Say what you noticed, so the event file shows why the ticket was flagged.');
  if (!PATHWAYS[pathway]) throw new Error('Unknown reporting pathway.');
  const at = iso(now);
  const aware = iso(awareAt ?? at);
  const next = {
    ...c,
    state: 'awaiting-decision',
    flaggedBy: 'person',
    awareAt: aware,
    awareSegmentId: 'manual',
    awarenessSource: 'manual',
    pathway,
    due: dueDate({ awareAt: aware, pathway, timeZone }),
    audit: [...c.audit],
  };
  next.audit.push(entry(at, by, 'flagged', `Flagged by a person: ${why}`));
  return next;
}

/** Records that the report went to FDA. */
export function markSubmitted(c, { reportNumber, submittedAt, by, timeZone = 'UTC' }) {
  if (c.state !== 'reportable') throw new Error('Only a case decided reportable can be marked as submitted.');
  const number = String(reportNumber ?? '').trim();
  if (!number) throw new Error('Enter the report number.');
  const at = iso(submittedAt);
  const onTime = c.due ? localDate(at, timeZone) <= c.due : null;
  const next = {
    ...c,
    state: 'submitted',
    submission: { reportNumber: number, submittedAt: at, by: by?.accountId ?? null, byName: by?.name ?? 'Unknown user', onTime },
    audit: [...c.audit],
  };
  next.audit.push(entry(at, by, 'submitted', `Report ${number} submitted${onTime === null ? '' : onTime ? ' on time' : ' after the due date'}.`));
  return next;
}

/** Clock status for a case that still has a running clock. */
export function caseClock(c, { now = new Date(), timeZone = 'UTC', soonDays = 7 } = {}) {
  if (!c || !OPEN_STATES.has(c.state) || !c.due || !c.awareAt) return null;
  return clockStatus({ awareDate: localDate(c.awareAt, timeZone), due: c.due, now, timeZone, soonDays });
}
