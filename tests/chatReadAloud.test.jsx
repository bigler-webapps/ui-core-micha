// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { AuthContext } from '../src/auth/AuthContext';
import { ChatComposer } from '../src/chat/ChatComposer';
import ChatThread from '../src/chat/ChatThread';
import { stopReading } from '../src/chat/readAloudPlayback';
import { chatTranslations } from '../src/i18n/chatTranslations';
import { reportOfflineAccountEnded } from '../src/offline/data/sessionHook';
import { installSpeech, removeSpeech, voice } from './speechSynthesisMock';

const i18n = i18next.createInstance();
i18n.init({ lng: 'de', resources: { de: { translation: Object.fromEntries(Object.entries(chatTranslations).map(([key, value]) => [key, value.de_informal ?? value.de])) } }, interpolation: { escapeValue: false } });

const VOICES = [voice('Anna', 'de-DE', true, true), voice('Daniel', 'en-GB'), voice('Google Deutsch', 'de-DE', false)];
const GERMAN = 'Der Weg zur Klinik dauert oft über eine Stunde. Die Fahrt ist für viele sehr teuer.';
const ENGLISH = 'Most people talk about the cost of transport, not about the treatment itself.';
const SWAHILI = 'Safari ya kwenda hospitali ni ndefu, na nauli ni ghali kuliko matibabu.';
const SPANISH = 'El camino a la clínica es largo y los costos son altos para muchas personas de la región.';
const source = { label: 'Interview', folder: 'Archiv', reference: 'Archiv/Interview' };
const turn = (id, text = GERMAN, extra = {}) => ({ id, seq: id, user_text: `Frage ${id}`, assistant_text: text, state: 'completed', sources: [source], ...extra });

let synth;
const view = (turns, props = {}) => {
  const ui = (nextTurns = turns, extra = {}) => <I18nextProvider i18n={i18n}><ChatThread turns={nextTurns} chat={{ id: 1 }} {...props} {...extra} /></I18nextProvider>;
  return { ...render(ui()), ui };
};
const speaker = () => screen.getByRole('button', { name: 'Antwort vorlesen' });
const stopper = () => screen.getByRole('button', { name: 'Vorlesen stoppen' });
const speakers = () => screen.queryAllByRole('button', { name: 'Antwort vorlesen' });
const lastPiece = () => synth.spoken.at(-1);

beforeEach(() => { synth = installSpeech(VOICES); localStorage.clear(); });
afterEach(() => { stopReading(); cleanup(); removeSpeech(); delete globalThis.MediaRecorder; delete navigator.mediaDevices; });

describe('the speaker below an answer', () => {
  it('stands at the right end of the sources row and reads nothing by itself', () => {
    view([turn(1)]);
    const row = screen.getByRole('button', { name: '1 Quelle' }).parentElement;
    expect(row.lastElementChild.contains(speaker())).toBe(true);
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it('reads on a click, becomes the stop sign, keeps the focus, ends on a click and starts again from the beginning', () => {
    view([turn(1)]);
    const button = speaker();
    button.focus();
    fireEvent.click(button);
    expect(stopper()).toBe(button);
    expect(button.textContent).toBe('');
    expect(document.activeElement).toBe(button);
    expect(synth.spoken.map((piece) => piece.text)).toEqual(['Der Weg zur Klinik dauert oft über eine Stunde.', 'Die Fahrt ist für viele sehr teuer.']);
    expect(synth.spoken[0].voice.name).toBe('Anna');
    act(() => synth.start(synth.spoken[0]));
    fireEvent.click(button);
    expect(synth.cancel).toHaveBeenCalled();
    expect(speaker()).toBe(button);
    expect(document.activeElement).toBe(button);
    synth.spoken.length = 0;
    fireEvent.click(button);
    expect(synth.spoken[0].text).toBe('Der Weg zur Klinik dauert oft über eine Stunde.');
  });

  it('returns to the speaker when the answer is read to its end', () => {
    view([turn(1)]);
    fireEvent.click(speaker());
    act(() => { synth.start(synth.spoken[0]); synth.end(lastPiece()); });
    expect(speaker().textContent).toBe('');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('is there only for a finished answer, also in an archived chat', () => {
    view([turn(1, GERMAN, { state: 'generating' }), turn(2, GERMAN, { state: 'interrupted' }), turn(3, GERMAN, { state: 'failed', error_code: 'x' }), turn(4, GERMAN, { state: 'cancelled', error_code: 'x' }), turn(5, GERMAN, { state: 'completed', assistant_text: '' })]);
    expect(speakers()).toHaveLength(0);
    cleanup();
    view([turn(1)], { readOnly: true });
    expect(speakers()).toHaveLength(1);
  });

  it('stands beside the text of an answer without sources, not in a row of its own, and is not read aloud', () => {
    view([turn(1, GERMAN, { sources: [] })]);
    expect(speakers()).toHaveLength(1);
    expect(screen.queryByText(/Quelle/)).toBeNull();
    const answer = screen.getByText(GERMAN).parentElement.parentElement;
    expect(answer.contains(speaker())).toBe(false);
    expect(answer.parentElement.contains(speaker())).toBe(true);
  });
});

describe('which answers have a speaker', () => {
  it('is decided by the language of the answer, not the app, and needs a voice that works on the device', () => {
    view([turn(1, GERMAN), turn(2, ENGLISH), turn(3, SWAHILI), turn(4, SPANISH)]);
    expect(speakers()).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: '1 Quelle' })).toHaveLength(4);
    fireEvent.click(speakers()[1]);
    expect(synth.spoken[0].voice.name).toBe('Daniel');
  });

  it('has no speaker for an answer without readable text', () => {
    view([turn(1, '   '), turn(2, '---'), turn(3, '* * *')]);
    expect(speakers()).toHaveLength(0);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('uses the language of the app for a text too short to tell', () => {
    view([turn(1, 'Okay.')]);
    expect(speakers()).toHaveLength(1);
    fireEvent.click(speaker());
    expect(synth.spoken[0].voice.name).toBe('Anna');
  });

  it('leaves the answer as it is when no voice fits or the browser cannot speak', () => {
    cleanup();
    synth.voices = [voice('Google Deutsch', 'de-DE', false)];
    view([turn(1)]);
    expect(speakers()).toHaveLength(0);
    cleanup();
    removeSpeech();
    view([turn(1)]);
    expect(speakers()).toHaveLength(0);
    expect(screen.getByRole('button', { name: '1 Quelle' })).toBeTruthy();
  });

  it('shows the speaker as soon as the voices are there', () => {
    cleanup();
    synth = installSpeech([]);
    view([turn(1)]);
    expect(speakers()).toHaveLength(0);
    act(() => synth.setVoices(VOICES, true));
    expect(speakers()).toHaveLength(1);
  });
});

describe('one voice at a time', () => {
  it('ends the first answer when another one starts', () => {
    view([turn(1), turn(2, ENGLISH)]);
    fireEvent.click(speakers()[0]);
    const firstPieces = synth.speak.mock.calls.length;
    synth.cancel.mockClear();
    fireEvent.click(speakers()[0]);
    expect(screen.getAllByRole('button', { name: 'Vorlesen stoppen' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Antwort vorlesen' })).toHaveLength(1);
    // The first reading is cancelled before any piece of the second answer is queued, never after it.
    expect(synth.cancel).toHaveBeenCalled();
    expect(synth.speak.mock.calls.length).toBeGreaterThan(firstPieces);
    expect(Math.max(...synth.cancel.mock.invocationCallOrder)).toBeLessThan(Math.min(...synth.speak.mock.invocationCallOrder.slice(firstPieces)));
    expect(lastPiece().voice.name).toBe('Daniel');
  });

  it('does not end on scrolling, a new message or older answers loading', () => {
    const { rerender, ui } = view([turn(2), turn(3, ENGLISH)]);
    fireEvent.click(speakers()[0]);
    fireEvent.scroll(screen.getByRole('log'));
    rerender(ui([turn(2), turn(3, ENGLISH), turn(4, GERMAN, { state: 'generating' })]));
    rerender(ui([turn(1), turn(2), turn(3, ENGLISH), turn(4)]));
    expect(stopper()).toBeTruthy();
    expect(synth.cancel).toHaveBeenCalledTimes(1);
  });

  const reading = () => { fireEvent.click(speaker()); expect(stopper()).toBeTruthy(); synth.cancel.mockClear(); };

  it('ends when the chat changes', () => {
    const { rerender, ui } = view([turn(1)]);
    reading();
    rerender(ui([turn(1)], { chat: { id: 2 } }));
    expect(synth.cancel).toHaveBeenCalled();
    expect(speaker()).toBeTruthy();
  });

  it('ends when the chat closes', () => {
    const { unmount } = view([turn(1)]);
    reading();
    unmount();
    expect(synth.cancel).toHaveBeenCalled();
  });

  it('ends on sign-out', async () => {
    view([turn(1)]);
    reading();
    await act(async () => { await reportOfflineAccountEnded(); });
    expect(synth.cancel).toHaveBeenCalled();
    expect(speaker()).toBeTruthy();
  });

  it('ends when the page is left', () => {
    view([turn(1)]);
    reading();
    act(() => { window.dispatchEvent(new Event('pagehide')); });
    expect(synth.cancel).toHaveBeenCalled();
    expect(speaker()).toBeTruthy();
  });

  it('ends when a dictation starts, before the microphone opens', async () => {
    class Recorder { static isTypeSupported = () => true; }
    globalThis.MediaRecorder = Recorder;
    const getUserMedia = vi.fn(async () => ({ getTracks: () => [] }));
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
    const dictation = { provider: 'elevenlabs', maxSeconds: 60, chatId: 1, ready: true, appName: 'Maana', transcribe: vi.fn() };
    render(<I18nextProvider i18n={i18n}><AuthContext.Provider value={{ user: { id: 'u1' } }}>
      <ChatThread turns={[turn(1)]} chat={{ id: 1 }} />
      <ChatComposer layout="compact" dictation={dictation} onSend={() => true} />
    </AuthContext.Provider></I18nextProvider>);
    reading();
    fireEvent.click(screen.getByRole('button', { name: 'Diktat starten' }));
    expect(synth.cancel).toHaveBeenCalled();
    expect(speaker()).toBeTruthy();
    expect(getUserMedia).not.toHaveBeenCalled();
    // The notice is open (an inline group, no dialog): a new reading ends before the recording step opens the microphone.
    const startRecording = screen.getByRole('button', { name: 'Aufnahme starten' });
    expect(startRecording.closest('[role="group"]')).not.toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(speaker());
    expect(stopper()).toBeTruthy();
    synth.cancel.mockClear();
    await act(async () => { fireEvent.click(startRecording); });
    await waitFor(() => expect(getUserMedia).toHaveBeenCalled());
    expect(synth.cancel).toHaveBeenCalled();
    expect(synth.cancel.mock.invocationCallOrder[0]).toBeLessThan(getUserMedia.mock.invocationCallOrder[0]);
    expect(speaker()).toBeTruthy();
  });
});

describe('a failure', () => {
  it('is named beside the speaker, announced, and a new click tries again', () => {
    view([turn(1)]);
    fireEvent.click(speaker());
    act(() => synth.fail(synth.spoken[0]));
    const note = screen.getByRole('alert');
    expect(note.textContent).toBe('Vorlesen hat nicht geklappt.');
    expect(note.parentElement.contains(speaker())).toBe(true);
    fireEvent.click(speaker());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(stopper()).toBeTruthy();
  });

  it('counts a muted tab (every piece ends without starting) as a failure', () => {
    view([turn(1)]);
    fireEvent.click(speaker());
    act(() => synth.end(lastPiece()));
    expect(screen.getByRole('alert').textContent).toBe('Vorlesen hat nicht geklappt.');
  });

  it('is no failure when the person ends the reading', () => {
    view([turn(1)]);
    fireEvent.click(speaker());
    const first = synth.spoken[0];
    fireEvent.click(stopper());
    act(() => synth.fail(first, 'canceled'));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
