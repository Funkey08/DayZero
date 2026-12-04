import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confusion, wilson } from '../src/core/metrics.js';

test('confusion counts the four cells and the usual rates', () => {
  const m = confusion([
    { label: true, predicted: true },
    { label: true, predicted: true },
    { label: true, predicted: false },
    { label: false, predicted: true },
    { label: false, predicted: false },
    { label: false, predicted: false },
  ]);
  assert.deepEqual({ tp: m.tp, fn: m.fn, fp: m.fp, tn: m.tn }, { tp: 2, fn: 1, fp: 1, tn: 2 });
  assert.ok(Math.abs(m.recall - 2 / 3) < 1e-9);
  assert.ok(Math.abs(m.precision - 2 / 3) < 1e-9);
  assert.ok(Math.abs(m.specificity - 2 / 3) < 1e-9);
});

test('rates are null when their denominator is zero', () => {
  const m = confusion([{ label: false, predicted: false }]);
  assert.equal(m.recall, null);
  assert.equal(m.precision, null);
});

test('wilson gives a 95% interval that contains the estimate and stays inside 0..1', () => {
  const [lo, hi] = wilson(24, 25);
  assert.ok(lo > 0.79 && lo < 0.81, `lo ${lo}`);
  assert.ok(hi > 0.99 && hi <= 1, `hi ${hi}`);
  assert.deepEqual(wilson(0, 0), [null, null]);
});
