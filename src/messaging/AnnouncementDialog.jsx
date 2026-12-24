import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { newRequestId } from './composerSend';
import { extractApiErrorMessage, useMessaging } from './MessagingProvider';

/**
 * The window for a new announcement: Titel and Text. Title and text are both needed on a
 * server that has announcements as cards; each missing one is named at once. On an older
 * server (`textRequired` false) only the title is needed, as before.
 *
 * The box for the mail shows only where `announcement-mail` offers it, with the number of
 * people; its first state is `default`. `send_mail` is sent only for a ticked, offered box.
 * The window belongs to one chat: the host mounts it with the chat as `key`.
 */
export function AnnouncementDialog({ open, onClose, onExited, conversationId, linkTarget, textRequired, mailKnown }) {
  const { t } = useTranslation();
  const { api, sendMessage } = useMessaging();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [mail, setMail] = useState(null);
  const [sendMail, setSendMail] = useState(false);
  const requestRef = useRef(null);
  // What the person chose; kept with title and text until the announcement is sent.
  const mailChoiceRef = useRef(null);

  useEffect(() => {
    if (!open || !mailKnown || typeof api?.getAnnouncementMail !== 'function') return undefined;
    let current = true;
    setMail(null);
    Promise.resolve(api.getAnnouncementMail(conversationId))
      .then((offer) => { if (current && offer?.offered) { setMail(offer); setSendMail(mailChoiceRef.current ?? Boolean(offer.default)); } })
      .catch(() => {});
    return () => { current = false; };
  }, [open, mailKnown, conversationId, api]);

  const titleMissing = !title.trim();
  const textMissing = textRequired && !text.trim();
  const submit = async () => {
    setAttempted(true);
    if (titleMissing || textMissing) return;
    setSending(true); setError(null);
    const content = {
      kind: 'announcement',
      title: title.trim(),
      body: text.trim() || undefined,
      link_target: linkTarget || undefined,
      ...(mail?.offered && sendMail ? { send_mail: true } : {}),
    };
    // The same content (and mail box) keeps its request id until a send succeeded: when the
    // server stored the announcement but the answer was lost, a second try is the same
    // announcement and mails nobody twice.
    const signature = JSON.stringify(content);
    if (requestRef.current?.signature !== signature) requestRef.current = { signature, id: newRequestId() };
    const requestId = requestRef.current.id;
    try {
      await sendMessage(conversationId, { ...content, client_request_id: requestId }, { clientRequestId: requestId });
      requestRef.current = null;
      mailChoiceRef.current = null;
      setTitle(''); setText(''); setAttempted(false);
      onClose();
    } catch (sendError) {
      setError(t('MessagingAnnouncement.ERROR', { message: extractApiErrorMessage(sendError) }));
    } finally { setSending(false); }
  };

  return (
    <Dialog open={open} onClose={() => !sending && onClose()} fullWidth maxWidth="sm" disableRestoreFocus slotProps={{ transition: { onExited } }} aria-labelledby="messaging-announcement-title">
      <DialogTitle id="messaging-announcement-title">{t('MessagingAnnouncement.CREATE')}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          {error && <Alert severity="error" role="alert">{error}</Alert>}
          <TextField label={t('MessagingAnnouncement.TITLE')} value={title} onChange={(event) => setTitle(event.target.value)} required autoFocus
            error={attempted && titleMissing} helperText={attempted && titleMissing ? t('MessagingAnnouncement.TITLE_MISSING') : undefined} />
          <TextField label={t('MessagingAnnouncement.BODY')} value={text} onChange={(event) => setText(event.target.value)} multiline minRows={3} required={Boolean(textRequired)}
            error={attempted && textMissing} helperText={attempted && textMissing ? t('MessagingAnnouncement.BODY_MISSING') : undefined} />
          {mail?.offered && <FormControlLabel
            control={<Checkbox checked={sendMail} onChange={(event) => { mailChoiceRef.current = event.target.checked; setSendMail(event.target.checked); }} />}
            label={t('MessagingAnnouncement.MAIL', { count: mail.recipient_count ?? 0 })} />}
          {textRequired && <Typography variant="body2" color="text.secondary">{t('MessagingAnnouncement.PINNED_NOTE')}</Typography>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button type="button" onClick={onClose} disabled={sending}>{t('MessagingAnnouncement.CANCEL')}</Button>
        <Button type="button" variant="contained" onClick={submit} disabled={sending}>{t('MessagingAnnouncement.SEND')}</Button>
      </DialogActions>
    </Dialog>
  );
}
