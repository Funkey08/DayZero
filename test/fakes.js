// In-memory stand-ins for Jira, Forge storage, the async queue and the LLM,
// used to test the services without a Forge site.
import { textToAdf } from '../src/core/adf.js';

export function fakeJira(issues = {}) {
  const comments = {};
  const properties = {};
  const created = [];
  let next = 20000;
  return {
    issues,
    comments,
    properties,
    created,
    async getIssueBundle(issueId) {
      const issue = issues[issueId] ?? Object.values(issues).find((i) => i.key === issueId);
      if (!issue) throw new Error(`No issue ${issueId}`);
      return { ...issue, comments: [...(issue.comments ?? []), ...(comments[issue.id] ?? []).map((c) => c.raw)] };
    },
    async addInternalComment(issueId, text) {
      const id = String(next++);
      comments[issueId] = comments[issueId] ?? [];
      comments[issueId].push({ text, raw: { id, body: textToAdf(text), created: new Date().toISOString(), author: { displayName: 'Day Zero', accountType: 'app' }, jsdPublic: false } });
      return { id };
    },
    async setIssueProperty(issueId, value) {
      properties[issueId] = value;
    },
    async createIssue({ projectKey, summary, description }) {
      const id = String(next++);
      const key = `${projectKey}-${created.length + 1}`;
      issues[id] = {
        id,
        key,
        fields: { summary, description: textToAdf(description), created: new Date().toISOString(), project: { key: projectKey } },
        comments: [],
      };
      created.push({ id, key, summary });
      return { id, key };
    },
    async addComment(issueId, text) {
      return this.addInternalComment(issueId, text);
    },
    async listServiceProjects() {
      return [{ id: '1', key: 'SUP', name: 'Support' }];
    },
  };
}

export function fakeStore(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    async get(key) {
      return data.has(key) ? structuredClone(data.get(key)) : undefined;
    },
    async set(key, value) {
      data.set(key, structuredClone(value));
    },
    async delete(key) {
      data.delete(key);
    },
    async listByPrefix(prefix) {
      return [...data.entries()].filter(([k]) => k.startsWith(prefix)).map(([key, value]) => ({ key, value: structuredClone(value) }));
    },
  };
}

export function fakeQueue() {
  const pushed = [];
  return {
    pushed,
    async push(events) {
      pushed.push(...(Array.isArray(events) ? events : [events]));
      return { jobId: `job-${pushed.length}` };
    },
  };
}

/** A chat stub that answers every check with the same structured reply. */
export function fakeChat(answer = { verdict: 'yes', confidence: 0.9, evidence: '', rationale: 'Looks like an injury.', outcome: 'serious_injury', missing: [] }, text = 'Draft text.') {
  const requests = [];
  const chat = async (req) => {
    requests.push(req);
    if (!req.tools) return { choices: [{ message: { role: 'assistant', content: text } }], usage: { input_tokens: 500, output_tokens: 100 } };
    const a = typeof answer === 'function' ? answer(req) : answer;
    if (a instanceof Error) throw a;
    return {
      choices: [{ message: { role: 'assistant', content: '', tool_calls: [{ id: 't', type: 'function', index: 0, function: { name: 'record_screening', arguments: a } }] } }],
      usage: { input_tokens: 900, output_tokens: 80 },
    };
  };
  chat.requests = requests;
  return chat;
}

export function issue(id, key, description, created = '2026-12-01T15:00:00.000Z', extra = {}) {
  return {
    id,
    key,
    fields: { summary: extra.summary ?? 'Support request', description: textToAdf(description), created, project: { key: key.split('-')[0] }, reporter: { displayName: 'Maria Lopez' } },
    comments: extra.comments ?? [],
  };
}
