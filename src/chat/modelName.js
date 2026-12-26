const VENDOR_PREFIX = /^(?:(?:Claude|Anthropic|OpenAI)\s+)+/i;
const ID_SHAPE = /^[a-z0-9][a-z0-9._:/-]*$/;
const CLAUDE_FAMILIES = new Set(['fable', 'opus', 'sonnet', 'haiku']);
const capital = (word) => (word ? word[0].toUpperCase() + word.slice(1) : word);

const fromId = (id) => {
  const value = id.trim().toLowerCase().replace(/^(?:anthropic|openai)[/:]/, '');
  const withoutDate = value.replace(/-\d{8}$/, '');
  // claude-sonnet-5-5, claude-sonnet-4-5-20250929, claude-opus-5
  let match = /^claude-([a-z]+)-(\d+(?:-\d{1,2})?)$/.exec(withoutDate);
  if (match && CLAUDE_FAMILIES.has(match[1])) return `${capital(match[1])} ${match[2].replace('-', '.')}`;
  // claude-3-5-sonnet
  match = /^claude-(\d+(?:-\d{1,2})?)-([a-z]+)$/.exec(withoutDate);
  if (match && CLAUDE_FAMILIES.has(match[2])) return `${capital(match[2])} ${match[1].replace('-', '.')}`;
  // gpt-6-luna, gpt-6.1-sol, gpt-6-1-sol
  match = /^gpt-(\d+(?:[.-]\d{1,2})?)-([a-z][a-z0-9]*)$/.exec(withoutDate);
  if (match) return `GPT-${match[1].replace('-', '.')} ${capital(match[2])}`;
  // Anything else: the id as readable words.
  return withoutDate.split(/[-_\s]+/).filter(Boolean).map(capital).join(' ');
};

/**
 * The short, human name of a model, for buttons, rows, accessible names and notices.
 *
 * `chatModelName(idOrLabel)` or `chatModelName(id, label)`. A server label wins (without a leading "Claude", "Anthropic" or
 * "OpenAI", with its version); without a label, or when the label is just the id, the name is built from the id. An unknown
 * id becomes readable words. Never returns an internal id such as `claude-sonnet-5-5`.
 */
export function chatModelName(idOrLabel, label) {
  const id = typeof idOrLabel === 'string' ? idOrLabel.trim() : '';
  const named = typeof label === 'string' ? label.trim() : '';
  if (named && named !== id) return named.replace(VENDOR_PREFIX, '').trim() || fromId(named);
  if (!id) return '';
  // A single argument with spaces or capitals is a label, not an id.
  if (label === undefined && !ID_SHAPE.test(id)) return id.replace(VENDOR_PREFIX, '').trim() || id;
  return fromId(id);
}

/** The short name of a catalogue entry, from its server label or its model id. A label that equals the id or the model is no label. */
export const entryModelName = (entry) => {
  const label = typeof entry?.label === 'string' ? entry.label.trim() : '';
  const isId = label && (label === entry?.id || label === entry?.model);
  return chatModelName(entry?.model || entry?.id, isId ? undefined : entry?.label);
};

export default chatModelName;
