// In-app accuracy check. Screens the labelled ticket set with the same code
// and the same Forge LLM the app uses in production, one queued event per
// ticket, and reports recall and precision with their uncertainty. Judges can
// run it themselves; nothing is precomputed.

import { screenTicket } from '../core/screen.js';
import { confusion } from '../core/metrics.js';
import { EVAL_SET } from '../data/eval-set.js';

export function itemToTicket(item) {
  const at = '2026-12-01T15:00:00.000Z';
  const segments = [];
  if (item.summary) segments.push({ id: 'summary', label: 'Summary', text: item.summary, at });
  segments.push({ id: 'description', label: 'Description', text: item.text, at });
  (item.comments ?? []).forEach((text, i) => segments.push({ id: `comment:${i + 1}`, label: 'Comment', text, at }));
  return { key: item.id, created: at, segments };
}

export async function startAccuracyRun({ deps, items = EVAL_SET }) {
  const now = deps.now ? deps.now() : new Date();
  const runId = `run-${new Date(now).getTime()}`;
  await deps.repo.setAccuracyRun({ runId, total: items.length, startedAt: new Date(now).toISOString() });
  const events = items.map((item) => ({
    body: { kind: 'eval', runId, itemId: item.id },
    concurrency: { key: 'dayzero-eval', limit: 4 },
  }));
  for (let i = 0; i < events.length; i += 50) await deps.queue.push(events.slice(i, i + 50));
  return { runId, total: items.length };
}

export async function evaluateItem({ runId, itemId, deps, items = EVAL_SET }) {
  const item = items.find((x) => x.id === itemId);
  if (!item) return null;
  const settings = await deps.repo.getSettings();
  const screening = await screenTicket({
    ticket: itemToTicket(item),
    chat: deps.chat,
    settings: { ...settings, packs: { device: true, drug: true } },
    now: deps.now ? deps.now() : new Date(),
  });
  const result = {
    itemId,
    label: Boolean(item.label),
    predicted: screening.outcome === 'possible',
    reason: screening.reason,
    score: screening.score,
    category: item.category ?? null,
    split: item.split ?? null,
    usage: screening.usage,
  };
  await deps.repo.putEvalResult(runId, itemId, result);
  return result;
}

export async function accuracyReport({ deps }) {
  const run = await deps.repo.getAccuracyRun();
  if (!run) return null;
  const results = await deps.repo.listEvalResults(run.runId);
  const bySplit = {};
  for (const split of [...new Set(results.map((r) => r.split).filter(Boolean))]) {
    bySplit[split] = confusion(results.filter((r) => r.split === split));
  }
  const usage = results.reduce(
    (acc, r) => ({
      calls: acc.calls + (r.usage?.calls ?? 0),
      inputTokens: acc.inputTokens + (r.usage?.inputTokens ?? 0),
      outputTokens: acc.outputTokens + (r.usage?.outputTokens ?? 0),
    }),
    { calls: 0, inputTokens: 0, outputTokens: 0 },
  );
  return {
    runId: run.runId,
    startedAt: run.startedAt,
    total: run.total,
    done: results.length,
    metrics: confusion(results),
    bySplit,
    misses: results.filter((r) => r.label && !r.predicted).map((r) => r.itemId).sort(),
    falseAlarms: results.filter((r) => !r.label && r.predicted).map((r) => r.itemId).sort(),
    keywordOnlyClears: results.filter((r) => r.reason === 'no-keywords').length,
    usage,
  };
}
