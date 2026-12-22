import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, FormControl, InputLabel, LinearProgress, List, ListItem, ListItemIcon, ListItemText,
  MenuItem, Select, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import { useTranslation } from 'react-i18next';
import { sendAdminInvite } from '../auth/authApi';
import { looksLikeEmail, parseEmailsFromCsv, splitAddresses } from '../auth/inviteAddresses';
import { resolveErrorText } from '../utils/resolveErrorText';
import { AccessCodes } from './AccessCodes';
import { SignupQr } from './SignupQr';
import { PeopleSidePanel } from './PeopleSidePanel';

const optionOf = (option) => (typeof option === 'object' ? option : { value: option, label: option });

/**
 * Inviting at the side: one or several addresses (comma, semicolon or line break) or a CSV file; the button says how
 * many go out. The result stands per address and addresses that failed stay in the field for a second try.
 *
 * `inviteFn(email, values)` is the app's own way of sending (default: the server's invitation); `fields` are the
 * app's own choices made once for the whole batch, `{ key, label, options: [string | { value, label }], required?,
 * defaultValue? }`, handed to `inviteFn` as `values`. `onInvited(results)` follows a send with at least one success.
 */
export function InvitePanel({
  open, onClose, onInvited, inviteFn, fields = [], allowEmail = true, allowAccessCode = false,
  allowQr = false, expiryDays, registrationContext, defaultQrMaxRedemptions, initialWay = 'email',
}) {
  const { t, i18n } = useTranslation();
  const initialValues = () => Object.fromEntries(fields.map((field) => [field.key, field.defaultValue ?? '']));
  const [selectedWay, setSelectedWay] = useState(initialWay);
  const ways = [['email', 'EMAIL_WAY', allowEmail], ['code', 'CODE_WAY', allowAccessCode], ['qr', 'QR_WAY', allowQr]]
    .filter(([, , allowed]) => allowed);
  const way = ways.some(([id]) => id === selectedWay) ? selectedWay : ways[0]?.[0];
  // The QR view creates a code when it mounts, so once opened it stays mounted until the panel closes.
  const [qrOpened, setQrOpened] = useState(false);
  const [text, setText] = useState('');
  const [values, setValues] = useState(initialValues);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(0);
  const [results, setResults] = useState([]);
  const [fileError, setFileError] = useState('');
  const sendingRef = useRef(false);
  const addressField = useRef(null);
  const fileInput = useRef(null);
  const fileRead = useRef(0);
  const sentAddresses = useRef(new Set());

  useLayoutEffect(() => {
    if (open) return () => { fileRead.current += 1; };
    setSelectedWay(initialWay);
    setQrOpened(false);
    sentAddresses.current.clear();
    setText('');
    setValues(initialValues());
    setResults([]);
    setFileError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open && way === 'qr') setQrOpened(true);
  }, [open, way]);

  const addresses = useMemo(() => splitAddresses(text), [text]);
  const valid = addresses.filter(looksLikeEmail);
  const missingField = fields.some((field) => field.required && !values[field.key]);
  const canSend = !sending && !missingField;

  const send = async () => {
    if (sendingRef.current || !canSend) return;
    // Nothing typed yet: lead to the field. Text that is no address is reported per entry below.
    if (addresses.length === 0) {
      addressField.current?.focus();
      return;
    }
    sendingRef.current = true;
    fileRead.current += 1;
    setSending(true);
    setDone(0);
    setResults([]);
    setFileError('');
    const outcome = addresses.filter((address) => !looksLikeEmail(address))
      .map((email) => ({ email, ok: false, message: t('PeopleAdmin.NOT_AN_ADDRESS') }));
    try {
      for (const email of valid) {
        try {
          const response = await (inviteFn ? inviteFn(email, values) : sendAdminInvite(email));
          sentAddresses.current.add(email);
          outcome.push({ email, ok: true, message: response?.detail || t('Auth.INVITE_SENT_SUCCESS') });
        } catch (err) {
          outcome.push({ email, ok: false, message: resolveErrorText(i18n, err, 'Auth.INVITE_FAILED') });
        }
        setDone((count) => count + 1);
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
    setResults(outcome);
    // What did not go out stays for a second try.
    setText(outcome.filter((item) => !item.ok).map((item) => item.email).join('\n'));
    if (outcome.some((item) => item.ok)) onInvited?.(outcome);
  };

  const readFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !open || sendingRef.current) return;
    const read = fileRead.current;
    setFileError('');
    try {
      const content = await file.text();
      if (read !== fileRead.current) return;
      const found = splitAddresses(parseEmailsFromCsv(content).join('\n'));
      if (found.length === 0) {
        setFileError(t('Account.BULK_INVITE_NO_EMAILS'));
        return;
      }
      const unsent = found.filter((email) => !sentAddresses.current.has(email));
      if (unsent.length === 0) {
        setFileError(t('PeopleAdmin.ALREADY_INVITED'));
        return;
      }
      setResults([]);
      setText((current) => Array.from(new Set([...splitAddresses(current), ...unsent])).join('\n'));
    } catch {
      if (read === fileRead.current) setFileError(t('Account.BULK_INVITE_PARSE_FAILED'));
    }
  };

  const sentCount = results.filter((item) => item.ok).length;
  const actions = (
    <>
      <Button variant="contained" onClick={send} disabled={!canSend}>
        {sending
          ? <CircularProgress size={22} color="inherit" aria-label={t('PeopleAdmin.SENDING')} />
          : t(valid.length > 1 ? 'PeopleAdmin.SEND_MANY' : 'PeopleAdmin.SEND_ONE', { count: valid.length })}
      </Button>
      <Button onClick={onClose} disabled={sending}>{results.length ? t('PeopleAdmin.CLOSE') : t('Common.CANCEL')}</Button>
    </>
  );

  return (
    <PeopleSidePanel open={open} onClose={sending ? undefined : onClose} title={t('PeopleAdmin.INVITE_TITLE')} actions={way === 'email' ? actions : undefined}>
      <Stack spacing={2}>
        {ways.length > 1 && <ToggleButtonGroup exclusive fullWidth size="small" value={way} disabled={sending}
          aria-label={t('PeopleAdmin.INVITE_TITLE')} onChange={(_, value) => { if (value) setSelectedWay(value); }}>
          {ways.map(([id, label]) => <ToggleButton key={id} value={id}>{t('Rules.' + label)}</ToggleButton>)}
        </ToggleButtonGroup>}
        {open && way === 'code' && <AccessCodes />}
        {open && allowQr && (way === 'qr' || qrOpened) && <Box hidden={way !== 'qr'}>
          <SignupQr expiryDays={expiryDays} registrationContext={registrationContext} defaultMaxRedemptions={defaultQrMaxRedemptions} />
        </Box>}
        {!way && <Alert severity="info">{t('Rules.NO_INVITE_WAYS')}</Alert>}
        {way === 'email' && <>
        {fields.map((field) => (
          <FormControl key={field.key} size="small" fullWidth disabled={sending} required={Boolean(field.required)}>
            <InputLabel id={`invite-field-${field.key}`}>{field.label}</InputLabel>
            <Select
              labelId={`invite-field-${field.key}`}
              label={field.label}
              value={values[field.key] ?? ''}
              onChange={(event) => setValues((previous) => ({ ...previous, [field.key]: event.target.value }))}
            >
              {field.options.map(optionOf).map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
            </Select>
          </FormControl>
        ))}
        <TextField
          inputRef={addressField}
          label={t('PeopleAdmin.ADDRESSES_LABEL')}
          helperText={t('PeopleAdmin.ADDRESSES_HINT')}
          value={text}
          onChange={(event) => setText(event.target.value)}
          multiline
          minRows={4}
          fullWidth
          disabled={sending}
        />
        <Box>
          <Button variant="outlined" size="small" onClick={() => fileInput.current?.click()} startIcon={<FileUploadOutlinedIcon />} disabled={sending}>
            {t('PeopleAdmin.LOAD_CSV')}
          </Button>
          <input ref={fileInput} type="file" accept=".csv,text/csv" hidden onChange={readFile} />
        </Box>
        {fileError && <Alert severity="error">{fileError}</Alert>}

        {sending && (
          <Box>
            <LinearProgress
              variant="determinate"
              value={valid.length ? Math.round((done / valid.length) * 100) : 0}
              aria-label={t('PeopleAdmin.SEND_PROGRESS')}
            />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {t('PeopleAdmin.PROGRESS', { done, total: valid.length })}
            </Typography>
          </Box>
        )}

        {results.length > 0 && (
          <Box role="status">
            <Typography fontWeight={600}>{t('PeopleAdmin.RESULT_SUMMARY', { ok: sentCount, total: results.length })}</Typography>
            <List dense disablePadding>
              {results.map((item) => (
                <ListItem key={item.email} disableGutters>
                  <ListItemIcon sx={{ minWidth: 32 }}>
                    {item.ok ? <CheckCircleOutlineIcon color="success" fontSize="small" /> : <ErrorOutlineIcon color="error" fontSize="small" />}
                  </ListItemIcon>
                  <ListItemText primary={item.email} secondary={item.message} slotProps={{ primary: { sx: { overflowWrap: 'anywhere' } } }} />
                </ListItem>
              ))}
            </List>
          </Box>
        )}
        </>}
      </Stack>
    </PeopleSidePanel>
  );
}
