import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prefilter, keywordScore } from '../src/core/prefilter.js';

const seg = (text, id = 'description', at = '2026-12-01T15:00:00.000Z') => ({ id, text, at });

test('a routine ticket produces no hits', () => {
  const result = prefilter([seg('How do I reset my password for the companion app?')]);
  assert.equal(result.matched, false);
  assert.deepEqual(result.hits, []);
});

test('a harm phrase is found with its segment, offsets and a readable snippet', () => {
  const text = 'After the update my daughter was taken to the emergency room last night.';
  const result = prefilter([seg(text)]);
  assert.equal(result.matched, true);
  const hit = result.hits.find((h) => h.category === 'harm');
  assert.ok(hit, 'expected a harm hit');
  assert.equal(hit.segmentId, 'description');
  assert.equal(text.slice(hit.start, hit.end).toLowerCase(), 'emergency room');
  assert.match(hit.snippet, /emergency room/);
});

test('"ER" is matched only as the capitalised abbreviation', () => {
  assert.equal(prefilter([seg('We ended up in the ER at 2am.')]).matched, true);
  assert.equal(prefilter([seg('er, not sure which version I have')]).matched, false);
});

test('an alarm that did not sound is a malfunction signal', () => {
  const result = prefilter([seg("The occlusion alarm didn't go off and the cannula was kinked.")]);
  const categories = new Set(result.hits.map((h) => h.category));
  assert.ok(categories.has('malfunction'));
});

test('past-tense alarm failures and blocked lines are malfunction signals', () => {
  for (const text of ['The alarm never sounded.', 'No alert appeared on the receiver.', 'The line was blocked for hours.', 'The tubing got clogged overnight.']) {
    assert.ok(prefilter([seg(text)]).hits.some((h) => h.category === 'malfunction'), text);
  }
});

test('decimal dose mismatches, changed rates and self-harm thoughts are signals', () => {
  const cases = [
    ['The app showed 2.0 units but the pump says 20 were delivered.', 'malfunction'],
    ['My basal rate changed to 1.5 units an hour instead of 0.15.', 'malfunction'],
    ['I have been having thoughts of hurting myself.', 'drug'],
  ];
  for (const [text, category] of cases) {
    assert.ok(prefilter([seg(text)]).hits.some((h) => h.category === category), text);
  }
});

test('a reaction after taking a medicine is a drug signal', () => {
  const result = prefilter([seg('I broke out in hives two days after taking the new tablets.')]);
  assert.ok(result.hits.some((h) => h.category === 'drug'));
});

test('negated harm is still reported but marked as negated', () => {
  const result = prefilter([seg('The pump gave a double bolus, luckily no one was hurt.')]);
  const hurt = result.hits.find((h) => h.term === 'hurt');
  assert.ok(hurt, 'expected the word "hurt" to be found');
  assert.equal(hurt.negated, true);
  assert.ok(result.hits.some((h) => h.category === 'malfunction' && h.negated === false));
});

test('an earlier negation in another clause does not negate a later harm word', () => {
  const result = prefilter([seg('The alarm did not sound and she was hurt.')]);
  const hurt = result.hits.find((h) => h.term === 'hurt');
  assert.equal(hurt.negated, false);
});

test('negation a few words before the term is detected', () => {
  const result = prefilter([seg('There were no reports of patient injury.')]);
  assert.equal(result.hits.find((h) => h.term === 'injury').negated, true);
});

test('an app crash on a settings screen is not a signal', () => {
  assert.equal(prefilter([seg('The app crashed when I opened the settings screen.')]).matched, false);
});

test('a crash during therapy is a malfunction signal', () => {
  assert.equal(prefilter([seg('The pump crashed during the infusion and restarted.')]).matched, true);
});

test('hits from several segments keep their own segment ids, in segment order', () => {
  const result = prefilter([
    seg('Sensor keeps falling off, can you send tape?', 'description', '2026-12-01T10:00:00.000Z'),
    seg('Update: she fainted at school and the nurse called 911.', 'comment:10042', '2026-12-03T09:00:00.000Z'),
  ]);
  assert.equal(result.matched, true);
  assert.ok(result.hits.every((h) => h.segmentId === 'comment:10042'));
  assert.equal(result.firstHitSegmentId, 'comment:10042');
});

test('keywordScore combines distinct terms with a noisy-or and discounts negated hits', () => {
  assert.equal(keywordScore([]), 0);
  const one = keywordScore([{ term: 'a', weight: 0.6, negated: false }]);
  assert.ok(Math.abs(one - 0.6) < 1e-9);
  const two = keywordScore([
    { term: 'a', weight: 0.6, negated: false },
    { term: 'b', weight: 0.5, negated: false },
  ]);
  assert.ok(Math.abs(two - 0.8) < 1e-9);
  const repeated = keywordScore([
    { term: 'a', weight: 0.6, negated: false },
    { term: 'a', weight: 0.6, negated: false },
  ]);
  assert.ok(Math.abs(repeated - 0.6) < 1e-9);
  const negated = keywordScore([{ term: 'a', weight: 0.6, negated: true }]);
  assert.ok(negated < 0.6 && negated > 0);
});
