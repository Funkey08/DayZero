// Stage one of the Day Zero screen: a fast keyword pass over every text
// segment of a ticket (summary, description, each comment). It never decides
// anything. It records where possible signals appear, so that
//   1. only the relevant AI checks run (cost and latency), and
//   2. the panel can highlight the exact words that caused the flag.

import { LEXICON } from './lexicon.js';

const NEGATION_WINDOW = 60; // characters before a match that are checked for negation
const NEGATION_WORDS = 6; // only the last few words of the same clause count
const NEGATION = /\b(no|not|never|without|nobody|no one|none|neither|nor|wasn't|weren't|isn't|aren't|didn't|did not|was not|were not)\b/i;
const CLAUSE_BREAK = /[.!?\n;,]|\b(?:and|but|so|then|because|while|although|though|however|until)\b/i;
const SNIPPET_RADIUS = 60;

const COMPILED = LEXICON.map((entry) => ({
  ...entry,
  regex: new RegExp(entry.pattern, entry.caseSensitive ? 'g' : 'gi'),
}));

function snippetAround(text, start, end) {
  const from = Math.max(0, start - SNIPPET_RADIUS);
  const to = Math.min(text.length, end + SNIPPET_RADIUS);
  const prefix = from > 0 ? '…' : '';
  const suffix = to < text.length ? '…' : '';
  return `${prefix}${text.slice(from, to).replace(/\s+/g, ' ').trim()}${suffix}`;
}

function isNegated(text, start) {
  const window = text.slice(Math.max(0, start - NEGATION_WINDOW), start);
  // Only the current clause counts: "the alarm did not sound and she was hurt"
  // is not a negated injury.
  const clause = window.split(CLAUSE_BREAK).pop() ?? '';
  const lastWords = clause.trim().split(/\s+/).slice(-NEGATION_WORDS).join(' ');
  return NEGATION.test(lastWords);
}

/**
 * @typedef {{ id: string, text: string, at?: string }} Segment
 * @typedef {{
 *   category: 'harm'|'malfunction'|'drug', lexiconId: string, term: string,
 *   weight: number, negated: boolean, segmentId: string, segmentAt?: string,
 *   start: number, end: number, snippet: string
 * }} Hit
 */

/**
 * Scans text segments for possible reportable-event signals.
 * @param {Segment[]} segments in the order the company received them
 * @returns {{ matched: boolean, hits: Hit[], categories: string[], firstHitSegmentId: string|null }}
 */
export function prefilter(segments) {
  const hits = [];
  for (const segment of segments ?? []) {
    const text = segment?.text ?? '';
    if (!text) continue;
    for (const entry of COMPILED) {
      entry.regex.lastIndex = 0;
      let match;
      while ((match = entry.regex.exec(text)) !== null) {
        const start = match.index;
        const end = start + match[0].length;
        hits.push({
          category: entry.category,
          lexiconId: entry.id,
          term: match[0].toLowerCase().replace(/\s+/g, ' '),
          weight: entry.weight,
          negated: isNegated(text, start),
          segmentId: segment.id,
          segmentAt: segment.at,
          start,
          end,
          snippet: snippetAround(text, start, end),
        });
        if (match[0].length === 0) entry.regex.lastIndex += 1;
      }
    }
  }
  const categories = [...new Set(hits.map((h) => h.category))];
  return {
    matched: hits.length > 0,
    hits,
    categories,
    firstHitSegmentId: hits.length > 0 ? hits[0].segmentId : null,
  };
}

/**
 * Keyword evidence for one category as a noisy-or over distinct terms.
 * Negated mentions ("no one was hurt") count for a third of their weight.
 * @param {Pick<Hit, 'term'|'weight'|'negated'>[]} hits
 */
export function keywordScore(hits) {
  const best = new Map();
  for (const hit of hits ?? []) {
    const w = hit.negated ? hit.weight / 3 : hit.weight;
    best.set(hit.term, Math.max(best.get(hit.term) ?? 0, w));
  }
  let miss = 1;
  for (const w of best.values()) miss *= 1 - w;
  return 1 - miss;
}
