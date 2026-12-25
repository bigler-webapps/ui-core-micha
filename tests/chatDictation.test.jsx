// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Dialog } from '@mui/material';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { AuthContext } from '../src/auth/AuthContext';
import { ChatComposer } from '../src/chat/ChatComposer';
import ChatWorkspace from '../src/chat/ChatWorkspace';
import apiClient from '../src/auth/apiClient';
import { createChatApi } from '../src/chat/api';
import { readDictationStatus } from '../src/chat/dictationRules';
import { chatTranslations } from '../src/i18n/chatTranslations';
import { onSessionChange, reportOfflineAccountEnded } from '../src/offline/data/sessionHook';

// German with the informal variant: the wording of the prototype.
const i18n = i18next.createInstance();
i18n.init({ lng: 'de', resources: { de: { translation: Object.fromEntries(Object.entries(chatTranslations).map(([key, value]) => [key, value.de_informal ?? value.de])) } }, interpolation: { escapeValue: false } });

// A microphone and a recorder that run in memory. Every opened stream and recorder is kept for inspection.
let streams;
let recorders;
let nowMs;
class FakeRecorder {
  static isTypeSupported = () => true;
  constructor(stream, options = {}) { this.stream = stream; this.mimeType = options.mimeType || 'audio/webm'; this.state = 'inactive'; recorders.push(this); }
  start() { this.state = 'recording'; }
  stop() {
    if (this.state === 'inactive') return;
    this.state = 'inactive';
    queueMicrotask(() => { this.ondataavailable?.({ data: new Blob(['voice'], { type: this.mimeType }) }); this.onstop?.(); });
  }
}
const openStream = () => { const stream = { tracks: [{ stopped: false, stop() { this.stopped = true; } }], getTracks() { return this.tracks; } }; streams.push(stream); return stream; };
const deferred = () => { const out = {}; out.promise = new Promise((resolve, reject) => { out.resolve = resolve; out.reject = reject; }); return out; };

const serverError = (code) => Object.assign(new Error('refused'), { response: { status: 422, data: { code, error: code } } });
const config = (extra = {}) => ({ provider: 'elevenlabs', maxSeconds: 60, chatId: 1, ready: true, appName: 'Maana', transcribe: vi.fn(async () => 'Welche Unterschiede nennen die Befragten?'), ...extra });

function Shell({ account = 'u1', children }) {
  return <I18nextProvider i18n={i18n}><AuthContext.Provider value={account ? { user: { id: account } } : null}>{children}</AuthContext.Provider></I18nextProvider>;
}
// `dictation` null: no setting. `account` undefined: the default account; null: nobody signed in.
function show(dictation = config(), { account, ...props } = {}) {
  const sent = [];
  const onSend = (text) => { sent.push(text); return true; };
  const ui = (next = dictation, extra = {}) => <Shell account={account}><ChatComposer layout="compact" dictation={next} onSend={onSend} {...props} {...extra} /></Shell>;
  return { ...render(ui()), sent, ui, dictation };
}
const mic = () => screen.getByRole('button', { name: 'Diktat starten' });
const field = () => screen.getByRole('textbox', { name: 'Nachricht' });
const type = (text) => fireEvent.change(field(), { target: { value: text } });
const confirmNotice = async () => fireEvent.click(await screen.findByRole('button', { name: 'Aufnahme starten' }));
const stopButton = () => screen.findByRole('button', { name: 'Stoppen' });
const noticeText = (notice) => document.getElementById(notice.getAttribute('aria-labelledby')).textContent;
// Starts a dictation: confirms the notice when it comes, then waits for the recording.
async function record() {
  fireEvent.click(mic());
  const start = screen.queryByRole('button', { name: 'Aufnahme starten' });
  if (start) fireEvent.click(start);
  return stopButton();
}
const announced = () => screen.getByRole('status').textContent;
// The visible state line; the announcement region repeats its words for screen readers.
const visible = (text) => screen.findByText(text, { ignore: 'script, style, [role="status"]' });
const converting = () => visible('Wird in Text umgewandelt …');

beforeEach(() => {
  streams = [];
  recorders = [];
  nowMs = 1000;
  localStorage.clear();
  vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
  globalThis.MediaRecorder = FakeRecorder;
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn(async () => openStream()) } });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete globalThis.MediaRecorder;
  delete globalThis.WebSocket;
  delete navigator.mediaDevices;
});

describe('dictation is shown only where it works', () => {
  it('leaves the composer as it is without a setting, without a recorder, and disables it for a chat not yet stored', () => {
    const view = show(null);
    expect(screen.queryByRole('button', { name: 'Diktat starten' })).toBeNull();
    view.rerender(view.ui(config({ ready: false })));
    expect(mic().disabled).toBe(true);
    view.rerender(view.ui(config(), { connected: false }));
    expect(mic().disabled).toBe(true);
    view.rerender(view.ui(config()));
    expect(mic().disabled).toBe(false);
    delete globalThis.MediaRecorder;
    view.rerender(view.ui(config({ chatId: 2 })));
    expect(screen.queryByRole('button', { name: 'Diktat starten' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Senden' })).toBeTruthy();
  });

  it.each([
    ['no dictation key', undefined, false],
    ['not available', { available: false, provider: 'elevenlabs', max_seconds: 60 }, false],
    ['unknown provider', { available: true, provider: 'other', max_seconds: 60 }, false],
    ['available', { available: true, provider: 'elevenlabs', max_seconds: 60 }, true],
  ])('reads the status answer: %s', async (_name, dictation, shown) => {
    class Socket { static OPEN = 1; constructor() { this.readyState = 1; setTimeout(() => this.onopen?.(), 0); } send() {} close() {} }
    globalThis.WebSocket = Socket;
    const entry = { id: 'sonnet', label: 'Sonnet', model: 'sonnet', driver: 'claude_cli', efforts: ['medium'] };
    const transcribeDictation = vi.fn(async () => 'Diktierter Text');
    const api = {
      getStatus: vi.fn().mockResolvedValue({ status: 'available', ...(dictation ? { dictation } : {}) }),
      getCatalogue: vi.fn().mockResolvedValue({ entries: [entry], default: { model: 'sonnet', effort: 'medium' } }),
      listChats: vi.fn(async ({ archived } = {}) => ({ results: archived ? [] : [{ id: 7, title: 'Budget', archived_at: null, model: 'sonnet', effort: 'medium' }], next: null })),
      listTurns: vi.fn().mockResolvedValue({ results: [], next: null }),
      getGroupGrants: vi.fn().mockResolvedValue({ supported: false }),
      transcribeDictation,
    };
    render(<Shell><ChatWorkspace api={api} activeChatId={7} appName="Maana" /></Shell>);
    await screen.findByRole('textbox', { name: 'Nachricht' }, { timeout: 10000 });
    if (!shown) {
      await waitFor(() => expect(api.getStatus).toHaveBeenCalled());
      expect(screen.queryByRole('button', { name: 'Diktat starten' })).toBeNull();
      return;
    }
    await waitFor(() => expect(mic().disabled).toBe(false));
    fireEvent.click(mic());
    await confirmNotice();
    fireEvent.click(await stopButton());
    await waitFor(() => expect(field().value).toBe('Diktierter Text'));
    expect(transcribeDictation).toHaveBeenCalledTimes(1);
    expect(transcribeDictation.mock.calls[0][0]).toBe(7);
    expect(transcribeDictation.mock.calls[0][1]).toBeInstanceOf(Blob);
    expect(transcribeDictation.mock.calls[0][2].signal).toBeInstanceOf(AbortSignal);
  });
});

describe('the notice before the first recording', () => {
  it('names the provider, the USA and storage, records nothing before "Aufnahme starten", then starts directly', async () => {
    show();
    fireEvent.click(mic());
    const notice = await screen.findByRole('group');
    expect(noticeText(notice)).toBe('Deine Aufnahme geht zur Texterkennung an ElevenLabs in den USA und kann dort gespeichert werden. Maana behält nur den Text, den du sendest.');
    expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Aufnahme starten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aufnahme starten' }));
    expect(await stopButton()).toBe(document.activeElement);
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('group')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    fireEvent.click(mic());
    await stopButton();
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('says "Die App" without an app name', async () => {
    show(config({ appName: undefined }));
    fireEvent.click(mic());
    expect((await screen.findByRole('group')).textContent).toContain('Die App behält nur den Text, den du sendest.');
  });

  it('comes again for another account, another provider and after the storage was cleared', async () => {
    const view = show();
    await record();
    view.unmount();
    // Same account and provider in a new composer: directly.
    const again = show();
    fireEvent.click(mic());
    await stopButton();
    expect(screen.queryByRole('group')).toBeNull();
    again.unmount();
    // Another provider.
    const other = show(config({ provider: 'other-provider' }));
    fireEvent.click(mic());
    expect(await screen.findByRole('group')).toBeTruthy();
    other.unmount();
    // Another account.
    render(<Shell account="u2"><ChatComposer layout="compact" dictation={config()} /></Shell>);
    fireEvent.click(mic());
    expect(await screen.findByRole('group')).toBeTruthy();
    cleanup();
    // Storage cleared.
    localStorage.clear();
    show();
    fireEvent.click(mic());
    expect(await screen.findByRole('group')).toBeTruthy();
  });

  it('remembers in memory when the storage throws or nobody is signed in', async () => {
    // Own account and provider: the memory lives until the page is reloaded and must not leak into other tests.
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    const view = show(config({ provider: 'memory-provider' }), { account: 'memory-account' });
    await record();
    view.unmount();
    show(config({ provider: 'memory-provider' }), { account: 'memory-account' });
    fireEvent.click(mic());
    await stopButton();
    expect(screen.queryByRole('group')).toBeNull();
    cleanup();
    getItem.mockRestore();
    setItem.mockRestore();
    show(config({ provider: 'nobody-provider' }), { account: null });
    await record();
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    fireEvent.click(mic());
    await stopButton();
    expect(screen.queryByRole('group')).toBeNull();
    expect(localStorage.length).toBe(0);
  });
});

describe('recording, text and sending', () => {
  it('shows the state and the time, keeps the typed text visible and unchangeable, and shows the last ten seconds', async () => {
    const dictation = config();
    const view = show(dictation);
    type('Bitte mit Fundstellen:');
    await record();
    expect(announced()).toBe('Aufnahme läuft');
    expect(field().readOnly).toBe(true);
    expect(field().value).toBe('Bitte mit Fundstellen:');
    expect(screen.queryByRole('button', { name: 'Senden' })).toBeNull();
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(view.sent).toEqual([]);
    expect(screen.getByText('0:00 / 1:00')).toBeTruthy();
    nowMs += 12000;
    expect(await screen.findByText('0:12 / 1:00')).toBeTruthy();
    expect(announced()).toBe('Aufnahme läuft');
    nowMs += 39000;
    expect(await visible('Noch 9 s')).toBeTruthy();
    expect(dictation.transcribe).not.toHaveBeenCalled();
    // Screen readers are warned once when the last seconds begin, not every second.
    expect(announced()).toBe('Noch 9 s');
    nowMs += 1000;
    expect(await visible('Noch 8 s')).toBeTruthy();
    expect(announced()).toBe('Noch 9 s');
  });

  it('runs to the default limit when the setting carries no usable maximum', async () => {
    const answer = deferred();
    const dictation = config({ maxSeconds: undefined, transcribe: vi.fn(() => answer.promise) });
    show(dictation);
    await record();
    expect(screen.getByText('0:00 / 1:00')).toBeTruthy();
    nowMs += 60000;
    expect(await converting()).toBeTruthy();
    expect(dictation.transcribe).toHaveBeenCalledTimes(1);
  });

  it('stops by itself at the maximum and converts', async () => {
    const answer = deferred();
    const dictation = config({ transcribe: vi.fn(() => answer.promise) });
    show(dictation);
    await record();
    nowMs += 60000;
    expect(await converting()).toBeTruthy();
    expect(dictation.transcribe).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(screen.queryByRole('button', { name: 'Stoppen' })).toBeNull();
  });

  it('adds the text to the end of the draft, puts the cursor behind it and sends only what was edited', async () => {
    const view = show();
    type('Bitte mit Fundstellen:');
    await record();
    fireEvent.click(screen.getByRole('button', { name: 'Stoppen' }));
    await waitFor(() => expect(field().value).toBe('Bitte mit Fundstellen: Welche Unterschiede nennen die Befragten?'));
    expect(view.sent).toEqual([]);
    expect(document.activeElement).toBe(field());
    expect(field().selectionStart).toBe(field().value.length);
    expect(announced()).toBe('Diktat als Entwurf eingefügt.');
    expect(field().readOnly).toBe(false);
    type('Welche Unterschiede?');
    fireEvent.click(screen.getByRole('button', { name: 'Senden' }));
    expect(view.sent).toEqual(['Welche Unterschiede?']);
  });

  it.each([['', 'Text'], ['Hallo ', 'Hallo Text'], ['Hallo\n', 'Hallo\nText']])('joins the draft %j with the text without doubling white space', async (draft, joined) => {
    show(config({ transcribe: vi.fn(async () => '  Text  ') }));
    if (draft) type(draft);
    await record();
    fireEvent.click(screen.getByRole('button', { name: 'Stoppen' }));
    await waitFor(() => expect(field().value).toBe(joined));
  });

  it('keeps the microphone and puts Stop answer at the right end of the recording row during a running answer', async () => {
    const onStop = vi.fn();
    show(config(), { running: true, onStop });
    expect(mic().disabled).toBe(false);
    await record();
    fireEvent.click(screen.getByRole('button', { name: 'Antwort stoppen' }));
    expect(onStop).toHaveBeenCalledOnce();
  });
});

describe('cancel always works and leaves the draft as it was', () => {
  // Brings the composer into the phase; the notice is never confirmed in the "notice" phase, so it comes every time.
  const enter = {
    notice: async () => { fireEvent.click(mic()); await screen.findByRole('group'); },
    recording: async () => { await record(); },
    converting: async () => { await record(); fireEvent.click(screen.getByRole('button', { name: 'Stoppen' })); await converting(); },
  };
  it.each(Object.keys(enter))('by button and by Escape from the page in the %s phase', async (phase) => {
    const pending = [];
    const dictation = config({ transcribe: vi.fn(() => { const answer = deferred(); pending.push(answer); return answer.promise; }) });
    show(dictation);
    type('Bitte mit Fundstellen:');
    for (const how of ['button', 'escape']) {
      await enter[phase]();
      if (how === 'button') fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
      else fireEvent.keyDown(document.body, { key: 'Escape' });
      expect(field().value).toBe('Bitte mit Fundstellen:');
      expect(announced()).toBe('Diktat abgebrochen.');
      expect(document.activeElement).toBe(mic());
      expect(screen.queryByRole('group')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Stoppen' })).toBeNull();
      expect(screen.queryByText('Wird in Text umgewandelt …')).toBeNull();
    }
    expect(pending).toHaveLength(phase === 'converting' ? 2 : 0);
    for (const call of dictation.transcribe.mock.calls) expect(call[1].signal.aborted).toBe(true);
    // Answers that come late change nothing.
    await act(async () => { pending.forEach((answer) => answer.resolve('Zu spät')); await Promise.resolve(); });
    expect(field().value).toBe('Bitte mit Fundstellen:');
  });

  it('does not also close an enclosing dialog with the same Escape press', async () => {
    const onClose = vi.fn();
    render(<Shell><Dialog open onClose={onClose}><ChatComposer layout="compact" dictation={config()} /></Dialog></Shell>);
    await record();
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(screen.queryByRole('button', { name: 'Stoppen' })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('leaves Escape to a popup on top of the composer and to an input method that is composing', async () => {
    show();
    await record();
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    const item = document.createElement('button');
    menu.appendChild(item);
    document.body.appendChild(menu);
    try {
      fireEvent.keyDown(item, { key: 'Escape' });
      expect(screen.getByRole('button', { name: 'Stoppen' })).toBeTruthy();
      fireEvent.keyDown(document.body, { key: 'Escape', isComposing: true });
      expect(screen.getByRole('button', { name: 'Stoppen' })).toBeTruthy();
    } finally {
      menu.remove();
    }
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('button', { name: 'Stoppen' })).toBeNull();
  });

  it('aborts the request on a sign-out while converting and ignores the late answer', async () => {
    const answer = deferred();
    const dictation = config({ transcribe: vi.fn(() => answer.promise) });
    show(dictation);
    type('Bitte mit Fundstellen:');
    await record();
    fireEvent.click(screen.getByRole('button', { name: 'Stoppen' }));
    await converting();
    await waitFor(() => expect(dictation.transcribe).toHaveBeenCalledTimes(1));
    act(() => { void reportOfflineAccountEnded(); });
    expect(dictation.transcribe.mock.calls[0][1].signal.aborted).toBe(true);
    await act(async () => { answer.resolve('Zu spät'); await answer.promise; });
    expect(field().value).toBe('Bitte mit Fundstellen:');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('does not pass the audio to the transcribe function of another chat after the chat changed', async () => {
    const first = config({ chatId: 1 });
    const second = config({ chatId: 2 });
    const view = show(first);
    await record();
    fireEvent.click(screen.getByRole('button', { name: 'Stoppen' }));
    view.rerender(view.ui(second));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(first.transcribe).not.toHaveBeenCalled();
    expect(second.transcribe).not.toHaveBeenCalled();
  });
});

describe('the start and the end of a recording are announced', () => {
  it('announces the wait for the microphone permission', async () => {
    const permission = deferred();
    navigator.mediaDevices.getUserMedia.mockReturnValueOnce(permission.promise);
    show();
    fireEvent.click(mic());
    fireEvent.click(await screen.findByRole('button', { name: 'Aufnahme starten' }));
    expect(await visible('Mikrofon wird gestartet …')).toBeTruthy();
    expect(announced()).toBe('Mikrofon wird gestartet …');
    await act(async () => { permission.resolve(openStream()); await permission.promise; });
    expect(await stopButton()).toBeTruthy();
    expect(announced()).toBe('Aufnahme läuft');
  });

  it('forgets the notice kept in memory after a sign-out, and keeps the marks of the storage', async () => {
    show(config({ provider: 'signout-provider' }), { account: null });
    await record();
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    fireEvent.click(mic());
    await stopButton();
    expect(screen.queryByRole('group')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    act(() => { void reportOfflineAccountEnded(); });
    fireEvent.click(mic());
    expect(await screen.findByRole('group')).toBeTruthy();
    cleanup();
    show(config(), { account: 'u1' });
    await record();
    cleanup();
    act(() => { void reportOfflineAccountEnded(); });
    show(config(), { account: 'u1' });
    fireEvent.click(mic());
    await stopButton();
    expect(screen.queryByRole('group')).toBeNull();
  });
});

describe('the microphone is off where the composer cannot send', () => {
  it.each([
    ['an archived chat', { archived: true }],
    ['a reached usage limit', { usageLimit: { usedUsdMicros: 1, limitUsdMicros: 1 } }],
  ])('for %s', (_name, props) => {
    show(config(), props);
    expect(mic().disabled).toBe(true);
  });
});

describe('the sign-in hook and the status answer', () => {
  it('removes a session listener with the returned function and lets the others run when one throws', async () => {
    const calls = [];
    const removeFirst = onSessionChange(() => calls.push('first'));
    const removeThrowing = onSessionChange(() => { throw new Error('broken'); });
    const removeLast = onSessionChange(() => calls.push('last'));
    await reportOfflineAccountEnded();
    expect(calls).toEqual(['first', 'last']);
    removeFirst();
    await reportOfflineAccountEnded();
    expect(calls).toEqual(['first', 'last', 'last']);
    removeThrowing();
    removeLast();
    await reportOfflineAccountEnded();
    expect(calls).toHaveLength(3);
  });

  it.each([
    ['available as text', { available: 'true', provider: 'elevenlabs', max_seconds: 30 }, null],
    ['a provider that is an inherited property', { available: true, provider: 'toString', max_seconds: 30 }, null],
    ['a usable maximum', { available: true, provider: 'elevenlabs', max_seconds: 30 }, { provider: 'elevenlabs', maxSeconds: 30 }],
    ['no maximum', { available: true, provider: 'elevenlabs' }, { provider: 'elevenlabs', maxSeconds: 60 }],
    ['a maximum of zero', { available: true, provider: 'elevenlabs', max_seconds: 0 }, { provider: 'elevenlabs', maxSeconds: 60 }],
    ['a negative maximum', { available: true, provider: 'elevenlabs', max_seconds: -5 }, { provider: 'elevenlabs', maxSeconds: 60 }],
    ['a maximum that is no number', { available: true, provider: 'elevenlabs', max_seconds: 'soon' }, { provider: 'elevenlabs', maxSeconds: 60 }],
    ['an infinite maximum', { available: true, provider: 'elevenlabs', max_seconds: Infinity }, { provider: 'elevenlabs', maxSeconds: 60 }],
  ])('reads %s', (_name, value, expected) => {
    expect(readDictationStatus(value)).toEqual(expected);
  });
});

describe('the real transcribeDictation call', () => {
  it.each([
    ['audio/mp4', 'mp4'],
    ['audio/ogg;codecs=opus', 'ogg'],
    ['audio/webm;codecs=opus', 'webm'],
  ])('posts the recording of type %s as the field audio and returns the text', async (type, extension) => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { text: 'Erkannter Text' } });
    const controller = new AbortController();
    const text = await createChatApi().transcribeDictation(42, new Blob(['voice'], { type }), { signal: controller.signal });
    expect(text).toBe('Erkannter Text');
    expect(post).toHaveBeenCalledTimes(1);
    const [url, body, options] = post.mock.calls[0];
    expect(url).toBe('/api/assistant/chats/42/dictation/');
    expect(body).toBeInstanceOf(FormData);
    expect([...body.keys()]).toEqual(['audio']);
    expect(body.get('audio').name).toBe(`dictation.${extension}`);
    expect(options.signal).toBe(controller.signal);
  });
});

describe('problems are named and the input stays usable', () => {
  const blocked = 'Das Mikrofon ist blockiert. Erlaube den Zugriff in den Browser-Einstellungen.';
  const problems = [
    ['empty', 'Keine Sprache erkannt.', true, () => Promise.reject(serverError('no_speech'))],
    ['empty text', 'Keine Sprache erkannt.', true, () => Promise.resolve('   ')],
    ['monthly cap', 'Das KI-Limit ist erreicht. Diktieren geht im Moment nicht.', false, () => Promise.reject(serverError('monthly_cap_reached'))],
    ['insufficient tokens', 'Das KI-Limit ist erreicht. Diktieren geht im Moment nicht.', false, () => Promise.reject(serverError('insufficient_tokens'))],
    ...['dictation_unavailable', 'unsupported_audio', 'audio_too_long', 'audio_too_large', 'dictation_failed', 'dictation_timeout', 'throttled', 'archived', 'quota_exceeded', 'something_new']
      .map((code) => [code, 'Die Aufnahme konnte nicht umgewandelt werden.', true, () => Promise.reject(serverError(code))]),
    ['no network', 'Die Aufnahme konnte nicht umgewandelt werden.', true, () => Promise.reject(new Error('Network Error'))],
  ];
  it.each(problems)('%s', async (name, text, again, answer) => {
    const dictation = config({ transcribe: vi.fn(answer) });
    show(dictation);
    type('Bitte mit Fundstellen:');
    await record();
    fireEvent.click(screen.getByRole('button', { name: 'Stoppen' }));
    expect((await screen.findByRole('alert')).textContent).toBe(text);
    const retry = screen.queryByRole('button', { name: 'Erneut aufnehmen' });
    expect(Boolean(retry)).toBe(again);
    expect(document.activeElement).toBe(retry || mic());
    expect(field().value).toBe('Bitte mit Fundstellen:');
    expect(field().readOnly).toBe(false);
    expect(announced()).toBe('');
    expect(dictation.transcribe).toHaveBeenCalledTimes(1);
    // One case waits for a retry that must not come; the others would only repeat the sleep.
    if (name === 'no network') {
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(dictation.transcribe).toHaveBeenCalledTimes(1);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Hinweis schliessen' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.activeElement).toBe(mic());
  });

  it.each([['NotAllowedError', true], ['SecurityError', true], ['NotFoundError', false]])('names a microphone error %s', async (name, isBlocked) => {
    localStorage.setItem('ucm.chat.dictation.notice.elevenlabs.u1', '1');
    navigator.mediaDevices.getUserMedia.mockRejectedValueOnce(Object.assign(new Error('no'), { name }));
    show();
    type('Bitte mit Fundstellen:');
    fireEvent.click(mic());
    expect((await screen.findByRole('alert')).textContent).toBe(isBlocked ? blocked : 'Die Aufnahme konnte nicht umgewandelt werden.');
    expect(Boolean(screen.queryByRole('button', { name: 'Erneut aufnehmen' }))).toBe(!isBlocked);
    expect(field().value).toBe('Bitte mit Fundstellen:');
  });

  it('records a second time after a failure and keeps what was typed', async () => {
    const transcribe = vi.fn().mockRejectedValueOnce(serverError('dictation_failed')).mockResolvedValueOnce('Zweiter Versuch');
    show(config({ transcribe }));
    type('Bitte mit Fundstellen:');
    await record();
    fireEvent.click(screen.getByRole('button', { name: 'Stoppen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Erneut aufnehmen' }));
    expect(await stopButton()).toBe(document.activeElement);
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Stoppen' }));
    await waitFor(() => expect(field().value).toBe('Bitte mit Fundstellen: Zweiter Versuch'));
    expect(transcribe).toHaveBeenCalledTimes(2);
  });
});
