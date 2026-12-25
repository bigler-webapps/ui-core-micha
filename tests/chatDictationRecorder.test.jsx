// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { AuthContext } from '../src/auth/AuthContext';
import { ChatComposer } from '../src/chat/ChatComposer';
import { canRecordDictation, createDictationRecorder, pickDictationFormat } from '../src/chat/dictationRecorder';
import { chatTranslations } from '../src/i18n/chatTranslations';
import { dropSessionAccount, reportOfflineAccount, reportOfflineAccountEnded } from '../src/offline/data/sessionHook';

const i18n = i18next.createInstance();
i18n.init({ lng: 'de', resources: { de: { translation: Object.fromEntries(Object.entries(chatTranslations).map(([key, value]) => [key, value.de_informal ?? value.de])) } }, interpolation: { escapeValue: false } });

// A microphone and a recorder in memory. Streams, recorders and the answers of the server are kept for inspection.
let streams;
let recorders;
let supported;
let failToCreate;
class FakeRecorder {
  static isTypeSupported = (type) => supported.includes(type);
  constructor(stream, options) {
    if (failToCreate) throw new Error('The recorder cannot be created.');
    this.stream = stream; this.options = options; this.mimeType = options?.mimeType || 'audio/x-browser-choice'; this.state = 'inactive'; recorders.push(this);
  }
  start() { this.state = 'recording'; }
  stop() {
    if (this.state === 'inactive') return;
    this.state = 'inactive';
    queueMicrotask(() => { this.ondataavailable?.({ data: new Blob(['voice'], { type: this.mimeType }) }); this.onstop?.(); });
  }
}
const openStream = () => { const stream = { tracks: [{ stopped: false, stop() { this.stopped = true; } }], getTracks() { return this.tracks; } }; streams.push(stream); return stream; };
const released = () => streams.length > 0 && streams.every((stream) => stream.tracks.every((track) => track.stopped));
const deferred = () => { const out = {}; out.promise = new Promise((resolve, reject) => { out.resolve = resolve; out.reject = reject; }); return out; };

const NOTICE_KEY = 'ucm.chat.dictation.notice.elevenlabs.u1';
let nowMs;
let answers;
const config = (extra = {}) => ({ provider: 'elevenlabs', maxSeconds: 60, chatId: 1, ready: true, transcribe: vi.fn(() => { const answer = deferred(); answers.push(answer); return answer.promise; }), ...extra });
const tree = (dictation, { account = 'u1', user, ...props } = {}) => (
  <I18nextProvider i18n={i18n}>
    <AuthContext.Provider value={{ user: user || { id: account } }}>
      <ChatComposer layout="compact" dictation={dictation} {...props} />
    </AuthContext.Provider>
  </I18nextProvider>
);
const mic = () => screen.getByRole('button', { name: 'Diktat starten' });
const field = () => screen.getByRole('textbox', { name: 'Nachricht' });
const stopButton = () => screen.findByRole('button', { name: 'Stoppen' });
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const problem = async () => (await screen.findByRole('alert')).textContent;
// The visible state line; the announcement region repeats its words for screen readers.
const converting = () => screen.findByText('Wird in Text umgewandelt …', { ignore: 'script, style, [role="status"]' });
const startingText = () => screen.findByText('Mikrofon wird gestartet …', { ignore: 'script, style, [role="status"]' });

async function recordFrom(view) {
  fireEvent.click(mic());
  await stopButton();
  return view;
}

beforeEach(() => {
  streams = [];
  recorders = [];
  answers = [];
  supported = ['audio/webm;codecs=opus'];
  failToCreate = false;
  nowMs = 1000;
  localStorage.clear();
  localStorage.setItem(NOTICE_KEY, '1');
  vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
  globalThis.MediaRecorder = FakeRecorder;
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn(async () => openStream()) } });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  // Some cases report accounts; the module state of the sign-in hook must not reach the next case.
  dropSessionAccount();
  delete globalThis.MediaRecorder;
  delete navigator.mediaDevices;
});

describe('the format of the recording', () => {
  it.each([
    ['Chrome', ['audio/webm;codecs=opus', 'audio/webm'], 'audio/webm;codecs=opus'],
    ['Firefox with Ogg only', ['audio/ogg;codecs=opus'], 'audio/ogg;codecs=opus'],
    ['Safari on iPhone', ['audio/mp4'], 'audio/mp4'],
    ['Safari naming the codec', ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4'], 'audio/mp4;codecs=mp4a.40.2'],
  ])('takes the format %s offers', async (_name, offered, expected) => {
    supported = offered;
    expect(pickDictationFormat()).toBe(expected);
    const recorder = createDictationRecorder();
    expect(await recorder.start()).toBe(true);
    expect(recorders[0].options).toEqual({ mimeType: expected });
    const blob = await recorder.stop();
    expect(blob.type).toBe(expected);
    expect(released()).toBe(true);
  });

  it('lets the browser choose when it names none of them and keeps the type it reports', async () => {
    supported = [];
    delete FakeRecorder.isTypeSupported;
    try {
      expect(pickDictationFormat()).toBe('');
      const recorder = createDictationRecorder();
      await recorder.start();
      expect(recorders[0].options).toBeUndefined();
      expect((await recorder.stop()).type).toBe('audio/x-browser-choice');
    } finally {
      FakeRecorder.isTypeSupported = (type) => supported.includes(type);
    }
  });

  it('cannot record without a recorder or a microphone interface, and then shows no microphone button', async () => {
    delete globalThis.MediaRecorder;
    expect(canRecordDictation()).toBe(false);
    await expect(createDictationRecorder().start()).rejects.toMatchObject({ name: 'NotSupportedError' });
    expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
    render(tree(config()));
    expect(screen.queryByRole('button', { name: 'Diktat starten' })).toBeNull();
    cleanup();
    globalThis.MediaRecorder = FakeRecorder;
    delete navigator.mediaDevices;
    expect(canRecordDictation()).toBe(false);
    render(tree(config()));
    expect(screen.queryByRole('button', { name: 'Diktat starten' })).toBeNull();
  });
});

describe('the microphone is released at once', () => {
  const ways = [
    ['Stop', async () => { fireEvent.click(screen.getByRole('button', { name: 'Stoppen' })); }],
    ['Cancel', async () => { fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' })); }],
    ['Escape', async () => { fireEvent.keyDown(document.body, { key: 'Escape' }); }],
    ['the maximum time', async () => { nowMs += 60000; await converting(); }],
    ['a change of chat', async (view) => { view.rerender(tree(config({ chatId: 2 }))); }],
    ['the end of the composer', async (view) => { view.unmount(); }],
    ['the start of a sign-out', async () => { act(() => { void reportOfflineAccountEnded(); }); }],
    ['another account in the page', async () => { act(() => { reportOfflineAccount('u1'); reportOfflineAccount('u-other'); }); }],
    ['another account in the sign-in context', async (view) => { view.rerender(tree(config(), { account: 'u-other' })); }],
    ['a recorder that fails', async () => { act(() => recorders[0].onerror({ error: new Error('broken') })); }],
    ['a recorder that stops by itself', async () => { act(() => recorders[0].onstop()); }],
    ['a microphone that is taken away', async () => { act(() => streams[0].tracks[0].onended()); }],
  ];
  it.each(ways)('on %s', async (_name, leave) => {
    const view = await recordFrom(render(tree(config())));
    expect(released()).toBe(false);
    await leave(view);
    expect(released()).toBe(true);
  });

  it('names a recorder that fails or stops by itself as a failed conversion and offers a new attempt', async () => {
    const dictation = config();
    await recordFrom(render(tree(dictation)));
    act(() => recorders[0].onstop());
    expect(await problem()).toBe('Die Aufnahme konnte nicht umgewandelt werden.');
    expect(screen.getByRole('button', { name: 'Erneut aufnehmen' })).toBeTruthy();
    expect(dictation.transcribe).not.toHaveBeenCalled();
  });

  it('names a recorder error as a failed conversion', async () => {
    const dictation = config();
    await recordFrom(render(tree(dictation)));
    act(() => recorders[0].onerror({ error: new Error('broken') }));
    expect(await problem()).toBe('Die Aufnahme konnte nicht umgewandelt werden.');
    expect(screen.getByRole('button', { name: 'Erneut aufnehmen' })).toBeTruthy();
    expect(dictation.transcribe).not.toHaveBeenCalled();
  });

  it('lets go of the microphone when dictation is switched off or the provider changes while recording', async () => {
    const view = await recordFrom(render(tree(config())));
    view.rerender(tree(null));
    expect(released()).toBe(true);
    expect(screen.queryByRole('button', { name: 'Stoppen' })).toBeNull();
    cleanup();
    streams = [];
    localStorage.setItem('ucm.chat.dictation.notice.other-provider.u1', '1');
    const second = await recordFrom(render(tree(config())));
    second.rerender(tree(config({ provider: 'other-provider' })));
    expect(released()).toBe(true);
  });

  it('lets go of the microphone when dictation is switched off during the conversion', async () => {
    const dictation = config();
    const view = await recordFrom(render(tree(dictation)));
    fireEvent.click(screen.getByRole('button', { name: 'Stoppen' }));
    await converting();
    view.rerender(tree(null));
    expect(released()).toBe(true);
    await flush();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('lets go of the microphone when the recorder cannot be created', async () => {
    failToCreate = true;
    render(tree(config()));
    fireEvent.click(mic());
    expect(await problem()).toBe('Die Aufnahme konnte nicht umgewandelt werden.');
    expect(released()).toBe(true);
  });

  it('keeps recording when the same account is reported again with a refreshed user object', async () => {
    reportOfflineAccount('u1');
    const view = await recordFrom(render(tree(config(), { user: { id: 'u1', name: 'A' } })));
    view.rerender(tree(config(), { user: { id: 'u1', name: 'B' } }));
    reportOfflineAccount('u1');
    reportOfflineAccount('u1');
    await flush();
    expect(released()).toBe(false);
    expect(screen.getByRole('button', { name: 'Stoppen' })).toBeTruthy();
  });

  it('keeps recording across a short loss of the connection', async () => {
    const view = await recordFrom(render(tree(config(), { connected: true })));
    view.rerender(tree(config(), { connected: false }));
    expect(released()).toBe(false);
    expect(screen.getByRole('button', { name: 'Stoppen' })).toBeTruthy();
  });
});

describe('a permission that arrives late', () => {
  const leaves = [
    ['a change of chat', (view) => view.rerender(tree(config({ chatId: 2 })))],
    ['the end of the composer', (view) => view.unmount()],
    ['Cancel', () => fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))],
    ['the start of a sign-out', () => { void reportOfflineAccountEnded(); }],
  ];
  it.each(leaves)('closes the microphone again after %s', async (_name, leave) => {
    const permission = deferred();
    navigator.mediaDevices.getUserMedia.mockReturnValueOnce(permission.promise);
    const view = render(tree(config()));
    fireEvent.click(mic());
    await startingText();
    expect(recorders).toHaveLength(0);
    await act(async () => { leave(view); });
    const stream = openStream();
    await act(async () => { permission.resolve(stream); await permission.promise; });
    expect(stream.tracks[0].stopped).toBe(true);
    expect(recorders).toHaveLength(0);
    expect(screen.queryByText('Aufnahme läuft')).toBeNull();
  });

  it('names a refused permission and ignores a refusal that arrives after the person left', async () => {
    const permission = deferred();
    navigator.mediaDevices.getUserMedia.mockReturnValueOnce(permission.promise);
    const view = render(tree(config()));
    fireEvent.click(mic());
    await startingText();
    view.rerender(tree(config({ chatId: 2 })));
    await act(async () => { permission.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' })); await permission.promise.catch(() => {}); });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('a late answer', () => {
  it('never reaches a draft that was cancelled', async () => {
    const dictation = config();
    render(tree(dictation));
    fireEvent.change(field(), { target: { value: 'Bitte mit Fundstellen:' } });
    await recordFrom({});
    fireEvent.click(screen.getByRole('button', { name: 'Stoppen' }));
    await converting();
    await waitFor(() => expect(answers).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(dictation.transcribe.mock.calls[0][1].signal.aborted).toBe(true);
    await act(async () => { answers[0].resolve('Zu spät'); await answers[0].promise; });
    expect(field().value).toBe('Bitte mit Fundstellen:');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    ['the composer of the same chat window', (chat) => tree(config({ chatId: chat }), {})],
    ['a new composer', (chat) => <React.Fragment key={chat}>{tree(config({ chatId: chat }))}</React.Fragment>],
  ])('never reaches another chat: %s', async (_name, chatTree) => {
    const first = config({ chatId: 1 });
    const view = render(tree(first));
    fireEvent.change(field(), { target: { value: 'Erster Chat' } });
    await recordFrom(view);
    fireEvent.click(screen.getByRole('button', { name: 'Stoppen' }));
    await converting();
    await waitFor(() => expect(answers).toHaveLength(1));
    view.rerender(chatTree(2));
    expect(first.transcribe.mock.calls[0][1].signal.aborted).toBe(true);
    await act(async () => { answers[0].resolve('Text für Chat 1'); await answers[0].promise; });
    expect(field().value).not.toContain('Text für Chat 1');
    expect(screen.queryByText('Wird in Text umgewandelt …')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('ignores an error that arrives after the cancel', async () => {
    render(tree(config()));
    await recordFrom({});
    fireEvent.click(screen.getByRole('button', { name: 'Stoppen' }));
    await waitFor(() => expect(answers).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    await act(async () => { answers[0].reject(new Error('Network Error')); await answers[0].promise.catch(() => {}); });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('the recording is not stored in the browser', () => {
  it('writes nothing but the notice mark to the storage', async () => {
    const dictation = config({ transcribe: vi.fn(async () => 'Text') });
    render(tree(dictation));
    await recordFrom({});
    fireEvent.click(screen.getByRole('button', { name: 'Stoppen' }));
    await waitFor(() => expect(field().value).toBe('Text'));
    expect(Object.keys(localStorage)).toEqual([NOTICE_KEY]);
    expect(sessionStorage.length).toBe(0);
  });
});
