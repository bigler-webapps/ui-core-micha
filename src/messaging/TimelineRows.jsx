import { Box, Stack, Typography } from '@mui/material';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { MessageBubble } from './MessageBubble';
import { dayOffset } from './messageTimeline';
import { ReadTicks } from './ReadTicks';

/** A small centred day heading: Heute, Gestern, else the date. */
export function TimelineDayHeading({ date }) {
  const { t, i18n } = useTranslation();
  const offset = dayOffset(date);
  const value = new Date(date);
  const sameYear = value.getFullYear() === new Date().getFullYear();
  const label = offset === 0 ? t('MessagingThread.TODAY')
    : offset === 1 ? t('MessagingThread.YESTERDAY')
      : value.toLocaleDateString(i18n?.language, { day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) });
  return <Typography component="h3" variant="caption" color="text.secondary" align="center" data-testid="day-separator" sx={{ my: 1.5, mx: 0 }}>{label}</Typography>;
}

/** The word "Neu" between two thin lines in the primary colour. */
export function TimelineNewMarker() {
  const { t } = useTranslation();
  return (
    <Stack data-new-marker direction="row" alignItems="center" spacing={1} sx={{ my: 1.5, color: 'primary.main' }}>
      <Box aria-hidden="true" sx={{ flex: 1, borderTop: 1, borderColor: 'primary.main' }} />
      <Typography component="span" variant="caption" fontWeight={700} color="inherit">{t('MessagingThread.NEW_MARKER')}</Typography>
      <Box aria-hidden="true" sx={{ flex: 1, borderTop: 1, borderColor: 'primary.main' }} />
    </Stack>
  );
}

/** Own messages get a read mark; so do announcements for a person who may see read receipts. */
export function showsReadMark(message, own, canSeeReceipts) {
  if (message.status === 'pending' || String(message.id).startsWith('local-')) return false;
  return message.kind === 'announcement' ? (own || canSeeReceipts) : own;
}

function TimelineMessageRowBase({ item, conversation, highlighted, canSeeReceipts, canModerateMessages, onReply, onJumpToMessage, onAnnouncementLink, legacyReplies }) {
  const { message } = item;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', mt: item.runStart ? 1.5 : 0.25 }}>
      <MessageBubble
        message={message}
        conversation={conversation}
        showSenderName={item.showName}
        highlighted={highlighted}
        onReply={onReply}
        onJumpToMessage={onJumpToMessage}
        onAnnouncementLink={onAnnouncementLink}
        canModerateMessages={canModerateMessages}
      >
        {showsReadMark(message, item.own, canSeeReceipts) && <ReadTicks messageId={message.id} conversation={conversation} message={message} />}
      </MessageBubble>
      {legacyReplies}
    </Box>
  );
}

function sameRow(previous, next) {
  return previous.item.message === next.item.message
    && previous.item.own === next.item.own
    && previous.item.runStart === next.item.runStart
    && previous.item.showName === next.item.showName
    && previous.conversation === next.conversation
    && previous.highlighted === next.highlighted
    && previous.canSeeReceipts === next.canSeeReceipts
    && previous.canModerateMessages === next.canModerateMessages
    && previous.onReply === next.onReply
    && previous.onJumpToMessage === next.onJumpToMessage
    && previous.onAnnouncementLink === next.onAnnouncementLink
    && previous.legacyReplies === next.legacyReplies;
}

/** One message of the timeline; re-rendered only when its own message or look changes. */
export const TimelineMessageRow = memo(TimelineMessageRowBase, sameRow);
