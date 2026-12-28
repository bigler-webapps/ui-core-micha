import { vi } from 'vitest';

// A speech output that runs in memory: the tests decide when a piece starts, ends or fails.
export const voice = (name, lang, localService = true, isDefault = false) => ({ name, lang, localService, default: isDefault, voiceURI: name });

class FakeUtterance { constructor(text) { this.text = text; } }

export function installSpeech(voices = []) {
  const handlers = new Set();
  const synth = {
    voices,
    spoken: [],
    getVoices: () => synth.voices,
    addEventListener: (type, handler) => { if (type === 'voiceschanged') handlers.add(handler); },
    removeEventListener: (type, handler) => { if (type === 'voiceschanged') handlers.delete(handler); },
    speak: vi.fn((utterance) => { synth.spoken.push(utterance); }),
    cancel: vi.fn(),
    // The browser reports its voices (`signal`) or only fills the list.
    setVoices(list, signal = true) { synth.voices = list; if (signal) for (const handler of [...handlers]) handler(); },
    start: (utterance) => utterance.onstart?.({}),
    end: (utterance) => utterance.onend?.({}),
    fail: (utterance, error = 'synthesis-failed') => utterance.onerror?.({ error }),
  };
  window.speechSynthesis = synth;
  window.SpeechSynthesisUtterance = FakeUtterance;
  return synth;
}

export function removeSpeech() {
  delete window.speechSynthesis;
  delete window.SpeechSynthesisUtterance;
}
