import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  usFederalHolidays,
  localDate,
  dueDate,
  clockStatus,
  PATHWAYS,
} from '../src/core/clock.js';

test('the 2026 federal holidays include the moving Monday holidays and the observed Fourth of July', () => {
  const days = usFederalHolidays(2026);
  for (const d of ['2026-01-01', '2026-01-19', '2026-02-16', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-10-12', '2026-11-11', '2026-11-26', '2026-12-25']) {
    assert.ok(days.has(d), `missing ${d}`);
  }
  assert.ok(!days.has('2026-07-04'), 'Saturday holiday is observed on the Friday before');
});

test('a Saturday New Year is observed on the last Friday of the previous year', () => {
  assert.ok(usFederalHolidays(2027).has('2027-12-31'));
});

test('localDate uses the company time zone, not UTC', () => {
  assert.equal(localDate('2026-12-02T03:00:00Z', 'America/New_York'), '2026-12-01');
  assert.equal(localDate('2026-12-02T03:00:00Z', 'UTC'), '2026-12-02');
});

test('the device 30-day clock ends 30 calendar days after the day of awareness', () => {
  assert.equal(dueDate({ awareAt: '2026-12-01T15:00:00Z', pathway: 'device-30', timeZone: 'America/New_York' }), '2026-12-31');
});

test('the drug 15-day alert clock ends 15 calendar days after receipt', () => {
  assert.equal(dueDate({ awareAt: '2026-12-01T15:00:00Z', pathway: 'drug-15', timeZone: 'America/New_York' }), '2026-12-16');
});

test('the 5-work-day clock skips weekends and Christmas', () => {
  // Wed Dec 23 -> Thu 24 (1), Fri 25 holiday, Mon 28 (2), Tue 29 (3), Wed 30 (4), Thu 31 (5)
  assert.equal(dueDate({ awareAt: '2026-12-23T15:00:00Z', pathway: 'device-5wd', timeZone: 'America/New_York' }), '2026-12-31');
});

test('the 5-work-day clock skips an observed holiday', () => {
  // Wed Jul 1 -> Thu 2 (1), Fri 3 observed holiday, Mon 6 (2) ... Thu 9 (5)
  assert.equal(dueDate({ awareAt: '2026-07-01T15:00:00Z', pathway: 'device-5wd', timeZone: 'America/New_York' }), '2026-07-09');
});

test('an unknown pathway is rejected', () => {
  assert.throws(() => dueDate({ awareAt: '2026-12-01T15:00:00Z', pathway: 'device-99', timeZone: 'UTC' }), /pathway/);
});

test('every pathway names its regulation and length', () => {
  assert.equal(PATHWAYS['device-30'].days, 30);
  assert.equal(PATHWAYS['device-5wd'].workDays, 5);
  assert.equal(PATHWAYS['drug-15'].days, 15);
  for (const p of Object.values(PATHWAYS)) assert.match(p.regulation, /CFR/);
});

test('clockStatus reports day number, days left and an on-track state', () => {
  const s = clockStatus({ awareDate: '2026-12-01', due: '2026-12-31', now: '2026-12-04T15:00:00Z', timeZone: 'America/New_York' });
  assert.equal(s.dayNumber, 3);
  assert.equal(s.totalDays, 30);
  assert.equal(s.daysLeft, 27);
  assert.equal(s.state, 'on-track');
});

test('clockStatus marks the last week as due soon, the due date as due today, and later as overdue', () => {
  const base = { awareDate: '2026-12-01', due: '2026-12-31', timeZone: 'America/New_York' };
  assert.equal(clockStatus({ ...base, now: '2026-12-26T15:00:00Z' }).state, 'due-soon');
  assert.equal(clockStatus({ ...base, now: '2026-12-31T15:00:00Z' }).state, 'due-today');
  const late = clockStatus({ ...base, now: '2027-01-02T15:00:00Z' });
  assert.equal(late.state, 'overdue');
  assert.equal(late.daysLeft, -2);
});
