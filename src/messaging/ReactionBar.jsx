import { Alert, Chip, Stack } from '@mui/material';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { extractApiErrorMessage, useOptionalMessaging } from './MessagingProvider';

/** The one reaction a person sends: a thumb. There is no row of emojis to choose from. */
export const REACTION_EMOJI = '👍';

/**
 * Reactions under a bubble: emoji and count, the own one marked and taken back by a tap.
 * Reactions of earlier times (any emoji) are shown the same way. `expanded` and
 * `onExpandedChange` are still accepted but have no effect: the menu of the message
 * offers the thumb. `readOnly` shows the reactions without letting them be changed.
 */
// eslint-disable-next-line no-unused-vars
export function ReactionBar({ message, expanded = false, onExpandedChange, sx, readOnly = false }) {
  const { t } = useTranslation();
  // A bubble used without a provider shows its reactions but cannot change them.
  const toggleReaction = useOptionalMessaging()?.toggleReaction;
  const [error, setError] = useState(null);
  // Tracks in-flight toggles for this message so a rapid double-click can't fire two
  // concurrent requests for the same emoji (the rollback of the first would discard the second).
  const [pending, setPending] = useState(() => new Set());
  const reactions = message?.reactions || [];
  const react = async (emoji, active = false) => {
    if (pending.has(emoji)) return;
    setError(null);
    setPending((current) => new Set(current).add(emoji));
    try { await toggleReaction(message.id, emoji, active); }
    catch (reactionError) { setError(t('MessagingReactions.ERROR', { message: extractApiErrorMessage(reactionError) })); }
    finally { setPending((current) => { const next = new Set(current); next.delete(emoji); return next; }); }
  };
  if (!reactions.length && !error) return null;
  return <Stack spacing={0.5} aria-label={t('MessagingReactions.LABEL')} sx={sx}>
    {reactions.length > 0 && <Stack direction="row" spacing={0.5} flexWrap="wrap">
      {reactions.map((reaction) => <Chip key={reaction.emoji} size="small" disabled={readOnly || !toggleReaction || pending.has(reaction.emoji)} color={reaction.reacted ? 'primary' : 'default'} label={`${reaction.emoji} ${reaction.count || 0}`} onClick={() => react(reaction.emoji, Boolean(reaction.reacted))} aria-pressed={Boolean(reaction.reacted)} aria-label={t('MessagingReactions.TOGGLE', { emoji: reaction.emoji, count: reaction.count || 0 })} />)}
    </Stack>}
    {error && <Alert severity="error" role="alert">{error}</Alert>}
  </Stack>;
}
