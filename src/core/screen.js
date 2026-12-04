// The Day Zero screen: keyword pre-filter, then one small AI check per
// relevant question, then a recall-first combination of the two.
//
// Design rules
//   * No keywords, no AI call. Every screened ticket still gets a visible
//     "screened, nothing found" record, so a gap is never silent.
//   * A failed or blocked AI call never clears a ticket. It falls back to the
//     keyword evidence and sends the ticket to a person.
//   * Model output and keyword evidence are blended, so a hesitant "no" on a
//     ticket full of strong warning words is still flagged.
//   * The clock starts on the day the warning words first reached the company,
//     which may be a later comment rather than the ticket's creation.

import { prefilter, keywordScore } from './prefilter.js';
import { CHECKS, selectChecks, buildCheckRequest, formatTicket } from './prompts.js';
import { readCheckReply, normalizeCheck, verifyEvidence } from './llm-reply.js';
import { dueDate } from './clock.js';

export const SCREEN_VERSION = 1;
export const FLAG_THRESHOLD = 0.5;
const LLM_WEIGHT = 0.75;

function llmProbability(verdict, confidence) {
  if (verdict === 'yes') return 0.5 + 0.5 * confidence;
  if (verdict === 'no') return 0.5 - 0.5 * confidence;
  return 0.5;
}

async function runCheck(checkId, ticket, chat, hits, model) {
  const check = CHECKS[checkId];
  const relevant = hits.filter((h) => check.categories.includes(h.category));
  const kw = keywordScore(relevant);
  const base = { id: checkId, title: check.title, regulation: check.regulation, keywordScore: kw };
  try {
    const response = await chat(buildCheckRequest(checkId, ticket, model ? { model } : {}));
    const answer = normalizeCheck(readCheckReply(response));
    const score = LLM_WEIGHT * llmProbability(answer.verdict, answer.confidence) + (1 - LLM_WEIGHT) * kw;
    return {
      ...base,
      ...answer,
      status: 'ok',
      score,
      flagged: answer.verdict !== 'no' || score >= FLAG_THRESHOLD,
      evidenceVerified: verifyEvidence(answer.evidence, formatTicket(ticket, 100000)),
      usage: {
        inputTokens: response?.usage?.input_tokens ?? 0,
        outputTokens: response?.usage?.output_tokens ?? 0,
      },
    };
  } catch (error) {
    return {
      ...base,
      status: 'error',
      error: String(error?.message ?? error).slice(0, 300),
      verdict: 'unsure',
      confidence: 0,
      score: kw,
      flagged: true, // never clear a ticket because the AI was unavailable
      evidence: relevant[0]?.snippet ?? '',
      evidenceVerified: false,
      rationale: 'The AI check could not run, so this ticket is flagged on its warning words for a person to review.',
      outcome: 'unknown',
      serious: 'unknown',
      product: '',
      eventDate: null,
      missing: [],
      usage: { inputTokens: 0, outputTokens: 0 },
    };
  }
}

function awarenessFor(ticket, hits, flaggedChecks) {
  const categories = new Set(flaggedChecks.flatMap((c) => CHECKS[c.id].categories));
  const relevant = hits.filter((h) => categories.has(h.category));
  const segmentOrder = new Map((ticket.segments ?? []).map((s, i) => [s.id, i]));
  relevant.sort((a, b) => (segmentOrder.get(a.segmentId) ?? 0) - (segmentOrder.get(b.segmentId) ?? 0));
  const first = relevant[0];
  if (first?.segmentAt) return { awareAt: first.segmentAt, awareSegmentId: first.segmentId };
  return { awareAt: ticket.created ?? null, awareSegmentId: 'description' };
}

/**
 * Screens one ticket.
 * @param {{
 *   ticket: { key?: string, created?: string, segments: { id: string, label?: string, text: string, at?: string }[] },
 *   chat: (request: object) => Promise<object>,
 *   settings?: { packs?: { device?: boolean, drug?: boolean }, timeZone?: string, model?: string },
 *   now?: Date,
 * }} args
 */
export async function screenTicket({ ticket, chat, settings = {}, now = new Date() }) {
  const packs = settings.packs ?? { device: true, drug: true };
  const timeZone = settings.timeZone ?? 'UTC';
  const pf = prefilter(ticket.segments);
  const checkIds = selectChecks(pf.categories, packs);
  const base = {
    version: SCREEN_VERSION,
    screenedAt: new Date(now).toISOString(),
    hits: pf.hits,
    categories: pf.categories,
  };

  if (checkIds.length === 0) {
    return {
      ...base,
      outcome: 'clear',
      reason: 'no-keywords',
      checks: [],
      score: 0,
      awareAt: null,
      awareSegmentId: null,
      pathways: [],
      primaryPathway: null,
      due: null,
      product: '',
      eventDate: null,
      missing: [],
      usage: { calls: 0, inputTokens: 0, outputTokens: 0 },
    };
  }

  const checks = await Promise.all(checkIds.map((id) => runCheck(id, ticket, chat, pf.hits, settings.model)));
  const flagged = checks.filter((c) => c.flagged);
  const outcome = flagged.length > 0 ? 'possible' : 'clear';
  let reason = 'ai-cleared';
  if (flagged.length > 0) reason = flagged.every((c) => c.status === 'error') ? 'fallback' : 'ai-flagged';

  const usage = checks.reduce(
    (acc, c) => ({
      calls: acc.calls + (c.status === 'ok' ? 1 : 0),
      inputTokens: acc.inputTokens + c.usage.inputTokens,
      outputTokens: acc.outputTokens + c.usage.outputTokens,
    }),
    { calls: 0, inputTokens: 0, outputTokens: 0 },
  );

  if (outcome === 'clear') {
    return {
      ...base,
      outcome,
      reason,
      checks,
      score: Math.max(...checks.map((c) => c.score)),
      awareAt: null,
      awareSegmentId: null,
      pathways: [],
      primaryPathway: null,
      due: null,
      product: checks.find((c) => c.product)?.product ?? '',
      eventDate: null,
      missing: [],
      usage,
    };
  }

  const { awareAt, awareSegmentId } = awarenessFor(ticket, pf.hits, flagged);
  const pathwayIds = [
    ...new Set(
      flagged
        .filter((c) => !(c.id === 'drug-ade' && c.serious === 'no'))
        .map((c) => CHECKS[c.id].pathway),
    ),
  ];
  const pathways = awareAt
    ? pathwayIds
        .map((id) => ({ id, due: dueDate({ awareAt, pathway: id, timeZone }) }))
        .sort((a, b) => a.due.localeCompare(b.due))
    : [];

  return {
    ...base,
    outcome,
    reason,
    checks,
    score: Math.max(...flagged.map((c) => c.score)),
    awareAt,
    awareSegmentId,
    pathways,
    primaryPathway: pathways[0]?.id ?? null,
    due: pathways[0]?.due ?? null,
    product: flagged.find((c) => c.product)?.product ?? checks.find((c) => c.product)?.product ?? '',
    eventDate: flagged.find((c) => c.eventDate)?.eventDate ?? null,
    missing: [...new Set(flagged.flatMap((c) => c.missing))],
    usage,
  };
}
