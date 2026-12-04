// Read-only functions behind the Rovo agent actions and the MCP tools.
// They return compact JSON that an agent can quote back to a person.

import { screenTicket } from '../core/screen.js';
import { caseClock } from '../core/case.js';
import { statusBadge, daysPhrase } from '../core/present.js';
import { PATHWAYS, localDate } from '../core/clock.js';
import { CHECKS } from '../core/prompts.js';
import { visibleCases } from './cases.js';

const OPEN = new Set(['awaiting-decision', 'reportable']);

async function context(deps) {
  const settings = await deps.repo.getSettings();
  const now = deps.now ? deps.now() : new Date();
  return { settings, now };
}

function clockText(c, clock) {
  if (!clock) return c.due ? `due ${c.due}` : 'no running clock';
  return `Day ${clock.dayNumber} of ${clock.totalDays}, ${daysPhrase(clock.daysLeft)} (due ${c.due})`;
}

function checkLines(c) {
  return (c.screening?.checks ?? []).map((k) => ({
    check: CHECKS[k.id]?.title ?? k.id,
    regulation: k.regulation,
    verdict: k.verdict,
    score: Math.round((k.score ?? 0) * 100),
    flagged: Boolean(k.flagged),
    evidence: k.evidence,
    evidenceVerified: Boolean(k.evidenceVerified),
    rationale: k.rationale,
  }));
}

async function findCaseByKey(issueKey, deps) {
  const key = String(issueKey ?? '').trim().toUpperCase();
  const cases = await deps.repo.listCases();
  const found = cases.find((c) => c.issueKey === key) ?? null;
  if (!found) return null;
  return (await visibleCases([found], deps)).length ? found : null;
}

export async function caseSummary({ issueKey, deps }) {
  const { settings, now } = await context(deps);
  const c = await findCaseByKey(issueKey, deps);
  if (!c) return { issueKey, found: false, message: 'Day Zero has not screened this issue yet. Open the Day Zero panel on the issue and select "Screen now".' };
  const clock = caseClock(c, { now, timeZone: settings.timeZone, soonDays: settings.soonDays });
  return {
    found: true,
    issueKey: c.issueKey,
    summary: c.summary,
    state: c.state,
    status: statusBadge(c, clock).label,
    clock: clockText(c, clock),
    pathway: c.pathway ? PATHWAYS[c.pathway].label : null,
    regulation: c.pathway ? { cite: PATHWAYS[c.pathway].regulation, quote: PATHWAYS[c.pathway].quote } : null,
    awareDate: c.awareAt ? localDate(c.awareAt, settings.timeZone) : null,
    product: c.product,
    checks: checkLines(c),
    missing: c.missing ?? [],
    decision: c.decision
      ? { outcome: c.decision.outcome, by: c.decision.byName, at: c.decision.at, rationale: c.decision.rationale }
      : null,
    note: 'Day Zero flags and documents; a qualified person decides whether an event is reportable.',
  };
}

export async function listOpenClocks({ withinDays = 30, deps }) {
  const { settings, now } = await context(deps);
  const limit = Number.isFinite(Number(withinDays)) ? Number(withinDays) : 30;
  const open = (await deps.repo.listCases()).filter((c) => OPEN.has(c.state));
  return (await visibleCases(open, deps))
    .map((c) => ({ c, clock: caseClock(c, { now, timeZone: settings.timeZone, soonDays: settings.soonDays }) }))
    .filter(({ clock }) => !clock || clock.daysLeft <= limit)
    .sort((a, b) => (a.clock?.daysLeft ?? 9999) - (b.clock?.daysLeft ?? 9999))
    .map(({ c, clock }) => ({
      issueKey: c.issueKey,
      summary: c.summary,
      state: c.state,
      pathway: c.pathway ? PATHWAYS[c.pathway].short : null,
      due: c.due,
      daysLeft: clock ? clock.daysLeft : null,
      status: statusBadge(c, clock).label,
    }));
}

export async function findSimilar({ issueKey, deps, limit = 5 }) {
  const target = await findCaseByKey(issueKey, deps);
  if (!target) return [];
  const product = (target.product ?? '').toLowerCase();
  const checks = new Set((target.screening?.checks ?? []).filter((k) => k.flagged).map((k) => k.id));
  const candidates = (await deps.repo.listCases()).filter(
    (c) => c.issueId !== target.issueId && c.state !== 'screened-clear' && c.state !== 'unscreened',
  );
  return (await visibleCases(candidates, deps))
    .map((c) => {
      const sameProduct = product && (c.product ?? '').toLowerCase() === product;
      const shared = (c.screening?.checks ?? []).filter((k) => k.flagged && checks.has(k.id)).length;
      return { c, rank: (sameProduct ? 10 : 0) + shared };
    })
    .filter((x) => x.rank > 0)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, limit)
    .map(({ c }) => ({ issueKey: c.issueKey, summary: c.summary, product: c.product, state: c.state, decision: c.decision?.outcome ?? null }));
}

export async function screenText({ text, deps }) {
  const { settings, now } = await context(deps);
  const at = new Date(now).toISOString();
  const s = await screenTicket({
    ticket: { key: 'pasted text', created: at, segments: [{ id: 'description', label: 'Pasted text', text: String(text ?? '').slice(0, 12000), at }] },
    chat: deps.chat,
    settings,
    now,
  });
  return {
    outcome: s.outcome,
    reason: s.reason,
    checks: s.checks.map((k) => ({ check: CHECKS[k.id].title, regulation: k.regulation, verdict: k.verdict, score: Math.round(k.score * 100), evidence: k.evidence, rationale: k.rationale })),
    suggestedClock: s.primaryPathway ? `${PATHWAYS[s.primaryPathway].label}, due ${s.due} if the company became aware today` : null,
    missing: s.missing,
    note: 'Nothing was saved. If this text came from a customer, log it as a ticket so the clock and the decision are documented.',
  };
}
