// Plain rules of chat dictation: what the server announces, how failures are named, how text joins a draft.

/** Providers this package can name in the notice. A status answer with another provider switches dictation off. */
export const DICTATION_PROVIDERS = { elevenlabs: 'ElevenLabs' };
export const DEFAULT_DICTATION_SECONDS = 60;
/** From this many remaining seconds on, the clock shows the time left. */
export const DICTATION_ENDING_SECONDS = 10;

const LIMIT_CODES = ['monthly_cap_reached', 'insufficient_tokens'];

/**
 * Reads the `dictation` key of `GET /assistant/status/`. Returns `{ provider, maxSeconds }`, or `null` when the key is
 * absent (an older server or an app that did not switch it on), says "not available" or names an unknown provider.
 */
export function readDictationStatus(value) {
  if (!value || typeof value !== 'object' || value.available !== true) return null;
  if (!Object.hasOwn(DICTATION_PROVIDERS, value.provider)) return null;
  const seconds = Math.floor(Number(value.max_seconds));
  return { provider: value.provider, maxSeconds: Number.isFinite(seconds) && seconds > 0 ? seconds : DEFAULT_DICTATION_SECONDS };
}

/** The microphone could not be opened: refused by the person or the page (`blocked`), or anything else (`failed`). */
export function microphoneProblem(error) {
  return error?.name === 'NotAllowedError' || error?.name === 'SecurityError' ? 'blocked' : 'failed';
}

/** The conversion did not give text: `empty`, `limit` or `failed`. The code is `error.response.data.code`. */
export function conversionProblem(error) {
  const code = error?.response?.data?.code;
  if (code === 'no_speech') return 'empty';
  if (LIMIT_CODES.includes(code)) return 'limit';
  return 'failed';
}

/** Whether a new attempt can help for this problem. */
export const problemAllowsRetry = (kind) => kind === 'empty' || kind === 'failed';

/** Adds recognised text to the end of a draft, with one space between when the draft does not end in white space. */
export function appendDictation(draft, text) {
  const current = typeof draft === 'string' ? draft : '';
  return current + (current && !/\s$/.test(current) ? ' ' : '') + text;
}

/** `0:12` style time. */
export function formatClock(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
