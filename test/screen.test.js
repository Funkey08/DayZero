import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenTicket, FLAG_THRESHOLD } from '../src/core/screen.js';

const reply = (args) => ({
  choices: [{ message: { role: 'assistant', content: '', tool_calls: [{ id: 't', type: 'function', index: 0, function: { name: 'record_screening', arguments: args } }] } }],
  usage: { input_tokens: 900, output_tokens: 80 },
});

function fakeChat(byCheck) {
  const calls = [];
  const chat = async (req) => {
    const question = req.messages[1].content;
    const id = question.includes('malfunctioned, and') ? 'device-malfunction' : question.includes('adverse drug experience with') ? 'drug-ade' : 'device-harm';
    calls.push(id);
    const answer = byCheck[id];
    if (answer instanceof Error) throw answer;
    return reply(answer ?? { verdict: 'no', confidence: 0.9, evidence: '', rationale: 'Unrelated.', missing: [] });
  };
  return { chat, calls };
}

const ticket = (description, comments = []) => ({
  key: 'SUP-7',
  created: '2026-12-01T15:00:00.000Z',
  segments: [
    { id: 'summary', label: 'Summary', text: 'Question about my pump', at: '2026-12-01T15:00:00.000Z' },
    { id: 'description', label: 'Description', text: description, at: '2026-12-01T15:00:00.000Z' },
    ...comments.map((c, i) => ({ id: `comment:${i + 1}`, label: 'Comment', text: c.text, at: c.at })),
  ],
});

const settings = { packs: { device: true, drug: false }, timeZone: 'America/New_York' };

test('a ticket with no warning words is cleared without calling the model', async () => {
  const { chat, calls } = fakeChat({});
  const result = await screenTicket({ ticket: ticket('How do I change the display language?'), chat, settings });
  assert.equal(result.outcome, 'clear');
  assert.equal(result.reason, 'no-keywords');
  assert.equal(calls.length, 0);
  assert.equal(result.usage.calls, 0);
});

test('a flagged injury opens a 30-day clock from the day the words appeared', async () => {
  const { chat, calls } = fakeChat({
    'device-harm': { verdict: 'yes', confidence: 0.85, evidence: 'needed glucagon', rationale: 'Rescue medication after a pump event.', outcome: 'serious_injury', product: 'Aria pump', missing: ['device serial number'] },
  });
  const result = await screenTicket({ ticket: ticket('My son needed glucagon after the pump delivered twice.'), chat, settings });
  assert.deepEqual(calls.sort(), ['device-harm', 'device-malfunction']);
  assert.equal(result.outcome, 'possible');
  assert.equal(result.reason, 'ai-flagged');
  assert.equal(result.awareAt, '2026-12-01T15:00:00.000Z');
  assert.equal(result.primaryPathway, 'device-30');
  assert.equal(result.due, '2026-12-31');
  assert.equal(result.product, 'Aria pump');
  assert.deepEqual(result.missing, ['device serial number']);
  const harm = result.checks.find((c) => c.id === 'device-harm');
  assert.equal(harm.evidenceVerified, true);
  assert.ok(harm.score >= FLAG_THRESHOLD);
});

test('a confident "no" from every check clears the ticket and keeps the reasons', async () => {
  const { chat } = fakeChat({
    'device-harm': { verdict: 'no', confidence: 0.95, evidence: '', rationale: 'The word "hurt" refers to the price.', missing: [] },
  });
  const result = await screenTicket({ ticket: ticket('The renewal price really hurt this year, can I get a discount?'), chat, settings });
  assert.equal(result.outcome, 'clear');
  assert.equal(result.reason, 'ai-cleared');
  assert.match(result.checks[0].rationale, /price/);
});

test('when the model call fails the ticket is flagged for a person instead of being cleared', async () => {
  const { chat } = fakeChat({ 'device-harm': new Error('Request blocked by moderation') });
  const result = await screenTicket({ ticket: ticket('She was taken to the emergency room.'), chat, settings });
  assert.equal(result.outcome, 'possible');
  assert.equal(result.reason, 'fallback');
  const harm = result.checks.find((c) => c.id === 'device-harm');
  assert.equal(harm.status, 'error');
  assert.match(harm.error, /moderation/);
});

test('a hesitant "no" is overruled by strong keyword evidence', async () => {
  const { chat } = fakeChat({
    'device-harm': { verdict: 'no', confidence: 0.2, evidence: '', rationale: 'Probably unrelated.', missing: [] },
  });
  const result = await screenTicket({ ticket: ticket('He passed out and the paramedics came; the pump was beeping.'), chat, settings });
  assert.equal(result.outcome, 'possible');
});

test('awareness starts when the signal first appears, even in a later comment', async () => {
  const { chat } = fakeChat({ 'device-harm': { verdict: 'yes', confidence: 0.8, evidence: 'fainted at school', rationale: 'Loss of consciousness.', outcome: 'serious_injury', missing: [] } });
  const t = ticket('Sensor keeps falling off, can you send more tape?', [
    { text: 'Thanks for the tape. Also, she fainted at school on Monday.', at: '2026-12-10T14:00:00.000Z' },
  ]);
  const result = await screenTicket({ ticket: t, chat, settings });
  assert.equal(result.awareSegmentId, 'comment:1');
  assert.equal(result.awareAt, '2026-12-10T14:00:00.000Z');
  assert.equal(result.due, '2027-01-09');
});

test('a non-serious drug reaction is flagged without an expedited clock', async () => {
  const { chat } = fakeChat({ 'drug-ade': { verdict: 'yes', confidence: 0.8, evidence: 'mild headache', rationale: 'Known, non-serious effect.', serious: 'no', outcome: 'adverse_reaction', missing: [] } });
  const result = await screenTicket({
    ticket: ticket('I get a mild headache after taking the tablets.'),
    chat,
    settings: { packs: { device: false, drug: true }, timeZone: 'UTC' },
  });
  assert.equal(result.outcome, 'possible');
  assert.equal(result.primaryPathway, null);
  assert.equal(result.due, null);
});

test('when several clocks apply the earliest deadline leads', async () => {
  const { chat } = fakeChat({
    'device-harm': { verdict: 'yes', confidence: 0.9, evidence: 'hospital', rationale: 'Hospitalised.', outcome: 'serious_injury', missing: [] },
    'drug-ade': { verdict: 'yes', confidence: 0.9, evidence: 'hospital', rationale: 'Hospitalised.', serious: 'yes', outcome: 'adverse_reaction', missing: [] },
  });
  const result = await screenTicket({
    ticket: ticket('She was admitted to the hospital after using the new pen.'),
    chat,
    settings: { packs: { device: true, drug: true }, timeZone: 'UTC' },
  });
  assert.equal(result.primaryPathway, 'drug-15');
  assert.deepEqual(result.pathways.map((p) => p.id), ['drug-15', 'device-30']);
});

test('token usage is added up across checks', async () => {
  const { chat } = fakeChat({});
  const result = await screenTicket({ ticket: ticket('The alarm did not sound and she was hurt.'), chat, settings });
  assert.equal(result.usage.calls, 2);
  assert.equal(result.usage.inputTokens, 1800);
});
