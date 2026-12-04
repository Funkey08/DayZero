// Storage layout, on top of a minimal key-value interface:
//   get(key), set(key, value), delete(key), listByPrefix(prefix)
// The Forge implementation lives in src/forge/kvs-store.js; tests use an
// in-memory map.

import { mergeSettings } from '../core/settings.js';

const MAX_HITS = 40;
const MAX_AUDIT = 200;

function trimCase(c) {
  const screening = c.screening
    ? { ...c.screening, hits: (c.screening.hits ?? []).slice(0, MAX_HITS) }
    : c.screening;
  return { ...c, screening, audit: (c.audit ?? []).slice(-MAX_AUDIT) };
}

export function createRepo(store) {
  return {
    async getCase(issueId) {
      return (await store.get(`case:${issueId}`)) ?? null;
    },
    async putCase(c) {
      const trimmed = trimCase(c);
      await store.set(`case:${c.issueId}`, trimmed);
      return trimmed;
    },
    async listCases() {
      return (await store.listByPrefix('case:')).map((r) => r.value);
    },
    async getSettings() {
      return mergeSettings(await store.get('settings'));
    },
    async saveSettings(input) {
      const merged = mergeSettings(input);
      await store.set('settings', merged);
      return merged;
    },
    async getSampleRun() {
      return (await store.get('sample:run')) ?? null;
    },
    async setSampleRun(run) {
      await store.set('sample:run', run);
    },
    async getAccuracyRun() {
      return (await store.get('eval:run')) ?? null;
    },
    async setAccuracyRun(run) {
      await store.set('eval:run', run);
    },
    async putEvalResult(runId, itemId, result) {
      await store.set(`evalres:${runId}:${itemId}`, result);
    },
    async listEvalResults(runId) {
      return (await store.listByPrefix(`evalres:${runId}:`)).map((r) => r.value);
    },
  };
}
