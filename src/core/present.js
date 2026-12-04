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

/**
 * Splits text into plain and highlighted runs for the panel. Overlapping or
 * touching hit ranges are merged; the first hit's category labels the run.
 * @param {string} text
 * @param {{ start: number, end: number, category: string }[]} hits
 */
export function highlightParts(text, hits) {
  const ranges = [...(hits ?? [])]
    .filter((h) => h.end > h.start && h.start >= 0 && h.end <= text.length)
    .sort((a, b) => a.start - b.start);
  const merged = [];
  for (const h of ranges) {
    const last = merged.at(-1);
    if (last && h.start <= last.end) last.end = Math.max(last.end, h.end);
    else merged.push({ start: h.start, end: h.end, category: h.category });
  }
  const parts = [];
  let pos = 0;
  for (const r of merged) {
    if (r.start > pos) parts.push({ text: text.slice(pos, r.start), category: null });
    parts.push({ text: text.slice(r.start, r.end), category: r.category });
    pos = r.end;
  }
  if (pos < text.length || parts.length === 0) parts.push({ text: text.slice(pos), category: null });
  return parts;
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
