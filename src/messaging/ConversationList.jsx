import { useEffect, useId, useMemo, useState } from 'react';
import { Archive, ExpandLess, ExpandMore, NotificationsOff, Unarchive } from '@mui/icons-material';
import { Box, Button, CircularProgress, Collapse, List, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { useMessaging } from './MessagingProvider';
import { ConversationLaunchers } from './ConversationLaunchers';
import { ConversationRow, isArchivedConversation } from './ConversationRow';

export const CONVERSATION_LIST_GROUP_BUTTON_SX = { justifyContent: 'space-between', px: 2 };

function ordered(conversations) {
  return [...conversations].sort((left, right) => new Date(right.last_message_at || 0) - new Date(left.last_message_at || 0));
}

function ConversationGroup({ group, renderRow }) {
  const [open, setOpen] = useState(!group.defaultCollapsed);
  const regionId = useId();
  const rows = group.conversations || [];
  if (!group.label) return <>{rows.map(renderRow)}</>;
  const Icon = open ? ExpandLess : ExpandMore;
  const heading = `${group.label} (${rows.length})`;
  return (
    <Box component="li" sx={{ listStyle: 'none' }}>
      {group.collapsible === false
        ? <Typography variant="subtitle2" color="text.secondary" sx={{ px: 2, py: 1 }}>{heading}</Typography>
        : <Button fullWidth color="inherit" aria-expanded={open} aria-controls={regionId} onClick={() => setOpen(!open)} endIcon={<Icon />} sx={CONVERSATION_LIST_GROUP_BUTTON_SX}>{heading}</Button>}
      <Box id={regionId}><Collapse in={open || group.collapsible === false} unmountOnExit><List disablePadding>{rows.map(renderRow)}</List></Collapse></Box>
    </Box>
  );
}

/**
 * A standalone, provider-backed list; scope picker metadata is supplied as launcher props.
 *
 * Optional properties: `arrangeRows(conversations, { unreadFor })` receives the rows (newest
 * first) and returns an ordered array of groups `{ key, label?, conversations, collapsible?,
 * defaultCollapsed? }`; a group without a label has no heading. `resolveConversationPicture`
 * returns an image address for a chat or null. Without `arrangeRows` the list is newest first.
 */
export function ConversationList({ onOpen, groupLaunchers, broadcastLauncher, autoOpenBroadcast = false, includeArchived = false, resolveManagedLabel, resolveDirectUserName, arrangeRows, resolveConversationPicture }) {
  const { t } = useTranslation();
  const { cache, activeConversationId, loadMoreConversations, setConversationArchived, setConversationPreferences, showArchivedConversations } = useMessaging();
  const [menuConversation, setMenuConversation] = useState(null);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    let current = true;
    setError(null);
    showArchivedConversations?.(includeArchived)?.catch(() => { if (current) setError(t('MessagingList.LOAD_ERROR')); });
    return () => { current = false; };
    // `t` deliberately not in deps: a language switch must not fetch the list again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [includeArchived, showArchivedConversations]);
  const conversations = useMemo(() => ordered(Object.values(cache.conversations).filter((item) => includeArchived || !isArchivedConversation(item))), [cache.conversations, includeArchived]);
  const unreadFor = (conversation) => conversation.unread_count ?? cache.unread.by_conversation?.[conversation.id] ?? 0;
  const groups = useMemo(() => {
    if (!arrangeRows) return null;
    const arranged = arrangeRows(conversations, { unreadFor: (conversation) => conversation.unread_count ?? cache.unread.by_conversation?.[conversation.id] ?? 0 });
    return Array.isArray(arranged) ? arranged : null;
  }, [arrangeRows, conversations, cache.unread.by_conversation]);
  // Once opened, the broadcast conversation becomes a normal, recency-sorted
  // row with real unread/preview state — hide the static launcher so it isn't
  // shown twice (button + list row) with the button's stale, unread-less copy.
  const broadcastAlreadyOpened = useMemo(() => Object.values(cache.conversations).some((item) => item.kind === 'broadcast'), [cache.conversations]);

  const loadMore = async () => {
    setLoadingMore(true); setError(null);
    try { await loadMoreConversations(); } catch { setError(t('MessagingList.LOAD_ERROR')); } finally { setLoadingMore(false); }
  };
  const openMenu = (event, conversation) => { setMenuAnchor(event.currentTarget); setMenuConversation(conversation); };
  const closeMenu = () => { setMenuConversation(null); setMenuAnchor(null); };
  const menuArchived = menuConversation ? isArchivedConversation(menuConversation) : false;
  const toggleArchive = async () => {
    const target = menuConversation;
    closeMenu();
    const archive = !isArchivedConversation(target);
    try { await setConversationArchived(target.id, archive); } catch { setError(t(archive ? 'MessagingList.ARCHIVE_ERROR' : 'MessagingList.UNARCHIVE_ERROR')); }
  };
  const toggleMute = async () => {
    const target = menuConversation;
    closeMenu();
    try { await setConversationPreferences(target.id, { muted: !target.muted }); } catch { setError(t('MessagingList.PREFERENCES_ERROR')); }
  };
  const renderRow = (conversation) => (
    <ConversationRow
      key={conversation.id}
      conversation={conversation}
      selected={conversation.id === activeConversationId}
      unread={unreadFor(conversation)}
      onOpen={onOpen}
      onOpenMenu={openMenu}
      picture={resolveConversationPicture?.(conversation) ?? null}
      resolveManagedLabel={resolveManagedLabel}
      resolveDirectUserName={resolveDirectUserName}
    />
  );

  return (
    <Stack spacing={1}>
      <ConversationLaunchers groupLaunchers={groupLaunchers} broadcastLauncher={broadcastAlreadyOpened ? null : broadcastLauncher} autoOpenBroadcast={autoOpenBroadcast && !broadcastAlreadyOpened} onOpen={onOpen} />
      {error && <Typography color="error" role="alert">{error}</Typography>}
      {!conversations.length ? <Box sx={{ py: 3, textAlign: 'center' }}><Typography color="text.secondary">{t('MessagingList.EMPTY')}</Typography></Box> : (
        <List disablePadding aria-label={t('MessagingList.LABEL')}>
          {groups
            ? groups.map((group, index) => <ConversationGroup key={group.key ?? index} group={group} renderRow={renderRow} />)
            : conversations.map(renderRow)}
        </List>
      )}
      {cache.cursors.conversations && <Button onClick={loadMore} disabled={loadingMore}>{loadingMore ? <CircularProgress size={18} /> : t('MessagingList.LOAD_MORE')}</Button>}
      <Menu anchorEl={menuAnchor} open={Boolean(menuConversation)} onClose={closeMenu}>
        <MenuItem onClick={toggleMute}><ListItemIcon><NotificationsOff fontSize="small" /></ListItemIcon><ListItemText>{menuConversation?.muted ? t('MessagingList.UNMUTE') : t('MessagingList.MUTE')}</ListItemText></MenuItem>
        <MenuItem onClick={toggleArchive}><ListItemIcon>{menuArchived ? <Unarchive fontSize="small" /> : <Archive fontSize="small" />}</ListItemIcon><ListItemText>{menuArchived ? t('MessagingList.UNARCHIVE') : t('MessagingList.ARCHIVE')}</ListItemText></MenuItem>
      </Menu>
    </Stack>
  );
}
