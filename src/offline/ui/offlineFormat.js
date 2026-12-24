// Small helpers of the notices: the app's word for its actions, and the time of saved content.

function pluralForm(language, count) {
  try {
    return new Intl.PluralRules(language || undefined).select(count);
  } catch {
    return count === 1 ? 'one' : 'other';
  }
}

/**
 * The words the notices use for the app's own actions ("Häkchen"). The app gives it in one of three shapes: a text
 * (used for every count), `{ one, other }` (the form follows the language's plural rules), or `(count) => text`.
 * Without it the notices say "action(s)".
 *
 * @param {string|{one?: string, other: string}|((count: number) => string)|undefined} actionWord
 * @param {number} count
 * @param {(key: string, options: object) => string} t
 * @param {string} language
 * @returns {string}
 */
export function resolveActionWord(actionWord, count, t, language) {
  if (typeof actionWord === 'function') return String(actionWord(count));
  if (typeof actionWord === 'string') return actionWord;
  if (actionWord && typeof actionWord === 'object') {
    return actionWord[pluralForm(language, count)] ?? actionWord.other ?? actionWord.one ?? '';
  }
  return t('Offline.ACTION', { count });
}

function dateFormatter(language, options) {
  try {
    return new Intl.DateTimeFormat(language || undefined, options);
  } catch {
    return new Intl.DateTimeFormat(undefined, options);
  }
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/**
 * When the content is from: the time, and with the day if it is not from today ("14:03", "Mon, 12 Jan, 14:03").
 * @param {number} savedAt Milliseconds since the epoch.
 * @param {string} language
 * @param {number} [now]
 * @returns {string}
 */
export function formatSavedAt(savedAt, language, now = Date.now()) {
  const saved = new Date(savedAt);
  const time = { hour: 'numeric', minute: '2-digit' };
  if (sameDay(saved, new Date(now))) return dateFormatter(language, time).format(saved);
  return dateFormatter(language, { weekday: 'short', day: 'numeric', month: 'short', ...time }).format(saved);
}

/** Hides a text from the eye and keeps it for a screen reader. */
export const VISUALLY_HIDDEN_SX = {
  border: 0,
  clip: 'rect(0 0 0 0)',
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  whiteSpace: 'nowrap',
  width: '1px',
};
