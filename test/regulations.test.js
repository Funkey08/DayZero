import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REGULATIONS } from '../src/core/regulations.js';
import { PATHWAYS } from '../src/core/clock.js';

const normalize = (s) => s.replace(/\s+/g, ' ').trim();

function sourceText(section) {
  return normalize(readFileSync(new URL(`../docs/regulations/21CFR${section}.txt`, import.meta.url), 'utf8'));
}

test('every regulation quote shown in the app appears verbatim in the saved eCFR text', () => {
  for (const [key, reg] of Object.entries(REGULATIONS)) {
    const source = sourceText(reg.section);
    assert.ok(source.includes(normalize(reg.quote)), `${key}: quote not found in 21 CFR ${reg.section}`);
  }
});

test('every reporting clock quote appears verbatim in the saved eCFR text', () => {
  const sectionOf = { 'device-30': '803.50', 'device-5wd': '803.53', 'drug-15': '314.80' };
  for (const [id, pathway] of Object.entries(PATHWAYS)) {
    assert.ok(sourceText(sectionOf[id]).includes(normalize(pathway.quote)), `${id}: quote not found`);
  }
});
