import React, { useMemo } from 'react';
import { Button, Typography, alpha } from '@mui/material';
import VolumeUpOutlinedIcon from '@mui/icons-material/VolumeUpOutlined';
import StopIcon from '@mui/icons-material/Stop';
import { useTranslation } from 'react-i18next';
import { appLanguageOf, recogniseLanguage } from './readAloudLanguage';
import { canReadAloud, toggleReading, useReadingState, useSpeechVoices } from './readAloudPlayback';
import { chooseVoice } from './readAloudVoice';
import { spokenTextOf } from './readAloudText';

// `ml`: the icon of the speaker stands at the left edge of the answer text, its pill 8px further left, like in the prototype.
export const CHAT_READ_ALOUD_ACTION_SX = { color: 'text.secondary', minWidth: 40, px: 1, ml: -1, borderRadius: '999px', '&:not(:disabled):hover': { color: 'primary.main', bgcolor: 'action.hover' } };
export const CHAT_READ_ALOUD_ACTIVE_SX = { color: 'primary.main', fontWeight: 500, gap: 0.75, pr: 1.75, bgcolor: (theme) => alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.2 : 0.09), '&:not(:disabled):hover': { bgcolor: (theme) => alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.28 : 0.14) } };
export const CHAT_READ_ALOUD_FAILED_SX = { color: 'error.main' };

// The markdown source without its signs and addresses; enough to tell the language.
const plainOf = (markdown) => String(markdown || '').replace(/\[MASKED\]/g, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, ' ').replace(/[#*_`>|~-]+/g, ' ');

/**
 * The voice of the device for this answer, or `null` (no speaker): the language of the answer decides, a text too short
 * to tell uses the language of the app, a longer text in another language has none.
 */
function useAnswerVoice(markdown, appLanguage, enabled) {
  const voices = useSpeechVoices();
  const language = useMemo(() => {
    if (!enabled || !voices.length) return null;
    const plain = plainOf(markdown);
    // Nothing readable (only spaces or signs): there is nothing to read aloud.
    return /[\p{L}\p{N}]/u.test(plain) ? recogniseLanguage(plain, appLanguageOf(appLanguage)) : null;
  }, [enabled, voices.length, markdown, appLanguage]);
  return useMemo(() => (language ? chooseVoice(voices, language) : null), [voices, language]);
}

/** The speaker below a finished answer. `bodyRef` points at the rendered answer, which is what gets read. */
export default function ReadAloudControl({ id, markdown, bodyRef, enabled }) {
  const { t, i18n } = useTranslation();
  const available = enabled && canReadAloud();
  const voice = useAnswerVoice(markdown, i18n?.language, available);
  const { reading } = useReadingState(id);
  if (!voice) return null;
  const label = t(reading ? 'Chat.readAloudStop' : 'Chat.readAloud');
  return (
    <Button size="small" color="inherit" aria-label={label} title={label} sx={reading ? { ...CHAT_READ_ALOUD_ACTION_SX, ...CHAT_READ_ALOUD_ACTIVE_SX } : CHAT_READ_ALOUD_ACTION_SX}
      onClick={() => toggleReading(id, spokenTextOf(bodyRef.current), voice)}>
      {reading ? <><StopIcon sx={{ fontSize: 18 }} aria-hidden="true" />{t('Chat.readAloudStopLabel')}</> : <VolumeUpOutlinedIcon fontSize="small" aria-hidden="true" />}
    </Button>
  );
}

/** "Vorlesen hat nicht geklappt." beside the speaker; announced when it appears. */
export function ReadAloudFailure({ id }) {
  const { t } = useTranslation();
  const { failed } = useReadingState(id);
  return failed ? <Typography role="alert" variant="body2" sx={CHAT_READ_ALOUD_FAILED_SX}>{t('Chat.readAloudFailed')}</Typography> : null;
}
