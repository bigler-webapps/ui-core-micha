import React, { useMemo } from 'react';
import { Button, Typography } from '@mui/material';
import VolumeUpOutlinedIcon from '@mui/icons-material/VolumeUpOutlined';
import StopIcon from '@mui/icons-material/Stop';
import { useTranslation } from 'react-i18next';
import { appLanguageOf, recogniseLanguage } from './readAloudLanguage';
import { canReadAloud, toggleReading, useReadingState, useSpeechVoices } from './readAloudPlayback';
import { chooseVoice } from './readAloudVoice';
import { spokenTextOf } from './readAloudText';

// `mr`: the round hover reaches 8px past the answer text, so that the icon stands close to its right edge.
export const CHAT_READ_ALOUD_ACTION_SX = { color: 'text.secondary', minWidth: 40, px: 1, mr: -1, borderRadius: '999px', '&:not(:disabled):hover': { color: 'primary.main', bgcolor: 'action.hover' } };
// No filled circle: in the last line it would reach into the line above.
export const CHAT_READ_ALOUD_ACTIVE_SX = { color: 'primary.main' };
export const CHAT_READ_ALOUD_FAILED_SX = { color: 'error.main' };

// The markdown source without its signs and addresses; enough to tell the language.
const plainOf = (markdown) => String(markdown || '').replace(/\[MASKED\]/g, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, ' ').replace(/[#*_`>|~-]+/g, ' ');

/**
 * The voice of the device for this answer, or `null` (no speaker): the language of the answer decides, a text too short
 * to tell uses the language of the app, a longer text in another language has none.
 */
export function useReadAloudVoice(markdown, finished) {
  const appLanguage = useTranslation().i18n?.language;
  const enabled = finished && canReadAloud();
  const voices = useSpeechVoices();
  const language = useMemo(() => {
    if (!enabled || !voices.length) return null;
    const plain = plainOf(markdown);
    // Nothing readable (only spaces or signs): there is nothing to read aloud.
    return /[\p{L}\p{N}]/u.test(plain) ? recogniseLanguage(plain, appLanguageOf(appLanguage)) : null;
  }, [enabled, voices.length, markdown, appLanguage]);
  return useMemo(() => (language ? chooseVoice(voices, language) : null), [voices, language]);
}

/** The speaker of a finished answer. `bodyRef` points at the rendered answer, which is what gets read. */
export default function ReadAloudControl({ id, bodyRef, voice }) {
  const { t } = useTranslation();
  const { reading } = useReadingState(id);
  const label = t(reading ? 'Chat.readAloudStop' : 'Chat.readAloud');
  return (
    <Button size="small" color="inherit" aria-label={label} title={label} sx={reading ? { ...CHAT_READ_ALOUD_ACTION_SX, ...CHAT_READ_ALOUD_ACTIVE_SX } : CHAT_READ_ALOUD_ACTION_SX}
      onClick={() => toggleReading(id, spokenTextOf(bodyRef.current), voice)}>
      {reading ? <StopIcon fontSize="small" aria-hidden="true" /> : <VolumeUpOutlinedIcon fontSize="small" aria-hidden="true" />}
    </Button>
  );
}

/** "Vorlesen hat nicht geklappt." beside the speaker; announced when it appears. */
export function ReadAloudFailure({ id }) {
  const { t } = useTranslation();
  const { failed } = useReadingState(id);
  return failed ? <Typography role="alert" variant="body2" sx={CHAT_READ_ALOUD_FAILED_SX}>{t('Chat.readAloudFailed')}</Typography> : null;
}
