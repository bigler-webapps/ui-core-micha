import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthContext } from '../auth/AuthContext';
import { onSessionChange } from '../offline/data/sessionHook';
import { hasDictationNotice, rememberDictationNotice } from './dictationConsent';
import { stopReading } from './readAloudPlayback';
import { canRecordDictation, createDictationRecorder } from './dictationRecorder';
import { DEFAULT_DICTATION_SECONDS, DICTATION_ENDING_SECONDS, conversionProblem, microphoneProblem, problemAllowsRetry } from './dictationRules';

const TICK_MS = 250;
const ESCAPE_OWNERS = '.MuiPopover-root, [role="menu"], [role="listbox"]';
const validLimit = (value) => (Number.isFinite(value) && value >= 1 ? Math.floor(value) : DEFAULT_DICTATION_SECONDS);
const now = () => performance.now();

/**
 * State of one dictation in a composer: notice -> (starting) -> recording -> converting -> text, or a problem.
 *
 * `config`: `{ provider, maxSeconds, chatId, ready, transcribe(blob, { signal }) }`, or nothing when dictation is off.
 * `onText(text)` receives the recognised text; the caller puts it into the draft.
 * Every attempt has a number. An answer, a timer or a permission that belongs to an older number is dropped, and the
 * microphone of an older attempt is released the moment the attempt ends or is replaced.
 * `focusRequest` names the control the person needs next (`start`, `stop`, `cancel`, `again`, `mic`, `input`).
 */
export function useDictation({ config, onText }) {
  const { t } = useTranslation();
  const accountId = useContext(AuthContext)?.user?.id ?? null;
  const [phase, setPhase] = useState('idle'); // idle | consent | starting | recording | converting
  const [problem, setProblem] = useState(null); // null | blocked | empty | failed | limit
  const [elapsed, setElapsed] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [focusRequest, setFocusRequest] = useState(null);
  const latest = useRef({});
  latest.current = { config, onText, accountId, t };
  const attempt = useRef(0);
  const live = useRef(null); // { id, phase, recorder, timer, abort }
  const focusSeq = useRef(0);
  const supported = Boolean(config) && canRecordDictation();
  const maxSeconds = validLimit(config?.maxSeconds);

  const focusOn = useCallback((target) => setFocusRequest({ target, seq: ++focusSeq.current }), []);
  // Ends the running attempt: timer, request and microphone. A later callback of it finds another number and stops.
  const release = useCallback(() => {
    attempt.current += 1;
    const current = live.current;
    live.current = null;
    if (!current) return;
    clearInterval(current.timer);
    current.abort?.abort();
    current.recorder.release();
  }, []);
  const toIdle = useCallback(() => { setPhase('idle'); setElapsed(0); }, []);
  const showProblem = useCallback((kind) => {
    release();
    toIdle();
    setProblem(kind);
    setAnnouncement('');
    focusOn(problemAllowsRetry(kind) ? 'again' : 'mic');
  }, [release, toIdle, focusOn]);

  const convert = useCallback(() => {
    const current = live.current;
    if (!current || current.phase !== 'recording') return;
    const { id } = current;
    clearInterval(current.timer);
    current.phase = 'converting';
    current.abort = new AbortController();
    setPhase('converting');
    setAnnouncement(latest.current.t('Chat.dictation.transcribing'));
    focusOn('cancel');
    const { signal } = current.abort;
    const transcribe = latest.current.config?.transcribe;
    current.recorder.stop()
      .then((blob) => (attempt.current === id ? transcribe(blob, { signal }) : undefined))
      .then((text) => {
        if (attempt.current !== id) return;
        const clean = typeof text === 'string' ? text.trim() : '';
        if (!clean) { showProblem('empty'); return; }
        release();
        toIdle();
        latest.current.onText(clean);
        setAnnouncement(latest.current.t('Chat.dictation.inserted'));
        focusOn('input');
      })
      .catch((error) => { if (attempt.current === id) showProblem(conversionProblem(error)); });
  }, [focusOn, release, showProblem, toIdle]);

  const record = useCallback(() => {
    // One voice at a time: a reading ends before the microphone opens.
    stopReading();
    release();
    const id = attempt.current;
    const recorder = createDictationRecorder({ onFailure: () => { if (attempt.current === id) showProblem('failed'); } });
    live.current = { id, phase: 'starting', recorder, timer: null, abort: null };
    setProblem(null);
    setElapsed(0);
    setAnnouncement(latest.current.t('Chat.dictation.starting'));
    setPhase('starting');
    focusOn('cancel');
    recorder.start().then((started) => {
      if (!started || attempt.current !== id) return;
      const startedAt = now();
      const limit = validLimit(latest.current.config?.maxSeconds);
      let warned = false;
      live.current.phase = 'recording';
      live.current.timer = setInterval(() => {
        if (attempt.current !== id) return;
        const seconds = Math.min(limit, Math.max(0, Math.floor((now() - startedAt) / 1000)));
        setElapsed(seconds);
        // Not before the first full second, so that the start of the recording is announced first.
        if (!warned && seconds > 0 && limit - seconds <= DICTATION_ENDING_SECONDS) {
          warned = true;
          setAnnouncement(latest.current.t('Chat.dictation.remaining', { n: limit - seconds }));
        }
        if (seconds >= limit) convert();
      }, TICK_MS);
      setPhase('recording');
      setAnnouncement(latest.current.t('Chat.dictation.recording'));
      focusOn('stop');
    }).catch((error) => { if (attempt.current === id) showProblem(microphoneProblem(error)); });
  }, [convert, focusOn, release, showProblem]);

  const begin = useCallback(() => {
    const { config: active, accountId: account } = latest.current;
    if (!active?.ready || live.current) return;
    stopReading();
    setProblem(null);
    setAnnouncement('');
    if (!hasDictationNotice(account, active.provider)) { setPhase('consent'); focusOn('start'); return; }
    record();
  }, [focusOn, record]);
  const confirm = useCallback(() => {
    const { config: active, accountId: account } = latest.current;
    if (!active?.ready || live.current) return;
    rememberDictationNotice(account, active.provider);
    record();
  }, [record]);
  const cancel = useCallback(() => {
    release();
    toIdle();
    setProblem(null);
    setAnnouncement(latest.current.t('Chat.dictation.cancelled'));
    focusOn('mic');
  }, [focusOn, release, toIdle]);
  const closeProblem = useCallback(() => { setProblem(null); focusOn('mic'); }, [focusOn]);
  const clearProblem = useCallback(() => setProblem(null), []);

  // A change of chat or account, a sign-out and the end of the composer let go of everything.
  const reset = useCallback(() => { toIdle(); setProblem(null); setAnnouncement(''); }, [toIdle]);
  const chatId = config?.chatId;
  const hasConfig = Boolean(config);
  const provider = config?.provider;
  useEffect(() => {
    reset();
    return release;
  }, [chatId, accountId, hasConfig, provider, release, reset]);
  useEffect(() => onSessionChange(() => { release(); reset(); }), [release, reset]);

  // Escape cancels from wherever the focus is. The key press ends here, so it does not also close a drawer or dialog.
  const active = phase !== 'idle';
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      // A popup on top of the composer (menu, picker) takes the key itself.
      if (event.target?.closest?.(ESCAPE_OWNERS)) return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [active, cancel]);

  return {
    supported, phase, problem, elapsed, maxSeconds, announcement, focusRequest,
    busy: phase === 'starting' || phase === 'recording' || phase === 'converting',
    begin, confirm, cancel, stop: convert, closeProblem, clearProblem,
  };
}
