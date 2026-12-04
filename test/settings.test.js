import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, mergeSettings, shouldScreen } from '../src/core/settings.js';

test('by default every service project is screened and other projects are not', () => {
  const s = mergeSettings({});
  assert.equal(shouldScreen({ projectKey: 'SUP', projectType: 'service_desk', settings: s }), true);
  assert.equal(shouldScreen({ projectKey: 'DEV', projectType: 'software', settings: s }), false);
});

test('a project list overrides the project type', () => {
  const s = mergeSettings({ projectKeys: ['DEV'] });
  assert.equal(shouldScreen({ projectKey: 'DEV', projectType: 'software', settings: s }), true);
  assert.equal(shouldScreen({ projectKey: 'SUP', projectType: 'service_desk', settings: s }), false);
});

test('defaults screen for device events in US Eastern time', () => {
  const s = mergeSettings(undefined);
  assert.deepEqual(s, DEFAULT_SETTINGS);
  assert.equal(s.packs.device, true);
  assert.equal(s.timeZone, 'America/New_York');
});

test('saved values override defaults and are cleaned', () => {
  const s = mergeSettings({ packs: { drug: true }, projectKeys: [' sup ', 'qa', ''], alertDays: [1, '7', 3, -2, 3] });
  assert.deepEqual(s.packs, { device: true, drug: true });
  assert.deepEqual(s.projectKeys, ['SUP', 'QA']);
  assert.deepEqual(s.alertDays, [7, 3, 1]);
});

test('an invalid time zone falls back to the default', () => {
  assert.equal(mergeSettings({ timeZone: 'Mars/Olympus' }).timeZone, 'America/New_York');
  assert.equal(mergeSettings({ timeZone: 'Europe/Dublin' }).timeZone, 'Europe/Dublin');
});

test('at least one pack stays on', () => {
  assert.deepEqual(mergeSettings({ packs: { device: false, drug: false } }).packs, { device: true, drug: false });
});
