import { useSyncExternalStore } from 'react';
import { onSessionChange } from '../offline/data/sessionHook';
import { speechPieces } from './readAloudText';

// One voice at a time for the whole page: the answer being read, a failure to show, and the voices of the device.
// Reading starts only from a click (`toggleReading`) and ends on every call of `stopReading`.

const EMPTY_VOICES = [];
const LATE_CHECKS_MS = [300, 1000, 2500];
// A browser that says nothing at all (no start, no end, no error) has not begun to speak: a failure after this wait.
const START_WAIT_MS = 10000;

const synthesis = () => (typeof window !== 'undefined' && window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function' ? window.speechSynthesis : null);

/** Whether this browser can speak at all. */
export const canReadAloud = () => synthesis() !== null;

const listeners = new Set();
let voices = EMPTY_VOICES;
let state = { key: null, failedKey: null };
let run = null; // { key } while an answer is being read
let stopWatching = null;

const emit = () => { for (const listener of [...listeners]) listener(); };
const setState = (next) => {
  if (next.key === state.key && next.failedKey === state.failedKey) return;
  state = next;
  emit();
};

const sameVoices = (a, b) => a.length === b.length && a.every((voice, index) => voice === b[index]);
function refreshVoices() {
  const found = synthesis()?.getVoices?.() ?? [];
  const next = found.length ? [...found] : EMPTY_VOICES;
  if (sameVoices(voices, next)) return;
  voices = next;
  emit();
}

// Browsers report their voices late: on `voiceschanged`, or (Safari on iPhone) not at all. Look again a few times.
function watchVoices() {
  const synth = synthesis();
  refreshVoices();
  if (!synth) return () => {};
  synth.addEventListener?.('voiceschanged', refreshVoices);
  const timers = LATE_CHECKS_MS.map((wait) => setTimeout(refreshVoices, wait));
  return () => {
    synth.removeEventListener?.('voiceschanged', refreshVoices);
    timers.forEach(clearTimeout);
  };
}

function subscribe(listener) {
  listeners.add(listener);
  if (listeners.size === 1) stopWatching = watchVoices();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) { stopWatching?.(); stopWatching = null; }
  };
}

/** The voices of the device, as far as the browser has reported them. */
export const useSpeechVoices = () => useSyncExternalStore(subscribe, () => voices, () => EMPTY_VOICES);
const usePlayback = () => useSyncExternalStore(subscribe, () => state, () => state);

/** `{ reading, failed }` of the answer with this key. */
export function useReadingState(key) {
  const current = usePlayback();
  return { reading: current.key === key, failed: current.failedKey === key };
}

/** Ends the reading, if any. Ending on purpose is never a failure. */
export function stopReading() {
  if (!run && state.key === null && state.failedKey === null) return;
  const hadRun = run !== null;
  run = null;
  if (hadRun) { try { synthesis()?.cancel(); } catch { /* nothing left to end */ } }
  setState({ key: null, failedKey: null });
}

function fail(current) {
  if (run !== current) return;
  run = null;
  try { synthesis()?.cancel(); } catch { /* the failure is shown anyway */ }
  setState({ key: null, failedKey: current.key });
}

function start(key, text, voice) {
  const synth = synthesis();
  const pieces = speechPieces(text);
  if (run) stopReading();
  if (!synth || !pieces.length) { setState({ key: null, failedKey: key }); return; }
  const current = { key };
  run = current;
  try {
    synth.cancel();
    let started = false;
    const utterances = pieces.map((piece) => {
      const utterance = new window.SpeechSynthesisUtterance(piece);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.onstart = () => { started = true; };
      utterance.onerror = (event) => {
        if (event?.error === 'canceled' || event?.error === 'interrupted') return;
        fail(current);
      };
      return utterance;
    });
    // A muted tab ends every piece at once without starting it: that is a failure, not a finished answer.
    utterances[utterances.length - 1].onend = () => {
      if (run !== current) return;
      if (!started) { fail(current); return; }
      run = null;
      setState({ key: null, failedKey: null });
    };
    setState({ key, failedKey: null });
    for (const utterance of utterances) synth.speak(utterance);
    setTimeout(() => { if (!started) fail(current); }, START_WAIT_MS); // `fail` ignores a reading that is over
  } catch {
    fail(current);
  }
}

/** A click on the control of an answer: stops this answer when it is being read, otherwise reads it from the beginning. */
export function toggleReading(key, text, voice) {
  if (run?.key === key) { stopReading(); return; }
  if (voice) start(key, text, voice);
}

if (typeof window !== 'undefined') window.addEventListener('pagehide', stopReading);
onSessionChange(stopReading);
