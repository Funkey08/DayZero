// Hourly sweep over open clocks: refreshes the issue property (days left) and
// leaves an internal note when a clock crosses an alert threshold or becomes
// overdue. Each threshold alerts at most once per case.

import { caseClock } from '../core/case.js';
import { issueProperty, daysPhrase } from '../core/present.js';
import { PATHWAYS } from '../core/clock.js';
import { APP_MARKER } from '../core/ticket.js';

function alertNote(c, clock) {
  const what = c.state === 'reportable' ? `The ${PATHWAYS[c.pathway]?.short ?? 'report'} is` : 'The reportability decision is';
  if (clock.daysLeft < 0) {
    return `${APP_MARKER} Overdue: ${what} ${daysPhrase(clock.daysLeft)} (due ${c.due}). Record the decision or the submission in the Day Zero panel, and note the reason for the delay.`;
  }
  return `${APP_MARKER} Reminder: ${what} ${daysPhrase(clock.daysLeft)} (due ${c.due}, Day ${clock.dayNumber} of ${clock.totalDays}).`;
}

export async function sweepClocks({ deps }) {
  const { jira, repo } = deps;
  const now = deps.now ? deps.now() : new Date();
  const settings = await repo.getSettings();
  const thresholds = [...new Set([...settings.alertDays, 0])];
  const cases = await repo.listCases();
  let checked = 0;
  let alerted = 0;
  for (const c of cases) {
    const clock = caseClock(c, { now, timeZone: settings.timeZone, soonDays: settings.soonDays });
    if (!clock) continue;
    checked += 1;
    const sent = new Set(c.alertsSent ?? []);
    let note = null;
    if (clock.daysLeft < 0) {
      if (!sent.has('overdue')) {
        sent.add('overdue');
        note = alertNote(c, clock);
      }
    } else {
      const crossed = thresholds.filter((t) => clock.daysLeft <= t && !sent.has(t));
      if (crossed.length > 0) {
        crossed.forEach((t) => sent.add(t));
        note = alertNote(c, clock);
      }
    }
    let next = c;
    if (note) {
      await jira.addInternalComment(c.issueId, note);
      alerted += 1;
      next = {
        ...c,
        alertsSent: [...sent],
        audit: [...c.audit, { at: new Date(now).toISOString(), by: 'day-zero', byName: 'Day Zero', action: 'alert', detail: note.replace(`${APP_MARKER} `, '') }],
      };
      await repo.putCase(next);
    }
    await jira.setIssueProperty(c.issueId, issueProperty(next, clock, new Date(now).toISOString()));
  }
  return { checked, alerted };
}
