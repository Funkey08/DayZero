import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statusBadge, daysPhrase, issueProperty, legacyLozenge } from '../src/core/present.js';

test('daysPhrase reads naturally', () => {
  assert.equal(daysPhrase(27), '27 days left');
  assert.equal(daysPhrase(1), '1 day left');
  assert.equal(daysPhrase(0), 'due today');
  assert.equal(daysPhrase(-1), '1 day overdue');
  assert.equal(daysPhrase(-3), '3 days overdue');
});

test('badges cover every state', () => {
  assert.deepEqual(statusBadge(null, null), { label: 'Not screened', tone: 'neutral' });
  assert.deepEqual(statusBadge({ state: 'screened-clear' }, null), { label: 'Screened: clear', tone: 'success' });
  assert.deepEqual(statusBadge({ state: 'awaiting-decision' }, { daysLeft: 27, state: 'on-track' }), { label: 'Decide: 27 days left', tone: 'warning' });
  assert.deepEqual(statusBadge({ state: 'awaiting-decision' }, { daysLeft: 2, state: 'due-soon' }), { label: 'Decide: 2 days left', tone: 'danger' });
  assert.deepEqual(statusBadge({ state: 'awaiting-decision' }, null), { label: 'Decide: no clock', tone: 'warning' });
  assert.deepEqual(statusBadge({ state: 'reportable' }, { daysLeft: -1, state: 'overdue' }), { label: 'Report: 1 day overdue', tone: 'danger' });
  assert.deepEqual(statusBadge({ state: 'not-reportable' }, null), { label: 'Not reportable', tone: 'success' });
  assert.deepEqual(statusBadge({ state: 'submitted', submission: { onTime: true } }, null), { label: 'Reported on time', tone: 'success' });
  assert.deepEqual(statusBadge({ state: 'submitted', submission: { onTime: false } }, null), { label: 'Reported late', tone: 'danger' });
});

test('legacyLozenge maps tones to the issue context status types', () => {
  assert.equal(legacyLozenge('danger'), 'removed');
  assert.equal(legacyLozenge('warning'), 'moved');
  assert.equal(legacyLozenge('success'), 'success');
  assert.equal(legacyLozenge('neutral'), 'default');
});

test('issueProperty is a small JQL-friendly summary', () => {
  const p = issueProperty(
    { state: 'awaiting-decision', pathway: 'device-30', due: '2026-12-31', flaggedBy: 'screen', screening: { score: 0.84 } },
    { daysLeft: 27, state: 'on-track' },
    '2026-12-04T15:00:00.000Z',
  );
  assert.deepEqual(p, {
    state: 'awaiting-decision',
    pathway: 'device-30',
    due: '2026-12-31',
    daysLeft: 27,
    clock: 'on-track',
    flaggedBy: 'screen',
    score: 84,
    updated: '2026-12-04T15:00:00.000Z',
  });
});
