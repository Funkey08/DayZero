// Reading and checking what the model sends back.
//
// The model is asked to answer through a forced tool call, which returns typed
// arguments. If a model or a moderation path returns plain text instead, the
// first JSON object in the text is used. Whatever arrives is normalised into a
// fixed shape, and the quoted evidence is checked against the ticket so a
// paraphrase or an invented quote is visible in the panel.

const VERDICTS = new Set(['yes', 'no', 'unsure']);
const OUTCOMES = new Set(['death', 'serious_injury', 'injury', 'malfunction', 'adverse_reaction', 'none', 'unknown']);
const TRISTATE = new Set(['yes', 'no', 'unknown']);

/** Finds and parses the first JSON object in a string. */
export function extractJson(text) {
  if (typeof text !== 'string') return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [];
  if (fenced) candidates.push(fenced[1]);
  candidates.push(text);
  for (const candidate of candidates) {
    const start = candidate.indexOf('{');
    if (start < 0) continue;
    // Walk forward to the matching closing brace, respecting strings.
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < candidate.length; i += 1) {
      const ch = candidate[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === '{') depth += 1;
      else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          try {
            return JSON.parse(candidate.slice(start, i + 1));
          } catch {
            break;
          }
        }
      }
    }
  }
  return null;
}

function contentText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((p) => (typeof p === 'string' ? p : p?.text ?? '')).join('');
  return '';
}

/**
 * Pulls the structured answer out of a Forge LLM chat() response.
 * @returns {object|null}
 */
export function readCheckReply(response) {
  const message = response?.choices?.[0]?.message;
  if (!message) return null;
  const call = message.tool_calls?.find((c) => c?.function?.arguments != null);
  if (call) {
    const args = call.function.arguments;
    if (typeof args === 'string') return extractJson(args);
    if (typeof args === 'object') return args;
  }
  return extractJson(contentText(message.content));
}

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Forces a model reply into the fixed check shape. */
export function normalizeCheck(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const verdict = VERDICTS.has(String(r.verdict).toLowerCase()) ? String(r.verdict).toLowerCase() : 'unsure';
  let confidence = Number(r.confidence);
  if (!Number.isFinite(confidence)) confidence = 0.5;
  confidence = Math.min(1, Math.max(0, confidence));
  const outcome = OUTCOMES.has(r.outcome) ? r.outcome : 'unknown';
  const serious = TRISTATE.has(r.serious) ? r.serious : 'unknown';
  const eventDate = typeof r.eventDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.eventDate) ? r.eventDate : null;
  const missing = Array.isArray(r.missing)
    ? r.missing.filter((m) => typeof m === 'string' && m.trim()).map((m) => m.trim().slice(0, 120)).slice(0, 8)
    : [];
  return {
    verdict,
    confidence,
    evidence: str(r.evidence, 300),
    rationale: str(r.rationale, 600),
    outcome,
    serious,
    product: str(r.product, 120),
    eventDate,
    missing,
  };
}

const squash = (s) => s.toLowerCase().replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();

/**
 * True when every fragment of the quoted evidence appears in the ticket text.
 * Fragments are separated by an ellipsis ("..." or "…").
 */
export function verifyEvidence(evidence, ticketText) {
  if (!evidence || !evidence.trim()) return false;
  const haystack = squash(ticketText ?? '');
  const fragments = evidence
    .split(/\.\.\.|…/)
    .map((f) => squash(f).replace(/^["']|["']$/g, '').trim())
    .filter((f) => f.length > 0);
  if (fragments.length === 0) return false;
  return fragments.every((f) => haystack.includes(f));
}
