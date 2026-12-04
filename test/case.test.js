import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyScreening,
  recordDecision,
  setAwareness,
  flagManually,
  markSubmitted,
  caseClock,
  QUALIFIED_ROLES,
} from '../src/core/case.js';

const issue = { id: '10042', key: 'SUP-7', projectKey: 'SUP', summary: 'Pump question' };
const tz = 'America/New_York';

const possible = (overrides = {}) => ({
  version: 1,
  screenedAt: '2026-12-01T15:05:00.000Z',
  outcome: 'possible',
  reason: 'ai-flagged',
  checks: [{ id: 'device-harm', verdict: 'yes', confidence: 0.9, score: 0.9, status: 'ok', flagged: true }],
  hits: [],
  score: 0.9,
  awareAt: '2026-12-01T15:00:00.000Z',
  awareSegmentId: 'description',
  pathways: [{ id: 'device-30', due: '2026-12-31' }],
  primaryPathway: 'device-30',
  due: '2026-12-31',
  product: 'Aria pump',
  eventDate: null,
  missing: ['serial number'],
  usage: { calls: 1, inputTokens: 900, outputTokens: 80 },
  ...overrides,
});

const clear = () => ({ ...possible(), outcome: 'clear', reason: 'no-keywords', checks: [], pathways: [], primaryPathway: null, due: null, awareAt: null, awareSegmentId: null, missing: [] });

test('a first possible screening opens a case awaiting a decision, with an audit entry', () => {
  const c = applyScreening({ existing: null, issue, screening: possible(), timeZone: tz });
  assert.equal(c.state, 'awaiting-decision');
  assert.equal(c.issueKey, 'SUP-7');
  assert.equal(c.pathway, 'device-30');
  assert.equal(c.due, '2026-12-31');
  assert.equal(c.audit.length, 1);
  assert.equal(c.audit[0].action, 'screened');
  assert.match(c.audit[0].detail, /30-day MDR/);
});

test('a clear screening is recorded as screened with nothing found', () => {
  const c = applyScreening({ existing: null, issue, screening: clear(), timeZone: tz });
  assert.equal(c.state, 'screened-clear');
  assert.equal(c.due, null);
  assert.match(c.audit[0].detail, /nothing found/i);
});

test('re-screening never moves an existing clock later', () => {
  const first = applyScreening({ existing: null, issue, screening: possible(), timeZone: tz });
  const later = possible({ awareAt: '2026-12-05T15:00:00.000Z', due: '2027-01-04', pathways: [{ id: 'device-30', due: '2027-01-04' }] });
  const c = applyScreening({ existing: first, issue, screening: later, timeZone: tz });
  assert.equal(c.awareAt, '2026-12-01T15:00:00.000Z');
  assert.equal(c.due, '2026-12-31');
  assert.equal(c.audit.length, 2);
});

test('a clear re-screen does not close an open case', () => {
  const first = applyScreening({ existing: null, issue, screening: possible(), timeZone: tz });
  const c = applyScreening({ existing: first, issue, screening: clear(), timeZone: tz });
  assert.equal(c.state, 'awaiting-decision');
});

test('a decision needs an outcome, a rationale and, for "not reportable", a qualified role', () => {
  const open = applyScreening({ existing: null, issue, screening: possible(), timeZone: tz });
  const by = { accountId: 'u1', name: 'Dana Q.' };
  assert.throws(() => recordDecision(open, { outcome: 'maybe', rationale: 'x'.repeat(30), by }), /outcome/);
  assert.throws(() => recordDecision(open, { outcome: 'not-reportable', rationale: 'too short', role: 'nurse', by }), /rationale/);
  assert.throws(() => recordDecision(open, { outcome: 'not-reportable', rationale: 'The pump logs show no delivery error at all.', by }), /role/);
  assert.ok(QUALIFIED_ROLES.some((r) => r.value === 'biomedical-engineer'));
});

test('a "not reportable" decision stores who, when, why and the screening it was based on', () => {
  const open = applyScreening({ existing: null, issue, screening: possible(), timeZone: tz });
  const c = recordDecision(open, {
    outcome: 'not-reportable',
    rationale: 'Pump logs show the second bolus was requested by the user; no injury occurred.',
    role: 'risk-manager',
    by: { accountId: 'u1', name: 'Dana Q.' },
    now: '2026-12-03T16:00:00.000Z',
  });
  assert.equal(c.state, 'not-reportable');
  assert.equal(c.decision.byName, 'Dana Q.');
  assert.equal(c.decision.role, 'risk-manager');
  assert.equal(c.decision.at, '2026-12-03T16:00:00.000Z');
  assert.equal(c.decision.basedOnScreenedAt, '2026-12-01T15:05:00.000Z');
  assert.equal(c.audit.at(-1).action, 'decided');
});

test('a "reportable" decision may choose the 5-work-day pathway and recomputes the due date', () => {
  const open = applyScreening({ existing: null, issue, screening: possible(), timeZone: tz });
  const c = recordDecision(open, {
    outcome: 'reportable',
    pathway: 'device-5wd',
    rationale: 'Remedial action is needed across the lot; five-day report.',
    by: { accountId: 'u2', name: 'Sam R.' },
    now: '2026-12-02T15:00:00.000Z',
    timeZone: tz,
  });
  assert.equal(c.state, 'reportable');
  assert.equal(c.pathway, 'device-5wd');
  assert.equal(c.due, '2026-12-08');
});

test('new warning information after a "not reportable" decision reopens the case', () => {
  const open = applyScreening({ existing: null, issue, screening: possible(), timeZone: tz });
  const decided = recordDecision(open, {
    outcome: 'not-reportable',
    rationale: 'Customer confirmed the extra bolus was requested manually.',
    role: 'nurse',
    by: { accountId: 'u1', name: 'Dana Q.' },
    now: '2026-12-03T16:00:00.000Z',
  });
  const update = possible({ screenedAt: '2026-12-09T10:00:00.000Z', awareAt: '2026-12-09T09:00:00.000Z', awareSegmentId: 'comment:3' });
  const c = applyScreening({ existing: decided, issue, screening: update, timeZone: tz });
  assert.equal(c.state, 'awaiting-decision');
  assert.equal(c.audit.at(-1).action, 'reopened');
  assert.equal(c.previousDecisions.length, 1);
});

test('the awareness date can be moved earlier with a reason, and the due date follows', () => {
  const open = applyScreening({ existing: null, issue, screening: possible(), timeZone: tz });
  const c = setAwareness(open, {
    awareAt: '2026-11-28T14:00:00.000Z',
    reason: 'Customer first reported this by phone on Nov 28.',
    by: { accountId: 'u1', name: 'Dana Q.' },
    timeZone: tz,
  });
  assert.equal(c.due, '2026-12-28');
  assert.equal(c.awarenessSource, 'manual');
  assert.throws(() => setAwareness(open, { awareAt: '2026-11-28T14:00:00.000Z', reason: '', by: {}, timeZone: tz }), /reason/);
});

test('a person can flag a ticket the screen did not catch', () => {
  const quiet = applyScreening({ existing: null, issue, screening: clear(), timeZone: tz });
  const c = flagManually(quiet, {
    reason: 'Customer mentioned a burn on the phone.',
    by: { accountId: 'u1', name: 'Dana Q.' },
    now: '2026-12-02T12:00:00.000Z',
    timeZone: tz,
  });
  assert.equal(c.state, 'awaiting-decision');
  assert.equal(c.pathway, 'device-30');
  assert.equal(c.awareAt, '2026-12-02T12:00:00.000Z');
  assert.equal(c.due, '2027-01-01');
  assert.equal(c.flaggedBy, 'person');
});

test('marking a report as submitted records whether it was on time', () => {
  const open = applyScreening({ existing: null, issue, screening: possible(), timeZone: tz });
  const decided = recordDecision(open, {
    outcome: 'reportable',
    pathway: 'device-30',
    rationale: 'Serious injury: rescue medication was needed.',
    by: { accountId: 'u2', name: 'Sam R.' },
    now: '2026-12-02T15:00:00.000Z',
    timeZone: tz,
  });
  const c = markSubmitted(decided, { reportNumber: 'MDR-2026-0042', submittedAt: '2026-12-20T15:00:00.000Z', by: { accountId: 'u2', name: 'Sam R.' }, timeZone: tz });
  assert.equal(c.state, 'submitted');
  assert.equal(c.submission.onTime, true);
  assert.throws(() => markSubmitted(open, { reportNumber: 'x', submittedAt: '2026-12-20T15:00:00.000Z', by: {}, timeZone: tz }), /reportable/);
});

test('caseClock reports the clock only for open or reportable cases', () => {
  const open = applyScreening({ existing: null, issue, screening: possible(), timeZone: tz });
  const s = caseClock(open, { now: '2026-12-04T15:00:00.000Z', timeZone: tz });
  assert.equal(s.dayNumber, 3);
  assert.equal(s.daysLeft, 27);
  const quiet = applyScreening({ existing: null, issue, screening: clear(), timeZone: tz });
  assert.equal(caseClock(quiet, { now: '2026-12-04T15:00:00.000Z', timeZone: tz }), null);
});
