import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractJson, readCheckReply, normalizeCheck, verifyEvidence } from '../src/core/llm-reply.js';

test('extractJson reads a bare JSON object', () => {
  assert.deepEqual(extractJson('{"verdict":"yes"}'), { verdict: 'yes' });
});

test('extractJson reads JSON wrapped in prose and a code fence', () => {
  const text = 'Here is my answer:\n```json\n{"verdict": "no", "confidence": 0.8}\n```\nThanks';
  assert.deepEqual(extractJson(text), { verdict: 'no', confidence: 0.8 });
});

test('extractJson returns null when there is no JSON', () => {
  assert.equal(extractJson('I cannot help with that.'), null);
});

test('readCheckReply prefers the structured tool call arguments', () => {
  const response = {
    choices: [
      {
        finish_reason: 'tool_use',
        message: {
          role: 'assistant',
          content: '',
          tool_calls: [{ id: 't1', type: 'function', index: 0, function: { name: 'record_screening', arguments: { verdict: 'yes', confidence: 0.9 } } }],
        },
      },
    ],
  };
  assert.deepEqual(readCheckReply(response), { verdict: 'yes', confidence: 0.9 });
});

test('readCheckReply accepts tool arguments sent as a JSON string', () => {
  const response = { choices: [{ message: { tool_calls: [{ function: { name: 'record_screening', arguments: '{"verdict":"unsure"}' } }] } }] };
  assert.deepEqual(readCheckReply(response), { verdict: 'unsure' });
});

test('readCheckReply falls back to JSON in the text content, including content parts', () => {
  const response = { choices: [{ message: { content: [{ type: 'text', text: '{"verdict":"no"}' }] } }] };
  assert.deepEqual(readCheckReply(response), { verdict: 'no' });
});

test('normalizeCheck clamps values and repairs unknown verdicts to unsure', () => {
  const n = normalizeCheck({ verdict: 'maybe', confidence: 7, missing: ['a', 3, 'b'], evidence: 'x'.repeat(500) });
  assert.equal(n.verdict, 'unsure');
  assert.equal(n.confidence, 1);
  assert.deepEqual(n.missing, ['a', 'b']);
  assert.ok(n.evidence.length <= 300);
});

test('normalizeCheck fills defaults for an empty reply', () => {
  const n = normalizeCheck(null);
  assert.equal(n.verdict, 'unsure');
  assert.equal(n.confidence, 0.5);
  assert.deepEqual(n.missing, []);
  assert.equal(n.evidence, '');
});

test('verifyEvidence confirms quotes that appear in the ticket, ignoring case and spacing', () => {
  const ticket = 'The pump  delivered TWICE and she went to the ER.';
  assert.equal(verifyEvidence('pump delivered twice', ticket), true);
  assert.equal(verifyEvidence('pump exploded', ticket), false);
  assert.equal(verifyEvidence('', ticket), false);
});

test('verifyEvidence tolerates an ellipsis between two genuine fragments', () => {
  const ticket = 'The pump delivered twice. Later that night she went to the ER.';
  assert.equal(verifyEvidence('delivered twice ... went to the ER', ticket), true);
  assert.equal(verifyEvidence('delivered twice ... went to surgery', ticket), false);
});
