import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findDeviceIdentifiers, buildComplaintRecord, complaintRecordText } from '../src/core/complaint.js';

test('findDeviceIdentifiers picks up lot, serial and GS1 UDI numbers', () => {
  const ids = findDeviceIdentifiers('Lot 4471B, serial number SN-00912. Box says (01)00812345678906(17)270101(10)A1.');
  assert.deepEqual(ids, ['Lot 4471B', 'SN SN-00912', 'UDI (01)00812345678906']);
});

test('findDeviceIdentifiers returns nothing for ordinary text', () => {
  assert.deepEqual(findDeviceIdentifiers('The pump alarmed twice yesterday.'), []);
});

const caseInfo = {
  issueKey: 'SUP-7',
  summary: 'Pump gave a double bolus',
  product: 'Aria insulin pump',
  awareAt: '2026-12-01T15:00:00.000Z',
  screening: { checks: [{ flagged: true, evidence: 'the pump delivered twice', rationale: 'Extra insulin delivery.' }] },
};

test('the complaint record fills what the ticket shows and marks the rest missing', () => {
  const record = buildComplaintRecord({
    caseInfo,
    ticketText: 'Hi, my Aria pump (lot 4471B) delivered twice.',
    reporterName: 'Maria Lopez',
    timeZone: 'America/New_York',
  });
  const byKey = Object.fromEntries(record.map((f) => [f.key, f]));
  assert.equal(byKey.deviceName.value, 'Aria insulin pump');
  assert.equal(byKey.dateReceived.value, '2026-12-01');
  assert.equal(byKey.deviceIdentifier.value, 'Lot 4471B');
  assert.match(byKey.complainant.value, /Maria Lopez/);
  assert.equal(byKey.complainant.status, 'partial');
  assert.match(byKey.nature.value, /delivered twice/);
  assert.equal(byKey.correctiveAction.status, 'missing');
  assert.equal(record.length, 7);
});

test('entered values override what was found in the ticket', () => {
  const record = buildComplaintRecord({
    caseInfo,
    ticketText: '',
    reporterName: '',
    entered: { correctiveAction: 'Replacement pump shipped.', deviceIdentifier: 'SN 88-1' },
    timeZone: 'UTC',
  });
  const byKey = Object.fromEntries(record.map((f) => [f.key, f]));
  assert.equal(byKey.correctiveAction.value, 'Replacement pump shipped.');
  assert.equal(byKey.correctiveAction.status, 'entered');
  assert.equal(byKey.deviceIdentifier.value, 'SN 88-1');
});

test('complaintRecordText cites 21 CFR 820.35(a) and lists every field', () => {
  const record = buildComplaintRecord({ caseInfo, ticketText: '', reporterName: '', timeZone: 'UTC' });
  const text = complaintRecordText(record, caseInfo);
  assert.match(text, /21 CFR 820\.35\(a\)/);
  assert.match(text, /Name of the device: Aria insulin pump/);
  assert.match(text, /Any reply to the complainant: \(missing\)/);
});
