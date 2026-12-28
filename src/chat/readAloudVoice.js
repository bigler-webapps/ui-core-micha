// The voice for reading an answer aloud. Only voices that the browser itself says work on the device are taken:
// a voice that sends the text to a server is never used.

// Old synthetic voices that Apple lists beside the natural ones; used only when nothing else is there.
const PLAIN = /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|wobble|zarvox)\b/i;
const REGION = { de: 'de-de', en: 'en-gb', fr: 'fr-fr', sw: 'sw-ke' };

const codeOf = (voice) => String(voice?.lang || '').toLowerCase().replace('_', '-');
const rank = (language) => (voice) => (PLAIN.test(voice.name || '') ? 0 : 4) + (codeOf(voice) === REGION[language] ? 2 : 0) + (voice.default ? 1 : 0);

/** The best voice of the device for `language` (`de`, `en`, `fr`, `sw`), or `null`. */
export function chooseVoice(voices, language) {
  const score = rank(language);
  const fitting = (voices || [])
    .filter((voice) => voice && voice.localService === true && codeOf(voice).split('-')[0] === language)
    .sort((a, b) => score(b) - score(a) || String(a.name).localeCompare(String(b.name)));
  return fitting[0] || null;
}
