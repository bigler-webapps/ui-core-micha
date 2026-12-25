// Preview fixtures of chat dictation: `/?fixture=dictation-<state>#chat-surface`.
// A simulated microphone, recorder, connection and server stand in for the device and the network. Each state is
// reached by clicking the real controls, and stays: a clock that runs a thousand times slower holds "0:12 / 1:00"
// and "Noch 9 s" long enough to be captured, and the conversion of `transcribing` never answers.

export const DICTATION_STATES = ['idle', 'consent', 'recording', 'recording-draft', 'ending', 'transcribing', 'draft', 'blocked', 'empty', 'failed', 'limit'];
export const DICTATION_FIXTURE_APP_NAME = 'Maana';
export const dictationStateOf = (fixture) => {
  const state = typeof fixture === 'string' && fixture.startsWith('dictation-') ? fixture.slice('dictation-'.length) : null;
  return DICTATION_STATES.includes(state) ? state : null;
};
export const DICTATION_DRAFT_TEXT = 'Bitte mit Fundstellen:';
const SAMPLE_TEXT = 'Welche Unterschiede nennen die Befragten zwischen Stadt und Land?';
const WITH_TYPED_TEXT = ['recording-draft', 'blocked', 'empty', 'failed', 'limit'];
const WITH_CLOCK = ['recording', 'recording-draft', 'ending'];
const SLOW = 0.001;

const refusal = (code) => Object.assign(new Error(code), { response: { status: 422, data: { code, error: code } } });

class SimulatedSocket {
  static OPEN = 1;
  constructor() { this.readyState = 0; setTimeout(() => { this.readyState = 1; this.onopen?.(); }, 0); }
  send() {}
  close() { this.readyState = 3; }
}

class SimulatedRecorder {
  static isTypeSupported = (type) => type === 'audio/webm;codecs=opus';
  constructor(stream, options = {}) { this.mimeType = options.mimeType || 'audio/webm;codecs=opus'; this.state = 'inactive'; }
  start() { this.state = 'recording'; }
  stop() {
    if (this.state === 'inactive') return;
    this.state = 'inactive';
    queueMicrotask(() => { this.ondataavailable?.({ data: new Blob(['simulated'], { type: this.mimeType }) }); this.onstop?.(); });
  }
}

// performance.now() runs a thousand times slower from here on; `jump(seconds)` moves it forward, so the elapsed time of
// the recording that just started reads as that many seconds and then barely moves.
function slowClock() {
  const real = performance.now.bind(performance);
  let anchor = real();
  let base = anchor;
  const virtual = () => base + (real() - anchor) * SLOW;
  performance.now = virtual;
  return { jump(seconds) { base = virtual() + seconds * 1000; anchor = real(); } };
}

let simulation = null;

/** Installs the simulated device, connection and clock once per page and returns the pieces the preview passes on. */
export function installDictationSimulation(state) {
  if (simulation) return simulation;
  const blocked = state === 'blocked';
  const getUserMedia = async () => {
    if (blocked) throw Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' });
    return { getTracks: () => [{ stop() {} }] };
  };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  window.MediaRecorder = SimulatedRecorder;
  window.WebSocket = SimulatedSocket;
  const answers = {
    transcribing: () => new Promise(() => {}),
    empty: () => Promise.reject(refusal('no_speech')),
    failed: () => Promise.reject(refusal('dictation_failed')),
    limit: () => Promise.reject(refusal('monthly_cap_reached')),
  };
  simulation = {
    clock: WITH_CLOCK.includes(state) ? slowClock() : null,
    status: { status: 'available', dictation: { available: true, provider: 'elevenlabs', max_seconds: 60 } },
    transcribe: answers[state] || (() => new Promise((resolve) => setTimeout(() => resolve(SAMPLE_TEXT), 300))),
  };
  return simulation;
}

const findButton = (host, name) => [...host.querySelectorAll('button')].find((button) => button.getAttribute('aria-label') === name || button.textContent.trim() === name);
const until = (find, timeout = 10000) => new Promise((resolve, reject) => {
  const started = Date.now();
  const look = () => {
    const found = find();
    if (found) resolve(found);
    else if (Date.now() - started > timeout) reject(new Error('The fixture did not reach its state.'));
    else setTimeout(look, 40);
  };
  look();
});

let drivenState = null;

/** Clicks through the real controls until the page shows `state`. Runs once per page. */
export async function driveDictationFixture(host, state, { clock }) {
  if (drivenState === state) return;
  drivenState = state;
  const button = (name) => until(() => { const found = findButton(host, name); return found && !found.disabled ? found : null; });
  await button('Diktat starten');
  if (WITH_TYPED_TEXT.includes(state)) {
    const input = await until(() => host.querySelector('textarea[aria-label="Nachricht"]'));
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, DICTATION_DRAFT_TEXT);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  if (state === 'idle') return;
  (await button('Diktat starten')).click();
  if (state === 'consent') return;
  (await button('Aufnahme starten')).click();
  if (state === 'blocked') return;
  const stop = await button('Stoppen');
  if (state === 'recording' || state === 'recording-draft') { clock.jump(12); return; }
  if (state === 'ending') { clock.jump(51); return; }
  stop.click();
}
