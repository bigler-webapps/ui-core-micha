// What the menu of a message offers. Pure: the server stays the authority for every right
// (a refused action shows its error); this only hides what can not apply to the message.
import { REACTION_EMOJI } from './ReactionBar';

export function isLocalMessage(message) {
  return message?.status === 'pending' || message?.status === 'error' || String(message?.id ?? '').startsWith('local-');
}

export function hasOwnReaction(message, emoji = REACTION_EMOJI) {
  return (message?.reactions || []).some((reaction) => reaction.emoji === emoji && reaction.reacted);
}

/** The own open poll, or any open poll for a moderator, or what the server flags as closable. */
export function pollCanBeEnded(message, userId, canModerate) {
  const poll = message?.poll;
  if (!poll || poll.closed_at || message.deleted_at) return false;
  const flagged = poll.can_close ?? message.can_close ?? message.permissions?.can_close;
  if (flagged !== undefined) return Boolean(flagged);
  const creatorId = poll.created_by_id ?? poll.created_by?.id ?? poll.created_by;
  return Boolean(canModerate) || (creatorId != null && userId != null && String(creatorId) === String(userId));
}

/**
 * Ordered keys of the entries: reply, react, copy, readers, edit, endPoll, delete.
 * `canSeeReaders` is true where the server gives the read numbers and names.
 */
export function messageMenuActions({ message, conversation, own, canModerate, canReact, canReply, canSeeReaders, userId }) {
  if (!message || message.deleted_at) return [];
  const settled = !isLocalMessage(message);
  const mayChange = settled && (own || canModerate);
  const text = message.body || message.title || message.poll?.question;
  // In the private chat of a deleted account nothing is written any more; deleting one's own message still works.
  const writable = conversation?.other_user_deleted !== true;
  return [
    writable && canReply && settled && conversation?.can_post !== false && 'reply',
    writable && canReact && settled && 'react',
    Boolean(text) && 'copy',
    canSeeReaders && settled && 'readers',
    writable && mayChange && message.kind !== 'poll' && 'edit',
    writable && settled && pollCanBeEnded(message, userId, canModerate) && 'endPoll',
    mayChange && 'delete',
  ].filter(Boolean);
}
