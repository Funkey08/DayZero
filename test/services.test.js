import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeJira, fakeStore, fakeQueue, fakeChat, issue } from './fakes.js';
import { createRepo } from '../src/services/repo.js';
import { screenIssue } from '../src/services/screening.js';
import { sweepClocks } from '../src/services/alerts.js';
import { decide, changeAwareness, flagIssue, submitReport, postComplaintRecord } from '../src/services/decisions.js';
import { loadSamples } from '../src/services/samples.js';
import { startAccuracyRun, evaluateItem, accuracyReport } from '../src/services/accuracy.js';
import { APP_MARKER } from '../src/core/ticket.js';

function deps({ issues = {}, chat = fakeChat(), now = '2026-12-04T15:00:00.000Z', settings } = {}) {
  const store = fakeStore(settings ? { settings } : {});
  return {
    jira: fakeJira(issues),
    repo: createRepo(store),
    store,
    queue: fakeQueue(),
    chat,
    now: () => new Date(now),
  };
}

const user = { accountId: 'u1', name: 'Dana Q.' };

test('screening a worrying ticket opens a case, tags the issue and leaves one internal note', async () => {
  const d = deps({ issues: { 100: issue('100', 'SUP-1', 'My son needed glucagon after the pump delivered twice.') } });
  const { caseData, newlyFlagged } = await screenIssue({ issueId: '100', deps: d });
  assert.equal(newlyFlagged, true);
  assert.equal(caseData.state, 'awaiting-decision');
  assert.equal((await d.repo.getCase('100')).state, 'awaiting-decision');
  assert.equal(d.jira.properties['100'].state, 'awaiting-decision');
  assert.equal(d.jira.properties['100'].daysLeft, 27);
  const notes = d.jira.comments['100'];
  assert.equal(notes.length, 1);
  assert.ok(notes[0].text.startsWith(APP_MARKER));
  assert.match(notes[0].text, /due 2026-12-31/);

  await screenIssue({ issueId: '100', deps: d });
  assert.equal(d.jira.comments['100'].length, 1, 'a re-screen does not repeat the note');
});

test('screening a routine ticket records "screened: clear" without a note or an AI call', async () => {
  const chat = fakeChat();
  const d = deps({ issues: { 101: issue('101', 'SUP-2', 'Where can I download my invoice?') }, chat });
  const { caseData } = await screenIssue({ issueId: '101', deps: d });
  assert.equal(caseData.state, 'screened-clear');
  assert.equal(chat.requests.length, 0);
  assert.equal(d.jira.comments['101'], undefined);
  assert.equal(d.jira.properties['101'].state, 'screened-clear');
});

test('sample tickets can start their clock earlier, with the reason recorded', async () => {
  const d = deps({ issues: { 102: issue('102', 'SUP-3', 'She fainted after the pump alarm failed.', '2026-12-04T14:00:00.000Z') } });
  const { caseData } = await screenIssue({ issueId: '102', deps: d, options: { sample: true, awareDaysAgo: 26 } });
  assert.equal(caseData.sample, true);
  assert.equal(caseData.awareAt.slice(0, 10), '2026-11-08');
  assert.match(caseData.audit.at(-1).detail, /Sample data/);
  assert.equal(d.jira.properties['102'].daysLeft, 4);
});

test('the clock sweep warns once per threshold and once when overdue', async () => {
  const d = deps({ issues: { 103: issue('103', 'SUP-4', 'He was hospitalized after the pump overheated.', '2026-11-04T15:00:00.000Z') } });
  await screenIssue({ issueId: '103', deps: d });
  const before = d.jira.comments['103'].length;
  const first = await sweepClocks({ deps: d });
  assert.equal(first.alerted, 1);
  assert.equal(d.jira.comments['103'].length, before + 1);
  assert.match(d.jira.comments['103'].at(-1).text, /due today|days? left/);
  const again = await sweepClocks({ deps: d });
  assert.equal(again.alerted, 0);

  d.now = () => new Date('2026-12-08T15:00:00.000Z');
  const late = await sweepClocks({ deps: d });
  assert.equal(late.alerted, 1);
  assert.match(d.jira.comments['103'].at(-1).text, /overdue/);
  assert.equal(d.jira.properties['103'].clock, 'overdue');
});

test('a decision is stored, noted on the issue and reflected in the issue property', async () => {
  const d = deps({ issues: { 104: issue('104', 'SUP-5', 'The infusion set leaked and she went to urgent care.') } });
  await screenIssue({ issueId: '104', deps: d });
  const c = await decide({
    issueId: '104',
    input: { outcome: 'not-reportable', rationale: 'Urgent care visit was for an unrelated sprain, per follow-up call.', role: 'nurse' },
    user,
    deps: d,
  });
  assert.equal(c.state, 'not-reportable');
  assert.match(d.jira.comments['104'].at(-1).text, /Not reportable/);
  assert.match(d.jira.comments['104'].at(-1).text, /Dana Q\./);
  assert.equal(d.jira.properties['104'].state, 'not-reportable');
  await assert.rejects(
    decide({ issueId: '104', input: { outcome: 'reportable', rationale: 'short' }, user, deps: d }),
    /rationale/,
  );
});

test('awareness changes, manual flags and submissions go through the same audit path', async () => {
  const d = deps({ issues: { 105: issue('105', 'SUP-6', 'Order status please.') } });
  const flagged = await flagIssue({ issueId: '105', input: { reason: 'Customer mentioned a burn on the phone.' }, user, deps: d });
  assert.equal(flagged.state, 'awaiting-decision');
  assert.equal(flagged.flaggedBy, 'person');
  const moved = await changeAwareness({ issueId: '105', input: { awareAt: '2026-12-02T15:00:00.000Z', reason: 'Phone call on Dec 2.' }, user, deps: d });
  assert.equal(moved.due, '2027-01-01');
  const decided = await decide({ issueId: '105', input: { outcome: 'reportable', pathway: 'device-30', rationale: 'Second-degree burn treated at a clinic.' }, user, deps: d });
  assert.equal(decided.state, 'reportable');
  const sent = await submitReport({ issueId: '105', input: { reportNumber: 'MDR-1', submittedAt: '2026-12-20T15:00:00.000Z' }, user, deps: d });
  assert.equal(sent.state, 'submitted');
  assert.equal(sent.submission.onTime, true);
  assert.equal(sent.audit.map((a) => a.action).join(','), 'flagged,awareness-changed,decided,submitted');
});

test('the complaint record is posted as an internal note citing 820.35(a)', async () => {
  const d = deps({ issues: { 106: issue('106', 'SUP-7', 'Lot 4471B pump delivered twice; she needed glucagon.') } });
  await screenIssue({ issueId: '106', deps: d });
  const text = await postComplaintRecord({ issueId: '106', input: { entered: { reply: 'Called customer on Dec 4.' } }, user, deps: d });
  assert.match(text, /820\.35\(a\)/);
  assert.match(text, /Lot 4471B/);
  assert.match(d.jira.comments['106'].at(-1).text, /Called customer on Dec 4\./);
});

test('loading samples creates the tickets and queues each one for screening', async () => {
  const d = deps();
  const samples = [
    { id: 's1', summary: 'Pump question', description: 'She went to the ER.', awareDaysAgo: 3 },
    { id: 's2', summary: 'Invoice', description: 'Where is my invoice?' },
  ];
  const result = await loadSamples({ projectKey: 'SUP', deps: d, samples });
  assert.equal(result.created.length, 2);
  assert.equal(d.queue.pushed.length, 2);
  assert.deepEqual(d.queue.pushed[0].body, { kind: 'screen', issueId: result.created[0].id, sample: true, awareDaysAgo: 3 });
  assert.equal((await d.repo.getSampleRun()).projectKey, 'SUP');
});

test('an accuracy run screens every labelled item and reports recall and precision', async () => {
  const items = [
    { id: 'e1', label: true, text: 'My daughter was hospitalized after the pump delivered too much insulin.' },
    { id: 'e2', label: true, text: 'The alarm never sounded when the line was blocked.' },
    { id: 'e3', label: false, text: 'Please update my shipping address.' },
    { id: 'e4', label: false, text: 'The price increase really hurt.' },
  ];
  const chat = fakeChat((req) =>
    req.messages[1].content.includes('price increase')
      ? { verdict: 'no', confidence: 0.95, evidence: '', rationale: 'Figure of speech.', missing: [] }
      : { verdict: 'yes', confidence: 0.9, evidence: '', rationale: 'Possible event.', missing: [] },
  );
  const d = deps({ chat });
  const run = await startAccuracyRun({ deps: d, items });
  assert.equal(d.queue.pushed.length, 4);
  for (const e of d.queue.pushed) await evaluateItem({ runId: e.body.runId, itemId: e.body.itemId, deps: d, items });
  const report = await accuracyReport({ deps: d });
  assert.equal(report.runId, run.runId);
  assert.equal(report.done, 4);
  assert.equal(report.metrics.recall, 1);
  assert.equal(report.metrics.precision, 1);
  assert.deepEqual(report.misses, []);
});
