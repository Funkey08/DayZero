import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adfToText, textToAdf } from '../src/core/adf.js';

test('textToAdf builds one paragraph per line and round-trips through adfToText', () => {
  const doc = textToAdf('Day Zero alert\n\nClock: 3 days left');
  assert.equal(doc.type, 'doc');
  assert.equal(doc.content.length, 3);
  assert.deepEqual(doc.content[1], { type: 'paragraph', content: [] });
  assert.equal(adfToText(doc), 'Day Zero alert\n\nClock: 3 days left');
});

test('plain strings pass through unchanged', () => {
  assert.equal(adfToText('pump stopped'), 'pump stopped');
});

test('null and undefined become empty text', () => {
  assert.equal(adfToText(null), '');
  assert.equal(adfToText(undefined), '');
});

test('paragraphs are separated by newlines and hard breaks are kept', () => {
  const doc = {
    type: 'doc',
    version: 1,
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Hello,' }] },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'my pump alarmed' },
          { type: 'hardBreak' },
          { type: 'text', text: 'twice.' },
        ],
      },
    ],
  };
  assert.equal(adfToText(doc), 'Hello,\nmy pump alarmed\ntwice.');
});

test('list items, mentions and nested marks are flattened to readable text', () => {
  const doc = {
    type: 'doc',
    version: 1,
    content: [
      {
        type: 'bulletList',
        content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'lot 4471', marks: [{ type: 'strong' }] }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'mention', attrs: { text: '@Dana' } }, { type: 'text', text: ' called' }] }] },
        ],
      },
    ],
  };
  assert.equal(adfToText(doc), '- lot 4471\n- @Dana called');
});
