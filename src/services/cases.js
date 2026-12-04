// Case lists for the queue page and the global page.

import { caseClock } from '../core/case.js';
import { statusBadge } from '../core/present.js';
import { PATHWAYS, localDate } from '../core/clock.js';

const VIEWS = {
  open: new Set(['awaiting-decision', 'reportable']),
  decided: new Set(['not-reportable', 'submitted']),
  clear: new Set(['screened-clear']),
};

/** Keeps only cases whose issues the signed-in user can open (when the deps can check). */
export async function visibleCases(cases, deps) {
  if (!deps.jira?.visibleIssueIds || cases.length === 0) return cases;
  const visible = await deps.jira.visibleIssueIds(cases.map((c) => c.issueId));
  return cases.filter((c) => visible.has(String(c.issueId)));
}

const lastActivity = (c) => c.audit?.at(-1)?.at ?? c.createdAt ?? '';

export async function listCaseRows({ view = 'open', projectKey, deps }) {
  const settings = await deps.repo.getSettings();
  const now = deps.now ? deps.now() : new Date();
  let cases = await deps.repo.listCases();
  if (projectKey) cases = cases.filter((c) => c.projectKey === projectKey);
  cases = await visibleCases(cases, deps);

  const withClock = cases.map((c) => ({ c, clock: caseClock(c, { now, timeZone: settings.timeZone, soonDays: settings.soonDays }) }));
  const counts = {
    open: withClock.filter(({ c }) => VIEWS.open.has(c.state)).length,
    dueSoon: withClock.filter(({ clock }) => clock && clock.daysLeft >= 0 && clock.daysLeft <= settings.soonDays).length,
    overdue: withClock.filter(({ clock }) => clock && clock.daysLeft < 0).length,
    decided: withClock.filter(({ c }) => VIEWS.decided.has(c.state)).length,
    clear: withClock.filter(({ c }) => VIEWS.clear.has(c.state)).length,
  };

  const selected = view === 'all' ? withClock : withClock.filter(({ c }) => VIEWS[view]?.has(c.state));
  const rows = selected.map(({ c, clock }) => ({
    issueId: c.issueId,
    issueKey: c.issueKey,
    projectKey: c.projectKey,
    summary: c.summary,
    state: c.state,
    badge: statusBadge(c, clock),
    pathway: c.pathway ? PATHWAYS[c.pathway].short : null,
    awareDate: c.awareAt ? localDate(c.awareAt, settings.timeZone) : null,
    due: c.due,
    daysLeft: clock ? clock.daysLeft : null,
    dayNumber: clock ? clock.dayNumber : null,
    totalDays: clock ? clock.totalDays : null,
    flaggedBy: c.flaggedBy,
    score: Math.round((c.screening?.score ?? 0) * 100),
    decidedBy: c.decision?.byName ?? null,
    decision: c.decision?.outcome ?? null,
    lastActivity: lastActivity(c),
    sample: Boolean(c.sample),
  }));
  if (view === 'open') rows.sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));
  else rows.sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));
  return { rows, counts, timeZone: settings.timeZone, soonDays: settings.soonDays };
}
