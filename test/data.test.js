import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EVAL_SET } from '../src/data/eval-set.js';
import { SAMPLE_TICKETS } from '../src/data/samples.js';

test('the labelled set has unique ids, both labels, and a balanced dev/test split', () => {
  const ids = new Set(EVAL_SET.map((x) => x.id));
  assert.equal(ids.size, EVAL_SET.length);
  assert.ok(EVAL_SET.length >= 60);
  for (const split of ['dev', 'test']) {
    const part = EVAL_SET.filter((x) => x.split === split);
    assert.ok(part.filter((x) => x.label).length >= 14, `${split} needs reportable items`);
    assert.ok(part.filter((x) => !x.label).length >= 14, `${split} needs routine items`);
  }
});

test('every labelled item says where it came from and why it has its label', () => {
  for (const x of EVAL_SET) {
    assert.ok(x.text && x.text.length > 20, x.id);
    assert.ok(['device-harm', 'device-malfunction', 'drug', 'routine', 'hard-negative'].includes(x.category), x.id);
    assert.equal(x.label, ['device-harm', 'device-malfunction', 'drug'].includes(x.category), x.id);
    assert.ok(x.source, `${x.id} needs a source`);
    assert.ok(x.why && x.why.length > 10, `${x.id} needs a reason for its label`);
  }
});

test('items rewritten from public FDA reports cite the MDR report key', () => {
  const fromFda = EVAL_SET.filter((x) => x.source.startsWith('openFDA'));
  assert.ok(fromFda.length >= 10);
  for (const x of fromFda) assert.match(x.source, /MDR report key \d+/);
});

test('the sample tickets mix hidden reportable events with routine requests', () => {
  assert.equal(SAMPLE_TICKETS.length, 12);
  assert.equal(new Set(SAMPLE_TICKETS.map((s) => s.id)).size, 12);
  assert.ok(SAMPLE_TICKETS.filter((s) => s.expect === 'possible').length >= 4);
  assert.ok(SAMPLE_TICKETS.filter((s) => s.expect === 'clear').length >= 5);
  assert.ok(SAMPLE_TICKETS.some((s) => s.comments?.length && s.expect === 'possible'), 'one event should surface only in a comment');
  for (const s of SAMPLE_TICKETS) assert.ok(s.summary && s.description, s.id);
});

test('sample tickets and labelled items do not overlap', () => {
  const evalTexts = new Set(EVAL_SET.map((x) => x.text));
  for (const s of SAMPLE_TICKETS) assert.ok(!evalTexts.has(s.description), s.id);
});
