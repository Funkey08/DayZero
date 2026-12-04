// Converts Atlassian Document Format (ADF), the JSON rich-text format Jira uses
// for descriptions and comments, into plain text the screener can read.
// Only the structure that matters for reading is kept: paragraphs become lines,
// list items get a "- " prefix, and mentions keep their display text.

const BLOCK_TYPES = new Set([
  'paragraph',
  'heading',
  'blockquote',
  'codeBlock',
  'panel',
  'rule',
  'table',
  'tableRow',
  'mediaSingle',
]);

function renderNode(node) {
  if (!node || typeof node !== 'object') return '';
  switch (node.type) {
    case 'text':
      return node.text ?? '';
    case 'hardBreak':
      return '\n';
    case 'mention':
      return node.attrs?.text ?? '';
    case 'emoji':
      return node.attrs?.text ?? node.attrs?.shortName ?? '';
    case 'inlineCard':
    case 'blockCard':
      return node.attrs?.url ?? '';
    case 'date':
      return node.attrs?.timestamp ? new Date(Number(node.attrs.timestamp)).toISOString().slice(0, 10) : '';
    case 'bulletList':
    case 'orderedList':
      return (node.content ?? []).map((item) => `- ${renderChildren(item).trim()}`).join('\n');
    case 'tableCell':
    case 'tableHeader':
      return `${renderChildren(node).trim()} | `;
    default:
      return renderChildren(node);
  }
}

function renderChildren(node) {
  // Consecutive inline nodes merge into one line; every block child (paragraph,
  // list, heading...) becomes its own line, so empty paragraphs keep blank lines.
  const lines = [];
  let inline = null;
  for (const child of node.content ?? []) {
    const text = renderNode(child);
    const isBlock = BLOCK_TYPES.has(child.type) || child.type === 'bulletList' || child.type === 'orderedList';
    if (isBlock) {
      if (inline !== null) lines.push(inline);
      inline = null;
      lines.push(text);
    } else {
      inline = (inline ?? '') + text;
    }
  }
  if (inline !== null) lines.push(inline);
  return lines.join('\n');
}

/**
 * @param {unknown} value ADF document, plain string, or nothing.
 * @returns {string} Readable plain text.
 */
export function adfToText(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return renderNode(value).replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Builds a minimal ADF document from plain text, one paragraph per line.
 * Used when the app writes comments or creates sample tickets.
 * @param {string} text
 */
export function textToAdf(text) {
  const lines = String(text ?? '').split('\n');
  return {
    type: 'doc',
    version: 1,
    content: lines.map((line) =>
      line.length === 0
        ? { type: 'paragraph', content: [] }
        : { type: 'paragraph', content: [{ type: 'text', text: line }] },
    ),
  };
}
