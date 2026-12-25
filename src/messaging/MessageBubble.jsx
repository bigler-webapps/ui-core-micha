import { Alert, Box, Button, ButtonBase, IconButton, Paper, Stack, TextField, Typography } from '@mui/material';
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { alpha } from '@mui/material/styles';
import { useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AttachmentList } from './AttachmentList';
import { extractApiErrorMessage, useOptionalMessaging } from './MessagingProvider';
import { DeleteMessageDialog, MessageMenu } from './MessageMenu';
import { REACTION_EMOJI, ReactionBar } from './ReactionBar';
import { PollCard } from './PollCard';
import { ReadersDialog } from './ReadTicks';
import { ReadStatusContext } from './useReadStatusBatch';
import { linkifyText } from './linkifyText';
import { hasOwnReaction, messageMenuActions } from './messageMenuModel';
import { isDeletedSender, isOwnMessage } from './messageTimeline';

export const MESSAGE_BUBBLE_ROOT_SX = {
  position: 'relative',
  p: 1.25,
  minWidth: 0,
  overflowWrap: 'anywhere',
};
export const MESSAGE_BUBBLE_ACTION_SX = {
  flexShrink: 0,
};

const LONG_PRESS_MS = 500;

function senderName(message) {
  return message.sender?.display_name || message.sender?.username || message.sender_name || message.sender?.name;
}
function quoteSnippet(message) {
  const content = message.body || message.title;
  if (!content) return null;
  return content.length > 120 ? `${content.slice(0, 117)}...` : content;
}
// A quoted source can be textless for two different reasons: it was deleted
// (server blanks body/title/link_target on soft delete), or it always had no
// text — an attachment-only chat send is a real, reachable case (Composer
// only requires body OR files). Collapsing both into "This message was
// deleted" would mislabel the second case, so they're distinguished here.
function quoteLabel(message, t) {
  if (message.deleted_at) return t('MessagingThread.DELETED');
  const snippet = quoteSnippet(message);
  if (snippet) return snippet;
  return message.attachments?.length ? t('MessagingThread.QUOTE_ATTACHMENT') : '';
}

/**
 * Provider-backed timeline collaborator, including per-message mutations.
 * The menu button is always visible (touch, mouse, keyboard); a right click or a long
 * press opens the same menu.
 */
export function MessageBubble({ message, replyTo, conversation, onReply, onJumpToMessage, onAnnouncementLink, canModerateMessages = false, showSenderName, highlighted = false, children }) {
  const { t, i18n } = useTranslation();
  const messaging = useOptionalMessaging();
  const { currentUser, editMessage, removeMessage, toggleReaction, closeConversationPoll } = messaging || {};
  const batch = useContext(ReadStatusContext);
  const deleted = Boolean(message.deleted_at);
  const attachments = message.attachments || [];
  const isOwn = isOwnMessage(message, currentUser?.id);
  const quote = !replyTo && !deleted ? message.quote : null;
  // Who a message is from, when it is somebody else.
  const nameOf = (source, name = senderName(source)) => (isDeletedSender(source, conversation, currentUser?.id)
    ? t('MessagingThread.DELETED_ACCOUNT')
    : (name || t('MessagingThread.UNKNOWN_SENDER')));
  const quoteSender = quote ? (isOwnMessage({ sender_id: quote.sender_id, sender: quote.sender }, currentUser?.id) ? t('MessagingThread.YOU') : nameOf(quote, quote.sender?.display_name)) : null;
  const quoteText = quote ? (quote.deleted ? t('MessagingThread.DELETED') : (quote.excerpt || t('MessagingThread.QUOTE_ATTACHMENT'))) : '';
  // An announcement is a card over the full width with its own head line (author, icon).
  const isAnnouncement = !deleted && message.kind === 'announcement';
  const nameVisible = !isAnnouncement && (showSenderName ?? conversation?.kind !== 'direct');
  const announcementAuthor = isOwn ? t('MessagingAnnouncement.FROM_SELF') : t('MessagingAnnouncement.FROM', { name: nameOf(message) });
  // The server sends the field to everybody; who reads it is decided here (those who announce).
  const mailed = isAnnouncement && message.mail_requested === true && (isOwn || conversation?.can_announce === true);
  const readStatus = batch?.statuses?.[message.id];
  const canSeeReaders = Boolean(messaging) && conversation?.kind !== 'direct' && (typeof readStatus?.read_count === 'number' || conversation?.can_see_read_receipts === true);
  const ownReaction = hasOwnReaction(message);
  const menuActions = messageMenuActions({
    message, conversation, own: isOwn, canModerate: canModerateMessages, userId: currentUser?.id,
    canReply: Boolean(onReply), canReact: Boolean(toggleReaction), canSeeReaders,
  });
  const canOpenMenu = !deleted && menuActions.length > 0;
  const hasMeta = Boolean(message.created_at || (message.edited_at && !deleted) || children);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.body || '');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [readersOpen, setReadersOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const menuButtonRef = useRef(null);
  const articleRef = useRef(null);
  const editFieldRef = useRef(null);
  // What has to take focus once the menu / the delete window finished closing (their own
  // focus return would otherwise overrule it).
  const focusAfterExitRef = useRef(null);
  const pressTimer = useRef(null);
  useEffect(() => {
    if (deleted) { clearTimeout(pressTimer.current); setEditing(false); setConfirmingDelete(false); setMenuAnchor(null); setReadersOpen(false); }
  }, [deleted]);
  useEffect(() => () => clearTimeout(pressTimer.current), []);
  const closeMenu = () => setMenuAnchor(null);
  const focusMenuButton = () => { setTimeout(() => menuButtonRef.current?.focus(), 0); };
  const openMenuAt = (anchor) => { if (canOpenMenu && anchor) setMenuAnchor(anchor); };
  const openMenu = (event) => { event.preventDefault(); openMenuAt(menuButtonRef.current || event.currentTarget); };
  // A right click on a link or on selected text keeps the browser's own menu (open link, copy).
  const openContextMenu = (event) => {
    if (event.target?.closest?.('a')) return;
    if (globalThis.getSelection?.()?.toString()) return;
    openMenu(event);
  };
  // The menu and the delete window each take only their own step: the menu may finish closing
  // after the delete was confirmed and must not move focus behind the open window.
  const takeFocusStep = (step) => {
    if (focusAfterExitRef.current !== step) return false;
    focusAfterExitRef.current = null;
    return true;
  };
  const focusAfterMenu = () => { if (takeFocusStep('edit')) editFieldRef.current?.focus(); };
  // The menu button is gone with the message's text: the timeline is the place to continue from.
  const focusAfterDelete = () => { if (takeFocusStep('timeline')) articleRef.current?.closest('[role="region"]')?.focus?.(); };
  const startPress = (event) => {
    clearTimeout(pressTimer.current);
    if (event.target?.closest?.('a, button, input, label, textarea')) return;
    pressTimer.current = setTimeout(() => openMenuAt(menuButtonRef.current), LONG_PRESS_MS);
  };
  const cancelPress = () => clearTimeout(pressTimer.current);
  const saveEdit = async () => {
    setSaving(true); setError(null);
    try { await editMessage?.(message.id, { body: draft.trim() }); setEditing(false); focusMenuButton(); }
    catch (saveError) { setError(t('MessagingActions.EDIT_ERROR', { message: extractApiErrorMessage(saveError) })); } finally { setSaving(false); }
  };
  const confirmDelete = async () => {
    setSaving(true); setError(null);
    // Set before the answer: the message turning deleted closes the window by itself.
    focusAfterExitRef.current = 'timeline';
    try { await removeMessage?.(message.id); setConfirmingDelete(false); }
    catch (deleteError) { focusAfterExitRef.current = null; setConfirmingDelete(false); setError(t('MessagingActions.DELETE_ERROR', { message: extractApiErrorMessage(deleteError) })); focusMenuButton(); } finally { setSaving(false); }
  };
  const copyMessage = async () => {
    try { await navigator.clipboard.writeText(message.body || message.title || message.poll?.question || ''); }
    catch (copyError) { setError(t('MessagingActions.COPY_ERROR', { message: extractApiErrorMessage(copyError) })); }
  };
  const react = async () => {
    try { await toggleReaction(message.id, REACTION_EMOJI, ownReaction); }
    catch (reactionError) { setError(t('MessagingReactions.ERROR', { message: extractApiErrorMessage(reactionError) })); }
  };
  const endPoll = async () => {
    try { await closeConversationPoll(message.id, message.poll); }
    catch (closeError) { setError(t('MessagingPoll.CLOSE_ERROR', { message: extractApiErrorMessage(closeError) })); }
  };
  const select = (key) => {
    closeMenu();
    if (key === 'reply') { onReply?.(message); return; }
    if (key === 'react') { react(); focusMenuButton(); return; }
    if (key === 'copy') { copyMessage(); return; }
    if (key === 'readers') { setReadersOpen(true); return; }
    if (key === 'edit') { setDraft(message.body || ''); setEditing(true); focusAfterExitRef.current = 'edit'; return; }
    if (key === 'endPoll') { endPoll(); focusMenuButton(); return; }
    if (key === 'delete') setConfirmingDelete(true);
  };
  return (
    <Box component="article" ref={articleRef} data-message-id={message.id} data-message-side={isOwn ? 'own' : 'incoming'} data-highlighted={highlighted || undefined} aria-label={t('MessagingThread.MESSAGE')} sx={isAnnouncement ? { alignSelf: 'stretch', width: '100%', minWidth: 0 } : { alignSelf: isOwn ? 'flex-end' : 'flex-start', width: 'fit-content', maxWidth: { xs: '86%', sm: '78%' }, minWidth: 0 }}>
      <Stack direction={isOwn && !isAnnouncement ? 'row-reverse' : 'row'} alignItems="flex-start" spacing={0.25}>
        <Paper
          variant="elevation"
          elevation={0}
          onContextMenu={canOpenMenu ? openContextMenu : undefined}
          onTouchStart={canOpenMenu ? startPress : undefined}
          onTouchEnd={cancelPress}
          onTouchMove={cancelPress}
          onTouchCancel={cancelPress}
          sx={[
            MESSAGE_BUBBLE_ROOT_SX,
            {
              flex: '1 1 auto',
              bgcolor: highlighted
                ? (theme) => alpha(theme.palette.primary.main, 0.22)
                : (isAnnouncement ? 'background.paper' : (isOwn ? (theme) => alpha(theme.palette.primary.light, 0.24) : 'background.subtle')),
              ...(isAnnouncement ? { border: 1, borderColor: 'primary.main' } : {}),
              borderRadius: '12px',
              transition: 'background-color 300ms ease-in-out',
            },
          ]}
        >
          <Stack spacing={0.75}>
            {nameVisible && <Typography variant="subtitle2">{nameOf(message)}</Typography>}
            {replyTo && <ButtonBase type="button" onClick={() => onJumpToMessage?.(replyTo.id)} sx={{ display: 'block', width: '100%', px: 0.75, py: 0.5, textAlign: 'left', borderLeft: 3, borderColor: 'primary.main', bgcolor: 'action.hover', borderRadius: 0.5 }}>
              <Stack spacing={0} alignItems="flex-start">
                <Typography variant="caption" color="text.secondary">{t('MessagingThread.REPLY_TO', { sender: nameOf(replyTo) })}</Typography>
                <Typography variant="caption" color="text.secondary">{quoteLabel(replyTo, t)}</Typography>
              </Stack>
            </ButtonBase>}
            {quote && <ButtonBase type="button" aria-label={t('MessagingThread.QUOTE_OPEN', { sender: quoteSender, text: quoteText })} onClick={() => onJumpToMessage?.(quote.id)} sx={{ display: 'block', width: '100%', px: 0.75, py: 0.5, textAlign: 'left', borderLeft: 3, borderColor: 'primary.main', bgcolor: 'action.hover', borderRadius: 0.5, minWidth: 0 }}>
              <Typography variant="caption" fontWeight={700} component="span" display="block" noWrap>{quoteSender}</Typography>
              <Typography variant="caption" color="text.secondary" component="span" display="block" noWrap>{quoteText}</Typography>
            </ButtonBase>}
            {isAnnouncement && <Stack direction="row" alignItems="center" spacing={0.75} sx={{ color: 'primary.main' }}>
              <CampaignOutlinedIcon fontSize="small" aria-hidden="true" />
              <Typography component="span" variant="caption" fontWeight={700} color="inherit">{announcementAuthor}</Typography>
            </Stack>}
            {isAnnouncement && message.title && <Typography component="h4" variant="subtitle1" fontWeight={700}>{message.title}</Typography>}
            {!deleted && message.kind === 'announcement' && message.link_target && onAnnouncementLink && <Button type="button" size="small" onClick={() => onAnnouncementLink(message.link_target)}>{t('MessagingAnnouncement.OPEN_LINK')}</Button>}
            {error && <Alert severity="error" role="alert">{error}</Alert>}
            {editing ? <Stack spacing={0.75}><TextField inputRef={editFieldRef} label={t('MessagingActions.EDIT')} value={draft} onChange={(event) => setDraft(event.target.value)} multiline minRows={2} autoFocus disabled={saving} /><Stack direction="row" spacing={1}><Button type="button" onClick={saveEdit} disabled={saving}>{t('MessagingActions.SAVE')}</Button><Button type="button" onClick={() => { setEditing(false); focusMenuButton(); }} disabled={saving}>{t('MessagingActions.CANCEL')}</Button></Stack></Stack> : <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{deleted ? t('MessagingThread.DELETED') : linkifyText((message.kind === 'announcement' ? message.body : (message.body || message.title)) || '')}</Typography>}
            {!deleted && <Stack spacing={0.75}>
              {attachments.length > 0 && <AttachmentList attachments={attachments} />}
              {message.poll && <PollCard message={message} readOnly={conversation?.other_user_deleted === true} />}
            </Stack>}
            {(hasMeta || mailed) && <Stack data-testid="message-meta" direction="row" spacing={0.5} justifyContent={mailed ? 'space-between' : 'flex-end'} alignItems="center" flexWrap="wrap" sx={{ color: 'text.secondary', minWidth: 0, '& .MuiSvgIcon-root': { fontSize: '1rem' } }}>
              {mailed && <Typography component="span" variant="caption" color="inherit">{t('MessagingAnnouncement.MAILED')}</Typography>}
              {message.edited_at && !deleted && <Typography component="span" variant="caption" color="inherit">{t('MessagingThread.EDITED')}</Typography>}
              {children}
              {message.created_at && <Typography component="span" variant="caption" color="inherit" sx={{ whiteSpace: 'nowrap' }}>{new Date(message.created_at).toLocaleTimeString(i18n?.language, { hour: '2-digit', minute: '2-digit' })}</Typography>}
            </Stack>}
          </Stack>
        </Paper>
        {canOpenMenu && <IconButton ref={menuButtonRef} size="small" aria-label={t('MessagingActions.MENU')} aria-haspopup="menu" aria-expanded={Boolean(menuAnchor)} onClick={openMenu} sx={MESSAGE_BUBBLE_ACTION_SX}><MoreVertIcon fontSize="small" color="action" /></IconButton>}
      </Stack>
      {!deleted && <ReactionBar message={message} readOnly={conversation?.other_user_deleted === true} sx={{ mt: 0.5, ml: 0.75 }} />}
      <MessageMenu anchorEl={menuAnchor} onClose={closeMenu} actions={menuActions} onSelect={select} ownReaction={ownReaction} onExited={focusAfterMenu} />
      <DeleteMessageDialog
        open={confirmingDelete}
        announcement={message.kind === 'announcement'}
        mailSent={message.mail_requested === true}
        busy={saving}
        onCancel={() => { setConfirmingDelete(false); focusMenuButton(); }}
        onConfirm={confirmDelete}
        onExited={focusAfterDelete}
      />
      {readersOpen && <ReadersDialog open={readersOpen} onClose={() => { setReadersOpen(false); focusMenuButton(); }} messageId={message.id} message={message} conversation={conversation} />}
    </Box>
  );
}
