// One-click sample data for judges and demos: creates realistic tickets in a
// service project and queues each one for screening.

import { SAMPLE_TICKETS } from '../data/samples.js';

export async function loadSamples({ projectKey, deps, samples = SAMPLE_TICKETS }) {
  const { jira, queue, repo } = deps;
  const now = deps.now ? deps.now() : new Date();
  const created = [];
  for (const s of samples) {
    const { id, key } = await jira.createIssue({ projectKey, summary: s.summary, description: s.description });
    for (const comment of s.comments ?? []) await jira.addComment(id, comment);
    created.push({ id, key, sampleId: s.id, summary: s.summary });
  }
  const events = created.map((c, i) => ({
    body: {
      kind: 'screen',
      issueId: c.id,
      sample: true,
      ...(samples[i].awareDaysAgo ? { awareDaysAgo: samples[i].awareDaysAgo } : {}),
    },
  }));
  for (let i = 0; i < events.length; i += 50) await queue.push(events.slice(i, i + 50));
  const run = { projectKey, at: new Date(now).toISOString(), created };
  await repo.setSampleRun(run);
  return run;
}
