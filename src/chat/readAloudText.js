// What is read aloud is what is seen. The text comes from the rendered answer (so a protected passage is its visible mark
// and no Markdown sign, stored placeholder or link address is in it), in reading order, and is cut into pieces that
// browsers speak to the end.

const BLOCKS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'PRE', 'BLOCKQUOTE', 'UL', 'OL', 'TABLE', 'THEAD', 'TBODY', 'DIV', 'HR', 'BR']);
const END = /[.!?:;…]$/;
const MAX_PIECE = 180;

/** The spoken text of a rendered answer (a DOM element): one entry per heading, paragraph, list item and table row. */
export function spokenPartsOf(root) {
  const parts = [];
  let buffer = '';
  const flush = () => {
    const text = buffer.replace(/\s+/g, ' ').trim();
    buffer = '';
    if (text) parts.push(END.test(text) ? text : `${text}.`);
  };
  const walk = (node) => {
    if (node.nodeType === 3) { buffer += node.nodeValue; return; }
    if (node.nodeType !== 1) return;
    const tag = node.tagName.toUpperCase(); // an inline `svg` reports its name in lower case
    if (node.getAttribute('aria-hidden') === 'true' || tag === 'STYLE' || tag === 'SCRIPT' || tag === 'SVG') return;
    if (tag === 'TR') {
      flush();
      const cells = [...node.children].map((cell) => (cell.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
      if (cells.length) parts.push(`${cells.join(', ')}.`);
      return;
    }
    const block = BLOCKS.has(tag);
    if (block) flush();
    for (const child of node.childNodes) walk(child);
    if (block) flush();
  };
  walk(root);
  return parts;
}

export const spokenTextOf = (root) => spokenPartsOf(root).join(' ');

// Cuts a long piece at word borders so that no single utterance is long enough for a browser to stop in the middle.
function chunkWords(piece) {
  if (piece.length <= MAX_PIECE) return [piece];
  const chunks = [];
  let line = '';
  for (const word of piece.split(' ')) {
    if (line && line.length + word.length + 1 > MAX_PIECE) { chunks.push(line); line = word; } else line = line ? `${line} ${word}` : word;
  }
  if (line) chunks.push(line);
  return chunks;
}

/** Sentences of `text`, one speech piece each. A full stop inside a number (2.4) does not end a sentence. */
export function speechPieces(text) {
  return String(text || '')
    .split(/(?<=[.!?:;…])\s+/u)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .flatMap(chunkWords);
}
