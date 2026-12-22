import React, { useRef, useState } from 'react';
import {
  Alert, Button, CircularProgress, Dialog, DialogActions, DialogTitle, IconButton, List, ListItem,
  ListItemText, Paper, Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useTranslation } from 'react-i18next';
import { createAccessCode, deleteAccessCode, fetchAccessCodes } from '../auth/authApi';
import { resolveErrorText } from '../utils/resolveErrorText';
import { useAdminData } from './useAdminData';

export const ACCESS_CODE_CREATE_SX = { flexShrink: 0 };

function generateCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (value) => alphabet[value % alphabet.length]).join('');
}

export function AccessCodes({ source } = {}) {
  const { t, i18n } = useTranslation();
  const local = useAdminData(fetchAccessCodes, !source);
  const list = source || local;
  const [draft, setDraft] = useState('');
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const pending = useRef(false);

  const mutate = async (code) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    try {
      if (code) {
        await deleteAccessCode(code.id);
      } else {
        await createAccessCode(draft.trim() || generateCode());
        setDraft('');
      }
      list.reload();
    } catch (error) {
      setNotice({ severity: 'error', text: resolveErrorText(i18n, error, code ? 'Auth.ACCESS_CODE_DELETE_FAILED' : 'Auth.ACCESS_CODE_SAVE_FAILED') });
    } finally {
      setSelected(null);
      pending.current = false;
      setBusy(false);
    }
  };

  const copy = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setNotice({ severity: 'success', text: t('Rules.CODE_COPIED') });
    } catch {
      setNotice({ severity: 'error', text: t('Rules.COPY_FAILED') });
    }
  };

  return <Stack spacing={2}>
    {list.loading && <CircularProgress size={24} aria-label={t('PeopleAdmin.LOADING')} />}
    {list.error && <Alert severity="error" action={<Button onClick={list.reload}>{t('PeopleAdmin.RETRY')}</Button>}>
      {resolveErrorText(i18n, list.error, 'Auth.ACCESS_CODE_LIST_FAILED')}
    </Alert>}
    {notice && <Alert severity={notice.severity}>{notice.text}</Alert>}
    {list.data && <Paper variant="outlined">
      {list.data.length === 0 ? <Typography sx={{ p: 2 }}>{t('Rules.NO_CODES')}</Typography> : <List disablePadding>
        {list.data.map((code, index) => <ListItem key={code.id} divider={index < list.data.length - 1}>
          <ListItemText primary={code.code} sx={{ overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' }} />
          <Tooltip title={t('Rules.COPY_CODE', { code: code.code })}>
            <IconButton onClick={() => copy(code.code)}><ContentCopyIcon fontSize="small" /></IconButton>
          </Tooltip>
          <Tooltip title={t('Rules.DELETE_CODE', { code: code.code })}>
            <IconButton onClick={() => setSelected(code)}><DeleteOutlineIcon fontSize="small" /></IconButton>
          </Tooltip>
        </ListItem>)}
      </List>}
    </Paper>}
    <Stack component="form" direction={{ xs: 'column', sm: 'row' }} spacing={1} onSubmit={(event) => { event.preventDefault(); mutate(null); }}>
      <TextField fullWidth size="small" label={t('Rules.OWN_CODE')} placeholder={t('Rules.CODE_PLACEHOLDER')} slotProps={{ inputLabel: { shrink: true } }} value={draft} onChange={(event) => setDraft(event.target.value)} disabled={busy} />
      <Button type="submit" variant="contained" sx={ACCESS_CODE_CREATE_SX} disabled={busy || list.loading}>{t('Rules.CREATE_CODE')}</Button>
    </Stack>
    <Dialog open={Boolean(selected)} onClose={busy ? undefined : () => setSelected(null)}>
      <DialogTitle>{t('Rules.CONFIRM_DELETE', { code: selected?.code })}</DialogTitle>
      <DialogActions>
        <Button onClick={() => setSelected(null)} disabled={busy}>{t('Common.CANCEL')}</Button>
        <Button color="error" onClick={() => mutate(selected)} disabled={busy || !selected}>{t('Common.DELETE')}</Button>
      </DialogActions>
    </Dialog>
  </Stack>;
}

