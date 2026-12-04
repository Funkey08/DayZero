// Screens one Jira issue end to end: read it, run the two-stage screen, fold
// the result into the case, mirror a summary onto the issue, and leave one
// internal note the first time a possible event is found.

import { toTicket, APP_MARKER } from '../core/ticket.js';
import { screenTicket } from '../core/screen.js';
import { applyScreening, setAwareness, caseClock } from '../core/case.js';
import { issueProperty } from '../core/present.js';
import { PATHWAYS, localDate } from '../core/clock.js';
import { CHECKS } from '../core/prompts.js';

const DAY_MS = 86400000;
const SYSTEM_USER = { accountId: 'day-zero', name: 'Day Zero' };

export function flagNote(c, screening, timeZone) {
  const lines = [`${APP_MARKER} Possible reportable event found by the screen.`];
  for (const check of (screening?.checks ?? []).filter((x) => x.flagged)) {
    const pct = Math.round((check.score ?? 0) * 100);
    const evidence = check.evidence ? ` Evidence: "${check.evidence}".` : '';
    const status = check.status === 'error' ? ' (AI check unavailable; flagged on warning words)' : '';
    lines.push(`- ${CHECKS[check.id]?.title ?? check.id} (${check.regulation}): ${check.verdict}, ${pct}%.${evidence}${status}`);
  }
  if (c.pathway && c.due) {
    lines.push(`Clock: ${PATHWAYS[c.pathway].label}. Day 0 was ${localDate(c.awareAt, timeZone)}; due ${c.due}.`);
  } else {
    lines.push('No expedited clock is suggested, but a qualified person should still decide.');
  }
  lines.push('A qualified person must record a decision in the Day Zero panel on this issue. This is an internal note.');
  return lines.join('\n');
}

/**
 * @param {{ issueId: string, deps: object, options?: { sample?: boolean, awareDaysAgo?: number } }} args
 */
export async function screenIssue({ issueId, deps, options = {} }) {
  const { jira, repo, chat } = deps;
  const now = deps.now ? deps.now() : new Date();
  const settings = await repo.getSettings();
  const bundle = await jira.getIssueBundle(issueId);
  const ticket = toTicket(bundle);
  const screening = await screenTicket({ ticket, chat, settings, now });
  const existing = await repo.getCase(bundle.id);

  let c = applyScreening({
    existing,
    issue: { id: bundle.id, key: bundle.key, projectKey: ticket.projectKey, summary: ticket.summary },
    screening,
    timeZone: settings.timeZone,
  });
  c.reporterName = ticket.reporterName || c.reporterName || '';
  if (options.sample) c.sample = true;
  if (options.sample && options.awareDaysAgo && !existing && c.state === 'awaiting-decision' && c.awareAt) {
    const n = Number(options.awareDaysAgo);
    c = setAwareness(c, {
      awareAt: new Date(new Date(c.awareAt).getTime() - n * DAY_MS).toISOString(),
      reason: `Sample data: the customer first reported this by phone ${n} days before the ticket was logged.`,
      by: SYSTEM_USER,
      now,
      timeZone: settings.timeZone,
    });
  }

  const newlyFlagged = c.state === 'awaiting-decision' && existing?.state !== 'awaiting-decision';
  const saved = await repo.putCase(c);
  const clock = caseClock(saved, { now, timeZone: settings.timeZone, soonDays: settings.soonDays });
  await jira.setIssueProperty(bundle.id, issueProperty(saved, clock, new Date(now).toISOString()));
  if (newlyFlagged && settings.commentOnFlag) {
    await jira.addInternalComment(bundle.id, flagNote(saved, screening, settings.timeZone));
  }
  return { caseData: saved, newlyFlagged, screening, clock };
}
