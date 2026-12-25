import { Box, Button, CircularProgress, IconButton, LinearProgress, ListItemIcon, ListItemText, Menu, MenuItem, Stack, TextField, Typography, useMediaQuery } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
import CloseIcon from '@mui/icons-material/Close';
import PollOutlinedIcon from '@mui/icons-material/PollOutlined';
import SendIcon from '@mui/icons-material/Send';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AnnouncementDialog } from './AnnouncementDialog';
import { hasTakenPrefill, isReplacingComposer, noteComposerUnmounted, readComposerDraft, takePrefillOnce, useComposerDraft } from './composerDrafts';
import { sendComposerDraft } from './composerSend';
import { isDeletedSender, isOwnMessage, messageText } from './messageTimeline';
import { useMessaging } from './MessagingProvider';
import { PollDialog } from './PollDialog';

export const COMPOSER_MESSAGE_FIELD_SX = { flex: 1, minWidth: 0 };

const MAX_LINES = 6;
function isImage(file) { return file.type?.startsWith('image/'); }

/**
 * A provider-backed, independently mountable REST composer: one row with a plus, a field
 * that grows up to six lines, and send.
 *
 * What the plus offers comes from the chat: on a server that reports `can_announce` and
 * `can_create_poll` (the chat object, from the provider's cache or the `conversation`
 * property) exactly that; on an older server a poll and, with `allowAnnouncement`, an
 * announcement, as before. `allowAnnouncement={false}` always hides the announcement.
 * Files are always offered. `linkTarget` is app-specific navigation context for an
 * announcement (older servers).
 *
 * One chat, one field: text, answer, files, sending and a failure belong to their chat
 * (see `composerDrafts`). `replyTarget` stays a controlled property of the host; the own
 * chat's answer target is restored through `onReplyTargetChange`, a target of another
 * chat is ignored.
 *
 * `readOnlyNotice({ text, actionLabel, onAction })` stands in place of the field when the
 * server says the person may not write (`can_post` false); `text` has a plain default.
 *
 * `composerPrefill({ id, conversationId, text })` is a request object. Use a new `id` for each request.
 * For the matching chat, the request fills an empty field once, also after the field is
 * mounted anew. `onComposerPrefillHandled({ id, applied })` reports whether it filled the field.
 *
 * Enter sends on a computer, Shift+Enter makes a new line; on a phone (coarse pointer)
 * Enter makes a new line. Nothing is sent while an input method is composing.
 */
export function Composer({ conversationId, conversation, replyTarget = null, onReplyTargetChange, allowAnnouncement = false, linkTarget, composerPrefill, onComposerPrefillHandled, readOnlyNotice }) {
  const { t } = useTranslation();
  const { cache, currentUser, sendMessage, sendAttachments } = useMessaging();
  const [draft, update] = useComposerDraft(conversationId);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [windowOpen, setWindowOpen] = useState(null);
  const [previews, setPreviews] = useState([]);
  const coarsePointer = useMediaQuery('(pointer: coarse)');
  const fileInputRef = useRef(null);
  const plusRef = useRef(null);
  const idRef = useRef(conversationId);
  idRef.current = conversationId;

  const info = { ...cache.conversations[conversationId], ...conversation };
  const serverRights = info.can_announce !== undefined || info.can_create_poll !== undefined;
  const canAnnounce = allowAnnouncement && (serverRights ? info.can_announce === true : info.kind !== 'direct');
  const canPoll = serverRights ? info.can_create_poll === true : true;
  const cannotPost = info.can_post === false;
  // Either source may be the later one: a chat does not come back from a deleted account.
  const deletedAccount = cache.conversations[conversationId]?.other_user_deleted === true
    || conversation?.other_user_deleted === true;

  // The host's reply target counts only for the chat it was first seen in; another chat's target is ignored.
  const [seenTarget, setSeenTarget] = useState({ id: null, conversationId: null });
  let seen = seenTarget;
  if (replyTarget && seenTarget.id !== replyTarget.id) {
    seen = { id: replyTarget.id, conversationId };
    setSeenTarget(seen);
  }
  const hostTarget = replyTarget
    && seen.conversationId === conversationId
    && (replyTarget.conversation_id == null || String(replyTarget.conversation_id) === String(conversationId))
    ? replyTarget : null;
  const target = hostTarget || draft.replyTarget;
  const hostTargetId = hostTarget?.id;

  const previousHostTarget = useRef({ conversationId, id: hostTargetId });
  useEffect(() => {
    const previous = previousHostTarget.current;
    previousHostTarget.current = { conversationId, id: hostTargetId };
    if (hostTarget) update({ replyTarget: hostTarget });
    // The host dropped its target within this chat (cancelled, or sent): the chat's draft drops it too.
    else if (previous.conversationId === conversationId && previous.id != null) update({ replyTarget: null });
    // Only a new target of the host is taken over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, hostTargetId]);
  // The chat's own target comes back when the field is mounted and when the chat changes (the
  // host clears its target in the same commit); never after the host cleared it by itself.
  useEffect(() => {
    const stored = readComposerDraft(conversationId).replyTarget;
    if (!hostTarget && stored && !stored.deleted_at) onReplyTargetChange?.(stored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  const cancelReply = () => { update({ replyTarget: null }); onReplyTargetChange?.(null); };
  useEffect(() => {
    if (target?.deleted_at) { update({ replyTarget: null }); onReplyTargetChange?.(null); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.deleted_at]);

  // A field that replaces another of the same chat in one commit (the host changed its `key`
  // to get an empty field) says so for the field that mounts: the record is made in this
  // cleanup, which runs before the new field's layout effects.
  const instance = useState(() => ({}))[0];
  const arrivingRef = useRef(true);
  useLayoutEffect(() => () => noteComposerUnmounted(instance, idRef.current), [instance]);

  useLayoutEffect(() => {
    const arriving = arrivingRef.current;
    arrivingRef.current = false;
    if (!composerPrefill || composerPrefill.conversationId == null
      || String(composerPrefill.conversationId) !== String(conversationId)
      || hasTakenPrefill(conversationId, composerPrefill.id)) return;
    takePrefillOnce(conversationId, composerPrefill.id);
    const { id, text } = composerPrefill;
    const usable = typeof text === 'string' && text.trim().length > 0;
    if (usable && arriving && isReplacingComposer(instance, conversationId)) {
      // "Replace my text": the chat's draft starts from empty with the request's text.
      update({ body: text, files: [], replyTarget: null, failed: null, error: null });
      onComposerPrefillHandled?.({ id, applied: true });
      return;
    }
    const applied = readComposerDraft(conversationId).body === '' && usable;
    if (applied) update({ body: text, failed: null, error: null });
    onComposerPrefillHandled?.({ id, applied });
  }, [conversationId, composerPrefill, onComposerPrefillHandled, update, instance]);

  useEffect(() => {
    const urls = draft.files.map((file) => (isImage(file) ? URL.createObjectURL(file) : null));
    setPreviews(urls);
    return () => urls.filter(Boolean).forEach((url) => URL.revokeObjectURL(url));
  }, [draft.files]);

  const submit = () => sendComposerDraft({
    conversationId,
    sendMessage,
    sendAttachments,
    onSent: () => { if (String(idRef.current) === String(conversationId)) onReplyTargetChange?.(null); },
  });
  const canSend = !draft.sending && (Boolean(draft.body.trim()) || draft.files.length > 0);
  // Nothing left to send: a failed attempt, its error and its way to try again go with it.
  const removeFile = (index) => update((current) => {
    const files = current.files.filter((_, fileIndex) => fileIndex !== index);
    return { files, failed: null, ...(!files.length && !current.body.trim() ? { error: null } : {}) };
  });
  // The field is read-only while sending, not disabled: a disabled field loses focus and closes a phone keyboard.
  const changeBody = (body) => update((current) => ({ body, ...(!body.trim() && !current.files.length ? { failed: null, error: null } : {}) }));
  const onKeyDown = (event) => {
    if (event.key !== 'Enter' || event.shiftKey || coarsePointer) return;
    if (event.nativeEvent?.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    submit();
  };
  const closeWindow = () => setWindowOpen(null);
  const focusPlus = () => plusRef.current?.focus();
  const choose = (what) => { setMenuAnchor(null); if (what === 'file') fileInputRef.current?.click(); else setWindowOpen(what); };

  // Stands in front of the app's own read-only notice: there is nothing to do about a deleted account.
  if (deletedAccount) {
    return (
      <Stack direction="row" alignItems="center" justifyContent="center" role="status" sx={{ py: 1.5, px: 1, color: 'text.secondary' }}>
        <Typography variant="body2" color="inherit">{t('Messaging.ACCOUNT_DELETED')}</Typography>
      </Stack>
    );
  }

  if (cannotPost) {
    return (
      <Stack direction="row" alignItems="center" justifyContent="center" flexWrap="wrap" useFlexGap spacing={1} role="status" sx={{ py: 1.5, px: 1, color: 'text.secondary' }}>
        <Typography variant="body2" color="inherit">{readOnlyNotice?.text || t('MessagingComposer.CANNOT_POST')}</Typography>
        {readOnlyNotice?.actionLabel && <Button type="button" size="small" onClick={readOnlyNotice.onAction}>{readOnlyNotice.actionLabel}</Button>}
      </Stack>
    );
  }

  let targetName = null;
  if (target && !isOwnMessage(target, currentUser?.id)) {
    targetName = isDeletedSender(target, info, currentUser?.id)
      ? t('MessagingThread.DELETED_ACCOUNT')
      : (target.sender?.display_name || t('MessagingThread.UNKNOWN_SENDER'));
  }
  return <Stack component="form" spacing={1} onSubmit={(event) => { event.preventDefault(); submit(); }} aria-label={t('MessagingComposer.LABEL')}>
    {target && <Stack direction="row" alignItems="center" spacing={1} data-testid="composer-reply" sx={{ px: 1, py: 0.5, borderLeft: 3, borderColor: 'primary.main', bgcolor: 'action.hover', borderRadius: 0.5 }}>
      <Stack sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="caption" fontWeight={700} noWrap>{targetName ? t('MessagingComposer.REPLYING_TO', { sender: targetName }) : t('MessagingComposer.REPLYING_TO_SELF')}</Typography>
        <Typography variant="caption" color="text.secondary" noWrap>{messageText(target, t('MessagingThread.QUOTE_ATTACHMENT'))}</Typography>
      </Stack>
      <IconButton type="button" size="small" aria-label={t('MessagingComposer.CANCEL_REPLY')} onClick={cancelReply}><CloseIcon fontSize="small" /></IconButton>
    </Stack>}
    {draft.error && <Typography variant="body2" color="error" role="alert">
      {draft.error.kind === 'upload' ? t('MessagingComposer.UPLOAD_ERROR', { message: draft.error.message }) : t('MessagingComposer.SEND_ERROR', { message: draft.error.message })}
    </Typography>}
    {draft.files.length > 0 && <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap aria-label={t('MessagingComposer.STAGED_FILES')}>
      {draft.files.map((file, index) => <Stack key={`${file.name}-${index}`} direction="row" alignItems="center" spacing={0.25} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 0.25, maxWidth: 1, minWidth: 0 }}>
        {previews[index] && <Box component="img" src={previews[index]} alt={file.name} width={36} height={36} sx={{ objectFit: 'cover', flexShrink: 0 }} />}
        <Typography variant="caption" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{file.name}</Typography><IconButton type="button" size="small" aria-label={t('MessagingComposer.REMOVE_ATTACHMENT', { name: file.name })} onClick={() => removeFile(index)} disabled={draft.sending}><CloseIcon fontSize="inherit" /></IconButton>
      </Stack>)}
    </Stack>}
    {draft.files.length > 0 && <Typography variant="caption">{t('MessagingComposer.FILES_SELECTED', { count: draft.files.length })}</Typography>}
    <Stack direction="row" spacing={0.5} alignItems="flex-end">
      <input ref={fileInputRef} hidden type="file" multiple aria-label={t('MessagingComposer.ADD_ATTACHMENT')} onChange={(event) => { update({ files: Array.from(event.target.files || []), failed: null, error: null }); event.target.value = ''; }} />
      <IconButton ref={plusRef} type="button" aria-label={t('MessagingComposer.ADD')} aria-haspopup="menu" aria-expanded={Boolean(menuAnchor)} onClick={(event) => setMenuAnchor(event.currentTarget)}><AddIcon /></IconButton>
      <TextField
        fullWidth
        multiline
        minRows={1}
        maxRows={MAX_LINES}
        value={draft.body}
        onChange={(event) => changeBody(event.target.value)}
        onKeyDown={onKeyDown}
        onFocus={(event) => { const field = event.currentTarget; requestAnimationFrame(() => field.scrollIntoView?.({ block: 'nearest' })); }}
        placeholder={t('MessagingComposer.MESSAGE')}
        slotProps={{ htmlInput: { 'aria-label': t('MessagingComposer.MESSAGE'), readOnly: draft.sending } }}
        sx={COMPOSER_MESSAGE_FIELD_SX}
      />
      <IconButton type="submit" color="primary" aria-label={t('MessagingComposer.SEND')} disabled={!canSend}><SendIcon /></IconButton>
    </Stack>
    {draft.sending && draft.files.length > 0 && <Stack spacing={0.5} role="status">
      <Stack direction="row" spacing={1} alignItems="center">
        {draft.uploadProgress == null ? <CircularProgress size={16} /> : <CircularProgress size={16} variant="determinate" value={draft.uploadProgress} />}
        <Typography variant="caption">{t('MessagingComposer.UPLOADING')}</Typography>
      </Stack>
      {draft.uploadProgress != null && <LinearProgress variant="determinate" value={draft.uploadProgress} />}
    </Stack>}
    {draft.failed && <Stack direction="row"><Button type="button" onClick={submit} disabled={draft.sending}>{t('MessagingComposer.RETRY')}</Button></Stack>}
    <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)} anchorOrigin={{ vertical: 'top', horizontal: 'left' }} transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
      {canAnnounce && <MenuItem onClick={() => choose('announcement')}><ListItemIcon><CampaignOutlinedIcon fontSize="small" /></ListItemIcon><ListItemText>{t('MessagingComposer.MENU_ANNOUNCEMENT')}</ListItemText></MenuItem>}
      <MenuItem onClick={() => choose('file')}><ListItemIcon><AttachFileIcon fontSize="small" /></ListItemIcon><ListItemText>{t('MessagingComposer.MENU_FILE')}</ListItemText></MenuItem>
      {canPoll && <MenuItem onClick={() => choose('poll')}><ListItemIcon><PollOutlinedIcon fontSize="small" /></ListItemIcon><ListItemText>{t('MessagingComposer.MENU_POLL')}</ListItemText></MenuItem>}
    </Menu>
    {canPoll && <PollDialog key={`poll-${conversationId}`} open={windowOpen === 'poll'} onClose={closeWindow} onExited={focusPlus} conversationId={conversationId} />}
    {canAnnounce && <AnnouncementDialog key={`announcement-${conversationId}`} open={windowOpen === 'announcement'} onClose={closeWindow} onExited={focusPlus} conversationId={conversationId} linkTarget={linkTarget} textRequired={serverRights} mailKnown={serverRights} />}
  </Stack>;
}
