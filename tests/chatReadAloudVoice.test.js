// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, renderHook } from '@testing-library/react';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import MarkdownReply from '../src/chat/MarkdownReply';
import { chatTranslations } from '../src/i18n/chatTranslations';
import { recogniseLanguage } from '../src/chat/readAloudLanguage';
import { chooseVoice } from '../src/chat/readAloudVoice';
import { spokenTextOf, speechPieces } from '../src/chat/readAloudText';
import { stopReading, toggleReading, useReadingState, useSpeechVoices } from '../src/chat/readAloudPlayback';
import { installSpeech, removeSpeech, voice } from './speechSynthesisMock';

const i18n = i18next.createInstance();
i18n.init({ lng: 'de', resources: { de: { translation: Object.fromEntries(Object.entries(chatTranslations).map(([key, value]) => [key, value.de])) } }, interpolation: { escapeValue: false } });

afterEach(() => { stopReading(); cleanup(); removeSpeech(); vi.useRealTimers(); });

describe('the voice of the device', () => {
  it('takes only voices that the browser says work on the device', () => {
    const online = voice('Google Deutsch', 'de-DE', false, true);
    expect(chooseVoice([online], 'de')).toBeNull();
    expect(chooseVoice([{ ...voice('Anna', 'de-DE'), localService: 'true' }, { ...voice('Petra', 'de-DE'), localService: undefined }], 'de')).toBeNull();
    expect(chooseVoice([online, voice('Anna', 'de-DE')], 'de').name).toBe('Anna');
  });

  it('prefers natural voices, then the usual region, then the default of the device', () => {
    expect(chooseVoice([voice('Fred', 'en-GB', true, true), voice('Samantha', 'en-US')], 'en').name).toBe('Samantha');
    expect(chooseVoice([voice('Samantha', 'en-US', true, true), voice('Daniel', 'en-GB')], 'en').name).toBe('Daniel');
    expect(chooseVoice([voice('Petra', 'de-AT'), voice('Anna', 'de-DE')], 'de').name).toBe('Anna');
    expect(chooseVoice([voice('Petra', 'de-AT'), voice('Markus', 'de-CH', true, true)], 'de').name).toBe('Markus');
    expect(chooseVoice([voice('Zoe', 'fr_CA'), voice('Amelie', 'fr-FR')], 'fr').name).toBe('Amelie');
    expect(chooseVoice([voice('Rehema', 'sw-TZ'), voice('Zuri', 'sw-KE')], 'sw').name).toBe('Zuri');
  });

  it('has no voice for a language that the device does not have', () => {
    expect(chooseVoice([voice('Anna', 'de-DE')], 'sw')).toBeNull();
    expect(chooseVoice([], 'de')).toBeNull();
  });
});

describe('the language of the answer', () => {
  it.each([
    ['de', 'In den Interviews geht es vor allem um Zugang und Kosten. Der Weg zur nächsten Klinik dauert oft über eine Stunde.'],
    ['en', 'Most people talk about transport, not about the treatment itself.'],
    ['fr', 'La plupart des personnes parlent du transport, et non du traitement.'],
    ['sw', 'Safari ya kwenda hospitali ni ndefu, na nauli ni ghali kuliko matibabu.'],
  ])('recognises %s', (language, text) => {
    expect(recogniseLanguage(text, language === 'de' ? 'sw' : 'de')).toBe(language);
  });

  it('uses the language of the app for a text too short to tell', () => {
    expect(recogniseLanguage('Okay, danke!', 'fr')).toBe('fr');
    expect(recogniseLanguage('', 'sw')).toBe('sw');
  });

  it('recognises a short German sentence and falls back to the app language when no common word is there', () => {
    expect(recogniseLanguage('Die Zahl lautet vier.', 'sw')).toBe('de');
    expect(recogniseLanguage('Okay Mango Quark Tempo', 'fr')).toBe('fr');
  });

  it.each([
    'El camino a la clínica es largo y los costos son altos para muchas personas de la región.',
    'Il viaggio verso la clinica più vicina dura spesso più di un’ora e costa molto.',
    'A maioria das pessoas fala sobre o transporte e não sobre o tratamento em si.',
    'De meeste mensen praten over het vervoer en niet over de behandeling zelf.',
    'Większość ludzi mówi o transporcie, a nie o samym leczeniu w szpitalu.',
  ])('has none for a longer text in another language: %s', (text) => {
    expect(recogniseLanguage(text, 'de')).toBeNull();
  });

  it.each([
    ['de', 'Das Projekt läuft seit März und endet voraussichtlich im Dezember.'],
    ['en', 'The research identified several themes across the documents.'],
    ['fr', 'Beaucoup de gens disent que le traitement coûte moins cher que le voyage.'],
    ['fr', 'Il n’y a personne de disponible le week-end.'],
    ['sw', 'Watu wengi wanazungumzia usafiri, si matibabu yenyewe.'],
  ])('recognises %s in ordinary sentences: %s', (language, text) => {
    expect(recogniseLanguage(text, 'x')).toBe(language);
  });
});

describe('the spoken text', () => {
  const spokenOf = (text) => {
    const { container } = render(React.createElement(I18nextProvider, { i18n }, React.createElement(MarkdownReply, { text })));
    return spokenTextOf(container);
  };

  it('reads headings, paragraphs, lists, tables and link texts in order, and what the person sees for a protected passage', () => {
    const spoken = spokenOf('## Ergebnis\n\nDer Wert [MASKED] steht im **[Bericht](https://example.org/geheim)**.\n\n- Erstens\n- Zweiter Punkt\n\n| Name | Wert |\n|---|---|\n| A | 2.4 |');
    expect(spoken).toBe('Ergebnis. Der Wert geschützt steht im Bericht. Erstens. Zweiter Punkt. Name, Wert. A, 2.4.');
    expect(spoken).not.toMatch(/MASKED|\*|#|example\.org|\|/);
  });

  it('keeps a number such as 2.4 in one piece and reads a long answer to its end in short pieces', () => {
    expect(speechPieces('Der Wert ist 2.4 Prozent. Ende!')).toEqual(['Der Wert ist 2.4 Prozent.', 'Ende!']);
    const long = Array.from({ length: 60 }, (_, index) => `Dies ist der Satz Nummer ${index} mit einigen Worten dazu.`).join(' ');
    const pieces = speechPieces(long);
    expect(pieces).toHaveLength(60);
    expect(pieces.join(' ')).toBe(long);
    const unbroken = Array.from({ length: 80 }, () => 'wort').join(' ');
    const chunks = speechPieces(unbroken);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 180)).toBe(true);
    expect(chunks.join(' ')).toBe(unbroken);
  });
});

describe('voices that arrive late', () => {
  it('shows them when the browser reports them', () => {
    const synth = installSpeech([]);
    const { result } = renderHook(() => useSpeechVoices());
    expect(result.current).toHaveLength(0);
    act(() => synth.setVoices([voice('Anna', 'de-DE')], true));
    expect(result.current.map((item) => item.name)).toEqual(['Anna']);
  });

  it('finds them without a signal (Safari on iPhone)', () => {
    vi.useFakeTimers();
    const synth = installSpeech([]);
    const { result } = renderHook(() => useSpeechVoices());
    act(() => synth.setVoices([voice('Anna', 'de-DE')], false));
    expect(result.current).toHaveLength(0);
    act(() => { vi.advanceTimersByTime(300); });
    expect(result.current).toHaveLength(1);
  });
});

describe('reading', () => {
  const anna = voice('Anna', 'de-DE');
  const state = (key) => renderHook(() => useReadingState(key));

  beforeEach(() => { installSpeech([anna]); });

  it('reads a long answer to its end and then returns to rest', () => {
    const synth = window.speechSynthesis;
    const text = Array.from({ length: 30 }, (_, index) => `Satz ${index} steht hier.`).join(' ');
    const { result } = state('a');
    act(() => toggleReading('a', text, anna));
    expect(synth.speak).toHaveBeenCalledTimes(30);
    expect(synth.spoken.every((utterance) => utterance.voice === anna && utterance.lang === 'de-DE')).toBe(true);
    expect(result.current).toEqual({ reading: true, failed: false });
    act(() => { synth.start(synth.spoken[0]); synth.end(synth.spoken[0]); });
    expect(result.current.reading).toBe(true);
    act(() => { synth.start(synth.spoken[29]); synth.end(synth.spoken[29]); });
    expect(result.current).toEqual({ reading: false, failed: false });
  });

  it('counts a reading that never began as a failure, not as finished', () => {
    const synth = window.speechSynthesis;
    const { result } = state('a');
    act(() => toggleReading('a', 'Ein Satz. Noch ein Satz.', anna));
    act(() => synth.end(synth.spoken.at(-1)));
    expect(result.current).toEqual({ reading: false, failed: true });
  });

  it('counts a browser that never says anything as a failure after a wait, but not a reading that began', () => {
    vi.useFakeTimers();
    const synth = window.speechSynthesis;
    const { result } = state('a');
    act(() => toggleReading('a', 'Ein Satz.', anna));
    act(() => { vi.advanceTimersByTime(10000); });
    expect(result.current).toEqual({ reading: false, failed: true });
    act(() => toggleReading('a', 'Ein Satz. Noch ein Satz.', anna));
    act(() => { synth.start(synth.spoken.at(-2)); vi.advanceTimersByTime(10000); });
    expect(result.current).toEqual({ reading: true, failed: false });
  });

  it('names a failure in the middle and stops the rest', () => {
    const synth = window.speechSynthesis;
    const { result } = state('a');
    act(() => toggleReading('a', 'Ein Satz. Noch ein Satz. Der dritte.', anna));
    act(() => { synth.start(synth.spoken[0]); synth.fail(synth.spoken[1]); });
    expect(result.current).toEqual({ reading: false, failed: true });
    expect(synth.cancel).toHaveBeenCalled();
    act(() => toggleReading('a', 'Ein Satz.', anna));
    expect(result.current).toEqual({ reading: true, failed: false });
  });

  it('does not count an ending on purpose as a failure', () => {
    const synth = window.speechSynthesis;
    const { result } = state('a');
    act(() => toggleReading('a', 'Ein Satz. Noch ein Satz.', anna));
    const [first] = synth.spoken;
    act(() => { stopReading(); synth.fail(first, 'canceled'); synth.fail(first, 'interrupted'); synth.end(synth.spoken.at(-1)); });
    expect(result.current).toEqual({ reading: false, failed: false });
  });
});
