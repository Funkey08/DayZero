import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeJira, fakeStore, fakeQueue, fakeChat, issue } from './fakes.js';
import { createRepo } from '../src/services/repo.js';
import { screenIssue } from '../src/services/screening.js';
import { decide } from '../src/services/decisions.js';
import { listCaseRows } from '../src/services/cases.js';
import { listOpenClocks } from '../src/services/agent.js';

async function setup({ visible } = {}) {
  const jira = fakeJira({
    1: issue('1', 'SUP-1', 'She was hospitalized after the pump overheated.', '2026-11-30T15:00:00.000Z'),
    2: issue('2', 'SUP-2', 'Where is my invoice?'),
    3: issue('3', 'SUP-3', 'The alarm never sounded and he passed out.', '2026-11-10T15:00:00.000Z'),
    4: issue('4', 'OPS-1', 'He went to the ER after the shock.'),
  });
  if (visible) jira.visibleIssueIds = async (ids) => new Set(ids.filter((id) => visible.includes(id)));
  const d = { jira, repo: createRepo(fakeStore()), queue: fakeQueue(), chat: fakeChat(), now: () => new Date('2026-12-04T15:00:00.000Z') };
  for (const id of ['1', '2', '3', '4']) await screenIssue({ issueId: id, deps: d });
  await decide({ issueId: '4', input: { outcome: 'not-reportable', rationale: 'ER visit was unrelated to the device, per clinic.', role: 'physician' }, user: { accountId: 'u', name: 'Dr. K' }, deps: d });
  return d;
}

test('open rows are sorted by days left and carry their badge', async () => {
  const d = await setup();
  const { rows, counts } = await listCaseRows({ view: 'open', deps: d });
  assert.deepEqual(rows.map((r) => r.issueKey), ['SUP-3', 'SUP-1']);
  assert.equal(rows[0].daysLeft, 6);
  assert.equal(rows[0].badge.tone, 'danger');
  assert.deepEqual(counts, { open: 2, dueSoon: 1, overdue: 0, decided: 1, clear: 1 });
});

test('views and the project filter narrow the rows', async () => {
  const d = await setup();
  assert.deepEqual((await listCaseRows({ view: 'decided', deps: d })).rows.map((r) => r.issueKey), ['OPS-1']);
  assert.deepEqual((await listCaseRows({ view: 'clear', deps: d })).rows.map((r) => r.issueKey), ['SUP-2']);
  assert.equal((await listCaseRows({ view: 'all', projectKey: 'SUP', deps: d })).rows.length, 3);
});

test('rows and agent lists only include issues the user can see', async () => {
  const d = await setup({ visible: ['1', '2'] });
  assert.deepEqual((await listCaseRows({ view: 'open', deps: d })).rows.map((r) => r.issueKey), ['SUP-1']);
  assert.deepEqual((await listOpenClocks({ withinDays: 60, deps: d })).map((r) => r.issueKey), ['SUP-1']);
});
