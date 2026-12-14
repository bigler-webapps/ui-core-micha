import React, { useLayoutEffect, useRef, useState } from 'react';
import { Badge, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, IconButton, List, ListItem, ListItemButton, ListItemText, Menu, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { MoreVert } from '@mui/icons-material';
import Check from '@mui/icons-material/Check';
import Close from '@mui/icons-material/Close';
import Add from '@mui/icons-material/Add';
import MenuIcon from '@mui/icons-material/Menu';
import { useTranslation } from 'react-i18next';

export const CHAT_LIST_ROW_ACTION_SX = { width: 40, height: 40 };
export const CHAT_LIST_ARCHIVED_ACTION_SX = { justifyContent: 'space-between', px: 2 };
export const CHAT_LIST_VISIBLE_ROW_ACTION_SX = { ...CHAT_LIST_ROW_ACTION_SX, opacity: { xs: 1, md: 0 }, '.MuiListItem-root:hover &, .MuiListItem-root:focus-within &': { opacity: 1 } };
export const CHAT_LIST_NEW_ACTION_SX = { flex: 1, justifyContent: 'center' };
export const CHAT_LIST_NEW_ACTION_WITH_HIDE_SX = { flex: 1, justifyContent: 'flex-start' };
export const CHAT_LIST_ARCHIVED_BOTTOM_ACTION_SX = { ...CHAT_LIST_ARCHIVED_ACTION_SX, mt: 'auto' };

function dateGroup(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'older';
  const now = new Date();
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = (today - day) / 86400000;
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days <= 7 ? 'previous7Days' : 'older';
}

/**
 * The chat list: active chats, then an "Archived" entry that opens a separate list (read-only, restorable).
 * Rename, Archive/Restore and Delete sit in each row's overflow menu; Delete asks for confirmation first.
 */
export function ChatList({ chats = [], archivedChats = [], activeId, hasMore = false, onSelect, onNew, onRename, onArchive, onRestore, onDelete, onLoadMore, onHide, toggleRef, sx }) {
  const { t } = useTranslation();
  const [menu, setMenu] = useState(null); // { anchor, chat, archived }
  const [dialog, setDialog] = useState(null);
  const [editing, setEditing] = useState(null);
  const [title, setTitle] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const rows = useRef(new Map());
  const dismissedAnchor = useRef(null);
  const [focusRow, setFocusRow] = useState(null);
  useLayoutEffect(() => { if (focusRow !== null) { rows.current.get(focusRow)?.focus(); setFocusRow(null); } }, [focusRow, editing]);

  const openMenu = (event, chat, archived) => { event.stopPropagation(); setMenu({ anchor: event.currentTarget, chat, archived }); };
  const closeMenu = () => setMenu(null);
  const dismissMenu = () => { dismissedAnchor.current = menu?.anchor; closeMenu(); };
  const startRename = () => { setTitle(menu.chat.title || ''); setEditing(menu.chat); closeMenu(); };
  const startDelete = () => { setDialog({ kind: 'delete', chat: menu.chat }); closeMenu(); };
  const toggleArchive = () => { (menu.archived ? onRestore : onArchive)?.(menu.chat); closeMenu(); };
  const closeDialog = () => setDialog(null);
  const finishRename = () => { setFocusRow(editing.id); setEditing(null); };
  const confirmRename = () => { if (title.trim() && title.trim() !== editing.title) onRename?.(editing, title.trim()); finishRename(); };
  const confirmDelete = () => { onDelete?.(dialog.chat); closeDialog(); };

  const row = (chat, archived) => (
    <ListItem
      key={chat.id}
      disablePadding
      secondaryAction={editing?.id === chat.id ? null : <IconButton edge="end" aria-label={t('Chat.actions')} onClick={(event) => openMenu(event, chat, archived)} sx={CHAT_LIST_VISIBLE_ROW_ACTION_SX}><MoreVert fontSize="small" /></IconButton>}
    >
      {editing?.id === chat.id ? <Stack direction="row" sx={{ width: '100%', minWidth: 0 }}><TextField autoFocus size="small" fullWidth value={title} onChange={(event) => setTitle(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') confirmRename(); if (event.key === 'Escape') finishRename(); }} slotProps={{ htmlInput: { 'aria-label': t('Chat.renameLabel'), maxLength: 120 } }} /><IconButton aria-label={t('Chat.save')} onClick={confirmRename}><Check /></IconButton><IconButton aria-label={t('Chat.cancel')} onClick={finishRename}><Close /></IconButton></Stack> : <ListItemButton ref={(node) => { if (node) rows.current.set(chat.id, node); else rows.current.delete(chat.id); }} selected={chat.id === activeId} onClick={() => onSelect?.(chat)} sx={{ minHeight: 48, pr: 6 }}>
        <ListItemText primary={chat.title || t('Chat.untitled')} slotProps={{ primary: { noWrap: true } }} />
      </ListItemButton>}
    </ListItem>
  );

  return (
    <Stack sx={{ minWidth: 0, height: '100%', overflowY: 'auto', ...sx }} component="nav" aria-label={t('Chat.chats')}>
      <Stack direction="row" alignItems="center" sx={{ p: onHide ? 1 : showArchived ? 0 : 1.5 }}>
        <Button color={showArchived ? 'primary' : 'inherit'} startIcon={onHide && !showArchived ? <Add /> : undefined}
          onClick={showArchived ? () => setShowArchived(false) : onNew}
          sx={onHide ? CHAT_LIST_NEW_ACTION_WITH_HIDE_SX : CHAT_LIST_NEW_ACTION_SX}>
          {t(showArchived ? 'Chat.chats' : 'Chat.newChat')}
        </Button>
        {onHide ? <IconButton ref={toggleRef} aria-label={t('Chat.chats')} onClick={onHide}><MenuIcon /></IconButton> : null}
      </Stack>
      {showArchived ? <List disablePadding>{archivedChats.map((chat) => row(chat, true))}</List> : <>
        {['today', 'yesterday', 'previous7Days', 'older'].map((group) => {
          const items = chats.filter((chat) => dateGroup(chat.updated_at) === group);
          return items.length ? <Box key={group}><Typography variant="caption" color="text.secondary" sx={{ px: 2 }}>{t(`Chat.${group}`)}</Typography><List disablePadding>{items.map((chat) => row(chat, false))}</List></Box> : null;
        })}
        {hasMore ? <Button onClick={onLoadMore}>{t('Chat.loadMore')}</Button> : null}
        {archivedChats.length > 0 ? <Button color="inherit" onClick={() => setShowArchived(true)} sx={CHAT_LIST_ARCHIVED_BOTTOM_ACTION_SX}>
            {t('Chat.archived')}
            <Badge color="default" badgeContent={archivedChats.length} sx={{ mr: 1.5 }} />
          </Button> : null}
      </>}

      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={dismissMenu} disableRestoreFocus slotProps={{ transition: { onExited: () => { dismissedAnchor.current?.focus(); dismissedAnchor.current = null; } } }}>
        <MenuItem onClick={startRename}>{t('Chat.rename')}</MenuItem>
        <MenuItem onClick={toggleArchive}>{menu?.archived ? t('Chat.restore') : t('Chat.archive')}</MenuItem>
        <MenuItem onClick={startDelete}>{t('Chat.delete')}</MenuItem>
      </Menu>

      <Dialog open={dialog?.kind === 'delete'} onClose={closeDialog} fullWidth maxWidth="xs">
        <DialogTitle>{t('Chat.delete')}</DialogTitle>
        <DialogContent><DialogContentText>{t('Chat.deleteConfirm')}</DialogContentText></DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>{t('Chat.cancel')}</Button>
          <Button color="error" variant="contained" onClick={confirmDelete}>{t('Chat.delete')}</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

export default ChatList;
