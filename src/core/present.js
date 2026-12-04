// Small presentation helpers shared by the panel, the queue page, the issue
// context badge and the JQL issue property.

export function daysPhrase(daysLeft) {
  if (daysLeft === 0) return 'due today';
  const n = Math.abs(daysLeft);
  const unit = n === 1 ? 'day' : 'days';
  return daysLeft > 0 ? `${n} ${unit} left` : `${n} ${unit} overdue`;
}

function clockTone(clock) {
  if (!clock) return 'warning';
  return clock.state === 'on-track' ? 'warning' : 'danger';
}

/**
 * @returns {{ label: string, tone: 'neutral'|'success'|'warning'|'danger'|'information' }}
 */
export function statusBadge(c, clock) {
  if (!c) return { label: 'Not screened', tone: 'neutral' };
  switch (c.state) {
    case 'screened-clear':
      return { label: 'Screened: clear', tone: 'success' };
    case 'awaiting-decision':
      return clock ? { label: `Decide: ${daysPhrase(clock.daysLeft)}`, tone: clockTone(clock) } : { label: 'Decide: no clock', tone: 'warning' };
    case 'reportable':
      return clock ? { label: `Report: ${daysPhrase(clock.daysLeft)}`, tone: clockTone(clock) } : { label: 'Reportable', tone: 'warning' };
    case 'not-reportable':
      return { label: 'Not reportable', tone: 'success' };
    case 'submitted':
      return c.submission?.onTime === false ? { label: 'Reported late', tone: 'danger' } : { label: 'Reported on time', tone: 'success' };
    default:
      return { label: 'Unknown', tone: 'neutral' };
  }
}

const LEGACY = { danger: 'removed', warning: 'moved', success: 'success', information: 'inprogress', neutral: 'default' };

/** Maps a tone to the lozenge types the jira:issueContext status accepts. */
export function legacyLozenge(tone) {
  return LEGACY[tone] ?? 'default';
}

/** Summary stored on the Jira issue as the "dayzero" entity property. */
export function issueProperty(c, clock, nowIso = new Date().toISOString()) {
  return {
    state: c.state,
    pathway: c.pathway ?? null,
    due: c.due ?? null,
    daysLeft: clock ? clock.daysLeft : null,
    clock: clock ? clock.state : null,
    flaggedBy: c.flaggedBy ?? null,
    score: Math.round((c.screening?.score ?? 0) * 100),
    updated: nowIso,
  };
}
