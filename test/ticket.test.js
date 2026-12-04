import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toTicket, APP_MARKER } from '../src/core/ticket.js';
import { textToAdf } from '../src/core/adf.js';

const bundle = {
  id: '10042',
  key: 'SUP-7',
  fields: {
    summary: 'Pump question',
    description: textToAdf('My pump alarmed twice.'),
    created: '2026-12-01T10:00:00.000-0500',
    project: { key: 'SUP', name: 'Support' },
    reporter: { displayName: 'Maria Lopez', accountType: 'customer' },
  },
  comments: [
    { id: '1', body: textToAdf('Can you share the serial number?'), created: '2026-12-01T11:00:00.000-0500', author: { displayName: 'Agent Kim', accountType: 'atlassian' }, jsdPublic: true },
    { id: '2', body: textToAdf(`${APP_MARKER} Possible reportable event.`), created: '2026-12-01T11:05:00.000-0500', author: { displayName: 'Day Zero', accountType: 'app' }, jsdPublic: false },
    { id: '3', body: textToAdf('Called her back, she was in the ER.'), created: '2026-12-02T09:00:00.000-0500', author: { displayName: 'Agent Kim', accountType: 'atlassian' }, jsdPublic: false },
  ],
};

test('toTicket turns an issue and its comments into dated, labelled segments', () => {
  const t = toTicket(bundle);
  assert.equal(t.key, 'SUP-7');
  assert.equal(t.created, '2026-12-01T15:00:00.000Z');
  assert.deepEqual(t.segments.map((s) => s.id), ['summary', 'description', 'comment:1', 'comment:3']);
  assert.equal(t.segments[1].text, 'My pump alarmed twice.');
  assert.equal(t.segments[3].at, '2026-12-02T14:00:00.000Z');
  assert.match(t.segments[2].label, /Agent Kim/);
  assert.match(t.segments[2].label, /reply to customer/);
  assert.match(t.segments[3].label, /internal note/);
});

test("toTicket leaves out Day Zero's own comments so the app never screens itself", () => {
  const t = toTicket(bundle);
  assert.ok(!t.segments.some((s) => s.text.includes(APP_MARKER)));
});

test('toTicket copes with a missing description and no comments', () => {
  const t = toTicket({ id: '1', key: 'A-1', fields: { summary: 'Hi', created: '2026-12-01T10:00:00.000Z' } });
  assert.deepEqual(t.segments.map((s) => s.id), ['summary']);
});
