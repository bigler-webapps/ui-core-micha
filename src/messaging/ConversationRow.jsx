import { Archive, Campaign, Groups, MoreVert, Person } from '@mui/icons-material';
import { Avatar, Box, Chip, IconButton, ListItem, ListItemAvatar, ListItemButton, ListItemText, Stack, Typography } from '@mui/material';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { useOptionalMessaging } from './MessagingProvider';
import { conversationTitle, lastMessagePreview, rowTime } from './conversationPreview';

// Heard by a screen reader, not seen.
const VISUALLY_HIDDEN_SX = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' };

// A glanceable icon per kind identifies type/person; a picture replaces it where the app has one.
function KindIcon({ conversation }) {
  if (conversation.kind === 'broadcast') return <Campaign fontSize="small" />;
  if (conversation.kind === 'group' || conversation.kind === 'managed' || conversation.kind === 'object_thread') return <Groups fontSize="small" />;
  return <Person fontSize="small" />;
}

export function isArchivedConversation(conversation) {
  return Boolean(conversation.archived || conversation.archived_at);
}

/**
 * One row of the list of chats: picture or icon, name (bold while something is new), the
 * last message in words, time, and under it the number of new messages, or "stumm" for a
 * muted chat. Exported so an app can place rows into its own groups.
 *
 * `unread` is the number of new messages (the list takes it from the unread count);
 * `onOpen(conversation)` and `onOpenMenu(event, conversation)` are optional; the menu
 * button is only there with `onOpenMenu`. `picture` is an optional image address.
 */
export function ConversationRow({ conversation, selected = false, unread = 0, onOpen, onOpenMenu, picture = null, resolveManagedLabel, resolveDirectUserName }) {
  const { t, i18n } = useTranslation();
  const currentUserId = useOptionalMessaging()?.currentUser?.id ?? null;
  const archived = isArchivedConversation(conversation);
  const muted = Boolean(conversation.muted);
  const title = conversationTitle(conversation, t, { resolveManagedLabel, resolveDirectUserName });
  const time = rowTime(conversation.last_message_at ?? conversation.last_message?.created_at, t, i18n?.language);
  const loud = unread > 0 && !muted;
  const titleId = useId();
  return (
    <ListItem
      disablePadding
      secondaryAction={onOpenMenu ? <IconButton edge="end" aria-label={t('MessagingList.ACTIONS')} aria-describedby={titleId} aria-haspopup="menu" onClick={(event) => onOpenMenu(event, conversation)}><MoreVert /></IconButton> : undefined}
    >
      <ListItemButton selected={selected} onClick={() => onOpen?.(conversation)} sx={{ minHeight: 64, opacity: archived ? 0.6 : 1, pr: onOpenMenu ? 7 : 2 }}>
        <ListItemAvatar>
          {/* A deleted account has no picture any more, whatever the app still holds. */}
          <Avatar src={(conversation.kind === 'direct' && conversation.other_user_deleted === true ? null : picture) || undefined} alt="">{archived ? <Archive fontSize="small" /> : <KindIcon conversation={conversation} />}</Avatar>
        </ListItemAvatar>
        <ListItemText
          primary={<Typography id={titleId} component="span" display="block" fontWeight={loud ? 700 : 400} noWrap>
            {title}
            {archived && <Box component="span" sx={VISUALLY_HIDDEN_SX}>{`, ${t('MessagingList.ARCHIVED')}`}</Box>}
          </Typography>}
          secondary={lastMessagePreview(conversation, t, currentUserId)}
          secondaryTypographyProps={{ noWrap: true }}
        />
        <Stack alignItems="flex-end" spacing={0.5} sx={{ ml: 1, flexShrink: 0 }}>
          {time && <Typography component="span" variant="caption" color="text.secondary" noWrap>{time}</Typography>}
          {muted
            ? <Typography component="span" variant="caption" color="text.secondary">{t('MessagingList.MUTED')}</Typography>
            : unread > 0 && <Chip size="small" color="primary" label={unread > 99 ? '99+' : unread} aria-label={t('MessagingList.UNREAD', { count: unread })} />}
        </Stack>
      </ListItemButton>
    </ListItem>
  );
}
