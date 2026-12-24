import DoneAllOutlinedIcon from '@mui/icons-material/DoneAllOutlined';
import DoneOutlinedIcon from '@mui/icons-material/DoneOutlined';
import { Alert, ButtonBase, CircularProgress, Dialog, DialogContent, DialogTitle, IconButton, List, ListItem, Stack, Tooltip, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useMessaging } from './MessagingProvider';
import { ReadStatusContext } from './useReadStatusBatch';

const SENT_COLOR = 'grey.500';
const READ_COLOR = 'success.main';

/** Stamp that changes whenever somebody's read mark in this chat moves (live `read_state`). */
export function receiptStampFor(receipts, conversationId) {
  if (conversationId == null) return '';
  const prefix = `${conversationId}:`;
  return Object.keys(receipts || {}).filter((key) => key.startsWith(prefix)).sort().map((key) => `${key}=${receipts[key]?.last_read_at}`).join('|');
}

function laterMark(cached, answered) {
  if (!cached || !answered) return cached ?? answered;
  return new Date(answered) > new Date(cached) ? answered : cached;
}

function hasRead(recipient, created) {
  if (!recipient.last_read_at) return false;
  return !created || new Date(recipient.last_read_at) >= created;
}

function RecipientList({ label, recipients }) {
  return (
    <Stack component="section" aria-label={label}>
      <Typography variant="subtitle2">{label}</Typography>
      <List dense disablePadding>{recipients.map((recipient) => <ListItem key={recipient.user_id} disableGutters>{recipient.display_name || recipient.username || recipient.user_id}</ListItem>)}</List>
    </Stack>
  );
}

/** The window "Gelesen": who has not read first, then who has. Opened by the ticks and by the message menu. */
export function ReadersDialog({ open, onClose, messageId, message, conversation }) {
  const { t } = useTranslation();
  const { cache, getMessageReadStatus } = useMessaging();
  const [detail, setDetail] = useState({ loading: true, error: false, recipients: [] });
  useEffect(() => {
    if (!open) return undefined;
    let mounted = true;
    setDetail({ loading: true, error: false, recipients: [] });
    getMessageReadStatus(messageId)
      .then((status) => { if (mounted) setDetail({ loading: false, error: false, recipients: status?.recipient_detail || [] }); })
      .catch(() => { if (mounted) setDetail({ loading: false, error: true, recipients: [] }); });
    return () => { mounted = false; };
  }, [open, getMessageReadStatus, messageId]);
  const created = message?.created_at ? new Date(message.created_at) : null;
  const recipients = detail.recipients.map((recipient) => ({ ...recipient, last_read_at: laterMark(cache.receipts[`${conversation?.id}:${recipient.user_id}`]?.last_read_at, recipient.last_read_at) }));
  const unread = recipients.filter((recipient) => !hasRead(recipient, created));
  const read = recipients.filter((recipient) => hasRead(recipient, created));
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby={`read-detail-${messageId}`}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ pr: 2 }}>
        <DialogTitle id={`read-detail-${messageId}`}>{t('MessagingReadTicks.DETAIL_TITLE')}</DialogTitle>
        <IconButton size="small" aria-label={t('MessagingReadTicks.CLOSE')} onClick={onClose}><CloseIcon fontSize="small" /></IconButton>
      </Stack>
      <DialogContent>
        {detail.loading && <CircularProgress size={20} aria-label={t('MessagingThread.LOADING')} />}
        {detail.error && <Alert severity="error" role="alert">{t('MessagingReadTicks.DETAIL_ERROR')}</Alert>}
        {!detail.loading && !detail.error && <Stack spacing={2}>
          <RecipientList label={t('MessagingReadTicks.UNREAD_LIST', { count: unread.length })} recipients={unread} />
          <RecipientList label={t('MessagingReadTicks.READ_LIST', { count: read.length })} recipients={read} />
        </Stack>}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Shape-driven, no client-side role/permission branching: the server only sends
 * `read_count`/`recipient_count` to a person with the right and never for a direct
 * chat. So "counts present" already means "may see numbers, not direct".
 *
 * - counts present -> double tick and "read/total" (green when everybody has read),
 *   a button that opens the window with the names.
 * - no counts, `direct` -> one grey tick (sent) or two green ticks (read).
 * - no counts, not direct -> nothing at all.
 *
 * Inside a Thread the status comes from one batched request for the whole timeline
 * (`ReadStatusContext`); used on its own, or against a server without the batch call,
 * it asks for its own message. `message` (optional) lets the check compare read marks
 * with the time of the message.
 */
export function ReadTicks({ messageId, conversation, message }) {
  const { t } = useTranslation();
  const { cache, getMessageReadStatus } = useMessaging();
  const batch = useContext(ReadStatusContext);
  const batched = Boolean(batch) && batch.supported !== false;
  const [ownStatus, setOwnStatus] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const direct = conversation?.kind === 'direct';
  const otherUserId = conversation?.other_user_id ?? conversation?.other_user?.id ?? null;
  // A direct chat shows no numbers: the cached receipt already moves the ticks, so a live
  // read frame needs no further request. Inside a timeline whose server has no batch call a
  // request per read frame would mean one per message: each asks once, as before.
  const stamp = useMemo(() => (batch || direct ? '' : receiptStampFor(cache.receipts, conversation?.id)), [batch, direct, cache.receipts, conversation?.id]);
  useEffect(() => {
    if (batched) return undefined;
    let mounted = true;
    getMessageReadStatus(messageId).then((next) => { if (mounted) setOwnStatus(next); }).catch(() => { if (mounted) setOwnStatus(null); });
    return () => { mounted = false; };
  }, [batched, getMessageReadStatus, messageId, stamp]);
  const status = batched ? (batch.statuses[messageId] ?? null) : ownStatus;
  if (!status) return null;

  const created = message?.created_at ? new Date(message.created_at) : null;
  const directReceipt = direct && otherUserId != null ? cache.receipts[`${conversation.id}:${otherUserId}`] : null;
  const recipientDetail = status.recipient_detail?.map((recipient) => ({ ...recipient, last_read_at: laterMark(cache.receipts[`${conversation?.id}:${recipient.user_id}`]?.last_read_at, recipient.last_read_at) }));
  const allRead = Boolean(status.all_read) || Boolean(directReceipt && hasRead(directReceipt, created)) || Boolean(recipientDetail?.length && recipientDetail.every((recipient) => hasRead(recipient, created)));
  const hasCounts = typeof status.read_count === 'number' && typeof status.recipient_count === 'number';

  if (!hasCounts && !direct) return null;
  if (hasCounts && status.recipient_count === 0) return null;

  if (hasCounts && !direct) {
    // read_count/recipient_count exactly as the server computed them against THIS
    // message's time; never recomputed from the raw per-person read marks.
    const everybody = Boolean(status.all_read) || status.read_count >= status.recipient_count;
    const label = t('MessagingReadTicks.READ_RATIO', { read: status.read_count, total: status.recipient_count });
    const content = <Stack component="span" direction="row" alignItems="center" spacing={0.25} sx={{ color: everybody ? READ_COLOR : SENT_COLOR }}>
      <DoneAllOutlinedIcon aria-hidden="true" />
      <Typography component="span" variant="caption" color={everybody ? 'inherit' : 'text.secondary'} sx={{ fontVariantNumeric: 'tabular-nums' }}>{status.read_count}/{status.recipient_count}</Typography>
    </Stack>;
    return <>
      <Tooltip title={label} describeChild>
        <ButtonBase aria-label={t('MessagingReadTicks.OPEN_DETAIL', { read: status.read_count, total: status.recipient_count })} aria-haspopup="dialog" aria-expanded={detailOpen} onClick={() => setDetailOpen(true)} sx={{ display: 'inline-flex' }}>{content}</ButtonBase>
      </Tooltip>
      {detailOpen && <ReadersDialog open={detailOpen} onClose={() => setDetailOpen(false)} messageId={messageId} message={message} conversation={conversation} />}
    </>;
  }

  const label = allRead ? t('MessagingReadTicks.ALL_READ') : t('MessagingReadTicks.SENT');
  const StatusIcon = allRead ? DoneAllOutlinedIcon : DoneOutlinedIcon;
  // `titleAccess`: without it MUI hides the icon from screen readers.
  return <StatusIcon titleAccess={label} aria-label={label} sx={{ color: allRead ? READ_COLOR : SENT_COLOR }} />;
}
