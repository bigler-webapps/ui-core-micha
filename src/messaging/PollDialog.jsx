import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { newRequestId } from './composerSend';
import { extractApiErrorMessage, useMessaging } from './MessagingProvider';

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 10;

/**
 * The window for a new poll: a question and two to ten answers, optionally several
 * answers per person. Says what is missing; a failure is said and the input stays.
 * The window belongs to one chat: the host mounts it with the chat as `key`. One request id
 * serves every attempt with the same content until a send succeeded, so an answer that was
 * lost on the way never makes a second poll.
 */
export function PollDialog({ open, onClose, onExited, conversationId }) {
  const { t } = useTranslation();
  const { createConversationPoll } = useMessaging();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const requestRef = useRef(null);
  const optionFieldsRef = useRef([]);
  const focusAfterRemoveRef = useRef(null);

  const filled = options.map((option) => option.trim()).filter(Boolean);
  const questionMissing = !question.trim();
  const optionsMissing = filled.length < MIN_OPTIONS;
  const setOption = (index, value) => setOptions((current) => current.map((option, optionIndex) => (optionIndex === index ? value : option)));
  const removeOption = (index) => {
    focusAfterRemoveRef.current = Math.max(0, index - 1);
    setOptions((current) => current.filter((_, optionIndex) => optionIndex !== index));
  };
  // The removed answer's button is gone: focus goes to the answer field before it.
  useEffect(() => {
    if (focusAfterRemoveRef.current == null) return;
    optionFieldsRef.current[focusAfterRemoveRef.current]?.focus();
    focusAfterRemoveRef.current = null;
  }, [options]);

  const submit = async () => {
    setAttempted(true);
    if (questionMissing || optionsMissing) return;
    setSending(true); setError(null);
    const payload = { question: question.trim(), options: filled, allow_multiple: allowMultiple };
    const signature = JSON.stringify(payload);
    if (requestRef.current?.signature !== signature) requestRef.current = { signature, id: newRequestId() };
    try {
      await createConversationPoll(conversationId, payload, { clientRequestId: requestRef.current.id });
      requestRef.current = null;
      setQuestion(''); setOptions(['', '']); setAllowMultiple(false); setAttempted(false);
      onClose();
    } catch (createError) {
      setError(t('MessagingPoll.CREATE_ERROR', { message: extractApiErrorMessage(createError) }));
    } finally { setSending(false); }
  };

  return (
    <Dialog open={open} onClose={() => !sending && onClose()} fullWidth maxWidth="sm" disableRestoreFocus slotProps={{ transition: { onExited } }} aria-labelledby="messaging-poll-title">
      <DialogTitle id="messaging-poll-title">{t('MessagingPoll.CREATE')}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          {error && <Alert severity="error" role="alert">{error}</Alert>}
          <TextField label={t('MessagingPoll.QUESTION')} value={question} onChange={(event) => setQuestion(event.target.value)} autoFocus required
            error={attempted && questionMissing} helperText={attempted && questionMissing ? t('MessagingPoll.QUESTION_MISSING') : undefined} />
          {options.map((option, index) => (
            <TextField key={index} inputRef={(node) => { optionFieldsRef.current[index] = node; }} label={t('MessagingPoll.OPTION', { count: index + 1 })} value={option} onChange={(event) => setOption(index, event.target.value)}
              slotProps={{ input: options.length > MIN_OPTIONS ? { endAdornment: <InputAdornment position="end"><IconButton type="button" size="small" edge="end" aria-label={t('MessagingPoll.REMOVE_OPTION', { count: index + 1 })} onClick={() => removeOption(index)}><CloseIcon fontSize="small" /></IconButton></InputAdornment> } : {} }} />
          ))}
          {attempted && optionsMissing && <Typography variant="body2" color="error" role="alert">{t('MessagingPoll.OPTIONS_MISSING')}</Typography>}
          <Stack direction="row">
            <Button type="button" startIcon={<AddIcon />} aria-label={t('MessagingPoll.ADD_OPTION_LABEL')} disabled={options.length >= MAX_OPTIONS} onClick={() => setOptions((current) => [...current, ''])}>{t('MessagingPoll.ADD_OPTION')}</Button>
          </Stack>
          <FormControlLabel control={<Checkbox checked={allowMultiple} onChange={(event) => setAllowMultiple(event.target.checked)} />} label={t('MessagingPoll.ALLOW_MULTIPLE')} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button type="button" onClick={onClose} disabled={sending}>{t('MessagingPoll.CANCEL')}</Button>
        <Button type="button" variant="contained" onClick={submit} disabled={sending}>{t('MessagingPoll.SEND')}</Button>
      </DialogActions>
    </Dialog>
  );
}
