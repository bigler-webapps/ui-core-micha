import React from 'react';
import { Box, Button, Typography } from '@mui/material';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { useTranslation } from 'react-i18next';

const NOTE_SX = { display: 'flex', gap: 1.25, alignItems: 'flex-start', border: 1, borderColor: 'divider', borderRadius: 1, px: 1.75, py: 1.5, minWidth: 0 };
export const CHAT_TURN_NOTE_ACTION_SX = { display: 'block', px: 0, pt: 1, pb: 0.25, textAlign: 'left', fontWeight: 500 };

/**
 * The quiet note under a question that got no answer: a bordered box, no red area.
 * After the refusal `protected_history_unverified` it explains the reason and offers a new chat (when the app lets the person
 * choose chats); every other failure shows the red sign and Retry.
 */
export function TurnNote({ refused = false, onRetry, onAskInNewChat }) {
  const { t } = useTranslation();
  const Icon = refused ? InfoOutlinedIcon : ErrorOutlineIcon;
  const action = refused
    ? (onAskInNewChat ? { label: t('Chat.askInNewChat'), onClick: onAskInNewChat } : null)
    : (onRetry ? { label: t('Chat.retry'), onClick: onRetry } : null);
  return (
    <Box role="alert" sx={NOTE_SX}>
      <Icon fontSize="small" sx={{ mt: '1px', flex: '0 0 auto', color: refused ? 'text.secondary' : 'error.main' }} aria-hidden="true" />
      <Box sx={{ minWidth: 0 }}>
        <Typography component="b" sx={{ display: 'block', fontWeight: 600 }}>{t(refused ? 'Chat.historyUnusableTitle' : 'Chat.noAnswerTitle')}</Typography>
        <Typography component="span" color="text.secondary">{t(refused ? 'Chat.historyUnusableReason' : 'Chat.noAnswerReason')}</Typography>
        {action ? <Button color="primary" sx={CHAT_TURN_NOTE_ACTION_SX} onClick={action.onClick}>{action.label}</Button> : null}
      </Box>
    </Box>
  );
}

export default TurnNote;
