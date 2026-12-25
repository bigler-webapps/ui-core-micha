// One recording of the microphone for chat dictation. No React here.
// The recording lives in memory only and is never written to storage. Every way out releases the microphone at once.

// WebM and Ogg with Opus (Chrome, Firefox) and MP4 (Safari on iPhone) are what the server accepts. The first one the
// browser offers is used; when it names none, it chooses its own and the blob carries that type.
export const DICTATION_FORMATS = [
  'audio/webm;codecs=opus',
  'audio/ogg;codecs=opus',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
];

export function pickDictationFormat(Recorder = globalThis.MediaRecorder) {
  if (typeof Recorder?.isTypeSupported !== 'function') return '';
  return DICTATION_FORMATS.find((type) => Recorder.isTypeSupported(type)) || '';
}

/** Recording needs a page the browser trusts (it hides the microphone elsewhere) and a recorder. */
export function canRecordDictation() {
  return typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'
    && typeof globalThis.MediaRecorder === 'function';
}

const stopTracks = (stream) => {
  for (const track of stream?.getTracks?.() || []) {
    try { track.stop(); } catch { /* Already stopped. */ }
  }
};

/**
 * `start()` resolves `true` once recording runs, `false` when `release()` came first (the microphone that arrived late
 * is closed again), and rejects with the browser's error when the microphone cannot be opened.
 * `stop()` ends the recording, releases the microphone and resolves with the recorded Blob.
 * `release()` drops everything without a result. `onFailure(error)` is called when the recorder fails or ends by itself.
 */
export function createDictationRecorder({ onFailure } = {}) {
  let released = false;
  let finishing = false;
  let stream = null;
  let recorder = null;
  let chunks = [];

  const detach = () => {
    if (recorder) recorder.ondataavailable = recorder.onerror = recorder.onstop = null;
    for (const track of stream?.getTracks?.() || []) track.onended = null;
  };
  const release = () => {
    released = true;
    const active = recorder;
    detach();
    if (active && active.state !== 'inactive') {
      try { active.stop(); } catch { /* Already stopped. */ }
    }
    stopTracks(stream);
    stream = null;
    recorder = null;
    chunks = [];
  };
  const fail = (error) => {
    if (released || finishing) return;
    release();
    onFailure?.(error);
  };

  async function start() {
    if (!canRecordDictation()) throw Object.assign(new Error('Recording is not available.'), { name: 'NotSupportedError' });
    const acquired = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (released) {
      stopTracks(acquired);
      return false;
    }
    stream = acquired;
    try {
      const type = pickDictationFormat();
      recorder = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
      recorder.ondataavailable = (event) => { if (event.data?.size) chunks.push(event.data); };
      recorder.onerror = (event) => fail(event?.error || new Error('The recorder failed.'));
      recorder.onstop = () => fail(new Error('The recorder stopped by itself.'));
      for (const track of stream.getTracks()) track.onended = () => fail(new Error('The microphone was disconnected.'));
      recorder.start();
    } catch (error) {
      release();
      throw error;
    }
    return true;
  }

  function stop() {
    const active = recorder;
    if (released || finishing || !active) return Promise.reject(new Error('Nothing is being recorded.'));
    finishing = true;
    return new Promise((resolve, reject) => {
      active.ondataavailable = (event) => { if (event.data?.size) chunks.push(event.data); };
      active.onerror = (event) => { release(); reject(event?.error || new Error('The recorder failed.')); };
      active.onstop = () => {
        const blob = new Blob(chunks, { type: active.mimeType || pickDictationFormat() });
        release();
        resolve(blob);
      };
      try {
        active.stop();
      } catch (error) {
        release();
        reject(error);
        return;
      }
      // The microphone is let go now; the recorder still delivers what it holds.
      for (const track of stream?.getTracks?.() || []) track.onended = null;
      stopTracks(stream);
    });
  }

  return { start, stop, release };
}
