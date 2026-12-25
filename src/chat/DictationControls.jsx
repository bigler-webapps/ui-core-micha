import React from 'react';
import { Box, Button, CircularProgress, IconButton, Typography, alpha, useMediaQuery } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import StopIcon from '@mui/icons-material/Stop';
import { DICTATION_ENDING_SECONDS, DICTATION_PROVIDERS, formatClock, problemAllowsRetry } from './dictationRules';

// Pieces of chat dictation inside the composer: the notice before the first recording, the row that replaces the
// actions while recording or converting, the problem line, and the announcement region.
// Controls carry `data-dictation-focus` so the composer can move the focus to the one the person needs next.

export const CHAT_DICTATION_NOTICE_SX = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 8px', px: 1.5, py: 1.25, minWidth: 0, bgcolor: 'action.hover', borderRadius: 1 };
export const CHAT_DICTATION_NOTICE_TEXT_SX = { flex: '1 1 260px', minWidth: 0 };
export const CHAT_DICTATION_NOTICE_ACTIONS_SX = { display: 'flex', gap: 0.5, ml: 'auto' };
export const CHAT_DICTATION_BUTTON_SX = { flex: '0 0 auto', whiteSpace: 'nowrap' };
// The problem line stays on one line; on a phone the text takes the full width, the close button its corner and the new attempt the next line.
export const CHAT_DICTATION_PROBLEM_SX = { display: 'flex', flexWrap: 'nowrap', alignItems: 'center', gap: '4px 8px', minWidth: 0, py: 0.5, pl: 1.5, pr: 0.5, borderRadius: 1, bgcolor: (theme) => alpha(theme.palette.error.main, 0.1), '@media (max-width:480px)': { flexWrap: 'wrap' } };
export const CHAT_DICTATION_PROBLEM_TEXT_SX = { flex: '1 1 auto', minWidth: 0, py: 0.5, '@media (max-width:480px)': { flex: '1 1 calc(100% - 56px)' } };
export const CHAT_DICTATION_PROBLEM_AGAIN_SX = { ...CHAT_DICTATION_BUTTON_SX, '@media (max-width:480px)': { ml: -1.5 } };
export const CHAT_DICTATION_PROBLEM_CLOSE_SX = { flex: '0 0 auto' };
export const CHAT_DICTATION_ROW_SX = { flex: '1 1 100%', display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1, minWidth: 0, minHeight: 36 };
export const CHAT_DICTATION_ROW_ACTIONS_SX = { display: 'flex', alignItems: 'center', gap: 0.5, ml: 'auto' };
export const CHAT_DICTATION_DOT_SX = { width: 9, height: 9, flex: '0 0 auto', borderRadius: '50%', bgcolor: 'error.main', animation: 'ucm-dictation-pulse 1.6s ease-in-out infinite', '@keyframes ucm-dictation-pulse': { '50%': { opacity: 0.35 } }, '@media (prefers-reduced-motion: reduce)': { animation: 'none' } };
export const CHAT_DICTATION_SPINNER_SX = { flex: '0 0 auto', '@media (prefers-reduced-motion: reduce)': { animation: 'none', '& .MuiCircularProgress-circle': { animation: 'none' } } };
export const CHAT_DICTATION_CLOCK_SX = { color: 'text.secondary', fontVariantNumeric: 'tabular-nums' };
export const CHAT_DICTATION_CLOCK_ENDING_SX = { color: 'error.main', fontWeight: 600, fontVariantNumeric: 'tabular-nums' };
// Visually hidden, still read by screen readers.
export const CHAT_DICTATION_LIVE_SX = { position: 'absolute', width: 1, height: 1, p: 0, m: '-1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap', border: 0 };

export function DictationNotice({ t, provider, appName, onCancel, onStart }) {
  const textId = React.useId();
  return (
    <Box role="group" aria-labelledby={textId} sx={CHAT_DICTATION_NOTICE_SX}>
      <Typography id={textId} variant="body2" component="p" sx={CHAT_DICTATION_NOTICE_TEXT_SX}>
        {t('Chat.dictation.notice', { provider: Object.hasOwn(DICTATION_PROVIDERS, provider) ? DICTATION_PROVIDERS[provider] : provider })}
        {' '}
        {appName ? t('Chat.dictation.noticeKeeps', { app: appName }) : t('Chat.dictation.noticeKeepsApp')}
      </Typography>
      <Box sx={CHAT_DICTATION_NOTICE_ACTIONS_SX}>
        <Button sx={CHAT_DICTATION_BUTTON_SX} onClick={onCancel}>{t('Chat.cancel')}</Button>
        <Button variant="contained" sx={CHAT_DICTATION_BUTTON_SX} data-dictation-focus="start" onClick={onStart}>{t('Chat.dictation.startRecording')}</Button>
      </Box>
    </Box>
  );
}

export function DictationProblem({ t, kind, onAgain, onClose }) {
  // The DOM order is the visual order: on a phone the close button stands before the new attempt.
  const narrow = useMediaQuery('(max-width:480px)');
  const again = problemAllowsRetry(kind) ? <Button key="again" sx={CHAT_DICTATION_PROBLEM_AGAIN_SX} data-dictation-focus="again" onClick={onAgain}>{t('Chat.dictation.again')}</Button> : null;
  const close = <IconButton key="close" aria-label={t('Chat.dismissNotice')} title={t('Chat.dismissNotice')} sx={CHAT_DICTATION_PROBLEM_CLOSE_SX} onClick={onClose}><CloseIcon fontSize="small" /></IconButton>;
  return (
    <Box sx={CHAT_DICTATION_PROBLEM_SX}>
      <Typography role="alert" variant="body2" component="p" sx={CHAT_DICTATION_PROBLEM_TEXT_SX}>{t(`Chat.dictation.problem.${kind}`)}</Typography>
      {narrow ? [close, again] : [again, close]}
    </Box>
  );
}

/**
 * The row inside the input frame while the microphone starts, records or the text is being made.
 * The clock is hidden from screen readers; the persistent region announces the state once.
 */
export function DictationRow({ t, phase, elapsed, maxSeconds, onCancel, onStop, stopAnswer }) {
  const recording = phase === 'recording';
  const ending = recording && maxSeconds - elapsed <= DICTATION_ENDING_SECONDS;
  const status = phase === 'starting' ? t('Chat.dictation.starting') : recording ? t('Chat.dictation.recording') : t('Chat.dictation.transcribing');
  return (
    <Box sx={CHAT_DICTATION_ROW_SX}>
      {recording ? <Box component="span" aria-hidden="true" sx={CHAT_DICTATION_DOT_SX} /> : <CircularProgress size={16} thickness={5} aria-hidden="true" sx={CHAT_DICTATION_SPINNER_SX} />}
      <Typography component="span" variant="body2" aria-hidden="true">{status}</Typography>
      {recording ? (
        <Typography component="span" variant="body2" aria-hidden="true" sx={ending ? CHAT_DICTATION_CLOCK_ENDING_SX : CHAT_DICTATION_CLOCK_SX}>
          {ending ? t('Chat.dictation.remaining', { n: Math.max(0, maxSeconds - elapsed) }) : `${formatClock(elapsed)} / ${formatClock(maxSeconds)}`}
        </Typography>
      ) : null}
      <Box sx={CHAT_DICTATION_ROW_ACTIONS_SX}>
        <Button sx={CHAT_DICTATION_BUTTON_SX} data-dictation-focus="cancel" onClick={onCancel}>{t('Chat.cancel')}</Button>
        {recording ? <Button variant="contained" startIcon={<StopIcon fontSize="small" />} sx={CHAT_DICTATION_BUTTON_SX} data-dictation-focus="stop" onClick={onStop}>{t('Chat.dictation.stop')}</Button> : null}
        {stopAnswer}
      </Box>
    </Box>
  );
}

export function DictationLiveRegion({ text }) {
  return <Box role="status" aria-live="polite" sx={CHAT_DICTATION_LIVE_SX}>{text}</Box>;
}
