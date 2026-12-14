import React, { useState } from 'react';
import { Badge, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, IconButton, List, ListItem, ListItemButton, ListItemText, Menu, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { MoreVert } from '@mui/icons-material';
import Check from '@mui/icons-material/Check';
import Close from '@mui/icons-material/Close';
import { useTranslation } from 'react-i18next';

export const CHAT_LIST_ROW_ACTION_SX = { width: 40, height: 40 };
export const CHAT_LIST_ARCHIVED_ACTION_SX = { justifyContent: 'space-between', px: 2 };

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
export function ChatList({ chats = [], archivedChats = [], activeId, hasMore = false, onSelect, onNew, onRename, onArchive, onRestore, onDelete, onLoadMore, sx }) {
  const { t } = useTranslation();
  const [menu, setMenu] = useState(null); // { anchor, chat, archived }
  const [dialog, setDialog] = useState(null);
  const [editing, setEditing] = useState(null);
  const [title, setTitle] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const openMenu = (event, chat, archived) => { event.stopPropagation(); setMenu({ anchor: event.currentTarget, chat, archived }); };
  const closeMenu = () => setMenu(null);
  const startRename = () => { setTitle(menu.chat.title || ''); setEditing(menu.chat); closeMenu(); };
  const startDelete = () => { setDialog({ kind: 'delete', chat: menu.chat }); closeMenu(); };
  const toggleArchive = () => { (menu.archived ? onRestore : onArchive)?.(menu.chat); closeMenu(); };
  const closeDialog = () => setDialog(null);
  const confirmRename = () => { if (title.trim() && title.trim() !== editing.title) onRename?.(editing, title.trim()); setEditing(null); };
  const confirmDelete = () => { onDelete?.(dialog.chat); closeDialog(); };

  const row = (chat, archived) => (
    <ListItem
      key={chat.id}
      disablePadding
      secondaryAction={editing?.id === chat.id ? null : <IconButton edge="end" aria-label={t('Chat.actions')} onClick={(event) => openMenu(event, chat, archived)} sx={{ ...CHAT_LIST_ROW_ACTION_SX, opacity: { xs: 1, md: 0 }, '.MuiListItem-root:hover &, .MuiListItem-root:focus-within &': { opacity: 1 } }}><MoreVert fontSize="small" /></IconButton>}
    >
      {editing?.id === chat.id ? <Stack direction="row" sx={{ width: '100%', minWidth: 0 }}><TextField autoFocus size="small" fullWidth value={title} onChange={(event) => setTitle(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') confirmRename(); if (event.key === 'Escape') setEditing(null); }} slotProps={{ htmlInput: { 'aria-label': t('Chat.renameLabel'), maxLength: 120 } }} /><IconButton aria-label={t('Chat.save')} onClick={confirmRename}><Check /></IconButton><IconButton aria-label={t('Chat.cancel')} onClick={() => setEditing(null)}><Close /></IconButton></Stack> : <ListItemButton selected={chat.id === activeId} onClick={() => onSelect?.(chat)} sx={{ minHeight: 48, pr: 6 }}>
        <ListItemText primary={chat.title || t('Chat.untitled')} slotProps={{ primary: { noWrap: true } }} />
      </ListItemButton>}
    </ListItem>
  );

  return (
    <Stack sx={{ minWidth: 0, height: '100%', overflowY: 'auto', ...sx }} component="nav" aria-label={t('Chat.chats')}>
      {showArchived ? <Button onClick={() => setShowArchived(false)}>{t('Chat.chats')}</Button> : <Box sx={{ p: 1.5 }}><Button fullWidth color="inherit" onClick={onNew}>{t('Chat.newChat')}</Button></Box>}
      {showArchived ? <List disablePadding>{archivedChats.map((chat) => row(chat, true))}</List> : <>
        {['today', 'yesterday', 'previous7Days', 'older'].map((group) => {
          const items = chats.filter((chat) => dateGroup(chat.updated_at) === group);
          return items.length ? <Box key={group}><Typography variant="caption" color="text.secondary" sx={{ px: 2 }}>{t(`Chat.${group}`)}</Typography><List disablePadding>{items.map((chat) => row(chat, false))}</List></Box> : null;
        })}
        {hasMore ? <Button onClick={onLoadMore}>{t('Chat.loadMore')}</Button> : null}
        {archivedChats.length > 0 ? <Button color="inherit" onClick={() => setShowArchived(true)} sx={{ ...CHAT_LIST_ARCHIVED_ACTION_SX, mt: 'auto' }}>
            {t('Chat.archived')}
            <Badge color="default" badgeContent={archivedChats.length} sx={{ mr: 1.5 }} />
          </Button> : null}
      </>}

      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={closeMenu} disableRestoreFocus>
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
