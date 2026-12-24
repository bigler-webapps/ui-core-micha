import { Badge, Button, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { MessageBubble } from './MessageBubble';
import { ReadTicks } from './ReadTicks';

function replyToId(message) { return message.reply_to_id ?? message.reply_to; }

// last_reply_at/reply_count are viewer-independent (always on serialize_message);
// thread_last_read_at is viewer-specific and REST-only. A null receipt with at least
// one reply counts as unread; no replies means no marker at all.
function hasUnreadReplies(message, receipts, userId) {
  if (!message.reply_count) return false;
  const lastReadAt = receipts[`thread:${message.id}:${userId}`]?.last_read_at ?? message.thread_last_read_at;
  if (lastReadAt == null) return true;
  return Boolean(message.last_reply_at) && new Date(message.last_reply_at) > new Date(lastReadAt);
}

export function legacyRepliesOf(messages, root) {
  return Object.values(messages)
    .filter((item) => String(replyToId(item)) === String(root.id))
    .sort((left, right) => new Date(left.created_at || 0) - new Date(right.created_at || 0));
}

/**
 * Only for a server that cannot return answers at their time (no windows, no quote):
 * the answers of a message stay behind a toggle, as before.
 */
export function LegacyThreadReplies({ root, replies, open, receipts, userId, conversation, canShowReadTicks, onToggle, onReply, onJumpToMessage, onAnnouncementLink, canModerateMessages }) {
  const { t } = useTranslation();
  if (!((root.reply_count || replies.length) > 0)) return null;
  const unread = hasUnreadReplies(root, receipts, userId);
  const label = open ? t('MessagingThread.HIDE_REPLIES') : t('MessagingThread.SHOW_REPLIES', { count: root.reply_count || replies.length });
  // The accessible name must live on the Button a screen reader focuses, not on
  // the purely visual Badge wrapper.
  return (
    <>
      <Badge color="error" variant="dot" invisible={!unread}><Button size="small" aria-label={unread ? `${label} — ${t('MessagingThread.UNREAD_REPLIES')}` : undefined} onClick={() => onToggle(root)}>{label}</Button></Badge>
      {open && <Stack spacing={0.75} sx={{ pl: 3 }}>{replies.map((item) => (
        <MessageBubble key={item.id} message={item} replyTo={root} conversation={conversation} onReply={onReply} onJumpToMessage={onJumpToMessage} onAnnouncementLink={onAnnouncementLink} canModerateMessages={canModerateMessages}>
          {canShowReadTicks(item) && <ReadTicks messageId={item.id} conversation={conversation} message={item} />}
        </MessageBubble>
      ))}</Stack>}
    </>
  );
}
