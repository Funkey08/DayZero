import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeJira, fakeStore, fakeQueue, fakeChat, issue } from './fakes.js';
import { createRepo } from '../src/services/repo.js';
import { screenIssue } from '../src/services/screening.js';
import { draftFollowUp, draftNarrative } from '../src/services/drafts.js';
import { getPanelData } from '../src/services/panel.js';
import { caseSummary, listOpenClocks, screenText, findSimilar } from '../src/services/agent.js';
import { highlightParts } from '../src/core/present.js';
import { DRAFT_MODEL } from '../src/core/prompts.js';

function deps({ issues = {}, chat = fakeChat(), now = '2026-12-04T15:00:00.000Z' } = {}) {
  return { jira: fakeJira(issues), repo: createRepo(fakeStore()), queue: fakeQueue(), chat, now: () => new Date(now) };
}

test('highlightParts splits text around hits and merges overlaps', () => {
  const text = 'She was admitted to the hospital today';
  const hits = [
    { start: 8, end: 32, category: 'harm' },
    { start: 24, end: 32, category: 'harm' },
  ];
  assert.deepEqual(highlightParts(text, hits), [
    { text: 'She was ', category: null },
    { text: 'admitted to the hospital', category: 'harm' },
    { text: ' today', category: null },
  ]);
  assert.deepEqual(highlightParts('plain', []), [{ text: 'plain', category: null }]);
});

test('follow-up and narrative drafts use the drafting model and return plain text', async () => {
  const chat = fakeChat(undefined, 'Hello Maria, could you tell us the serial number?');
  const d = deps({ issues: { 1: issue('1', 'SUP-1', 'The pump delivered twice and she needed glucagon.') }, chat });
  await screenIssue({ issueId: '1', deps: d });
  const followUp = await draftFollowUp({ issueId: '1', deps: d });
  assert.match(followUp, /serial number/);
  assert.equal(chat.requests.at(-1).model, DRAFT_MODEL);
  const narrative = await draftNarrative({ issueId: '1', deps: d });
  assert.equal(typeof narrative, 'string');
});

test('panel data carries the case, the clock, highlighted text and the decision options', async () => {
  const d = deps({ issues: { 2: issue('2', 'SUP-2', 'My son needed glucagon after the pump delivered twice.') } });
  await screenIssue({ issueId: '2', deps: d });
  const p = await getPanelData({ issueId: '2', deps: d });
  assert.equal(p.issue.key, 'SUP-2');
  assert.equal(p.caseData.state, 'awaiting-decision');
  assert.equal(p.clock.daysLeft, 27);
  assert.equal(p.badge.label, 'Decide: 27 days left');
  const description = p.segments.find((s) => s.id === 'description');
  assert.ok(description.parts.some((part) => part.category === 'harm' && /glucagon/i.test(part.text)));
  assert.ok(p.pathways.some((x) => x.value === 'device-5wd'));
  assert.ok(p.roles.length >= 5);
  assert.equal(p.complaint.length, 7);
  assert.ok(p.regulations.some((r) => r.cite === '21 CFR 803.20(c)(2)'));
});

test('panel data for an unscreened issue still shows highlighted warning words', async () => {
  const d = deps({ issues: { 3: issue('3', 'SUP-3', 'She fainted at school.') } });
  const p = await getPanelData({ issueId: '3', deps: d });
  assert.equal(p.caseData, null);
  assert.equal(p.badge.label, 'Not screened');
  assert.ok(p.segments.find((s) => s.id === 'description').parts.some((x) => x.category === 'harm'));
});

test('the agent can summarise a case, list due clocks and find similar complaints', async () => {
  const d = deps({
    issues: {
      4: issue('4', 'SUP-4', 'The Aria pump delivered twice and he was hospitalized.'),
      5: issue('5', 'SUP-5', 'Aria pump gave an extra bolus, she needed glucagon.'),
      6: issue('6', 'SUP-6', 'How do I pair my phone?'),
    },
    chat: fakeChat({ verdict: 'yes', confidence: 0.9, evidence: 'delivered twice', rationale: 'Extra delivery.', outcome: 'serious_injury', product: 'Aria pump', missing: ['lot number'] }),
  });
  for (const id of ['4', '5', '6']) await screenIssue({ issueId: id, deps: d });
  const summary = await caseSummary({ issueKey: 'SUP-4', deps: d });
  assert.equal(summary.issueKey, 'SUP-4');
  assert.equal(summary.state, 'awaiting-decision');
  assert.match(summary.clock, /27 days left/);
  assert.deepEqual(summary.missing, ['lot number']);
  const open = await listOpenClocks({ withinDays: 30, deps: d });
  assert.deepEqual(open.map((o) => o.issueKey).sort(), ['SUP-4', 'SUP-5']);
  const similar = await findSimilar({ issueKey: 'SUP-4', deps: d });
  assert.deepEqual(similar.map((s) => s.issueKey), ['SUP-5']);
});

test('screenText screens pasted text without storing anything', async () => {
  const d = deps();
  const r = await screenText({ text: 'Customer: my mother collapsed after the device shocked her twice.', deps: d });
  assert.equal(r.outcome, 'possible');
  assert.ok(r.checks.length >= 1);
  assert.equal((await d.repo.listCases()).length, 0);
});
