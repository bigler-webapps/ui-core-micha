import React, { useRef, useState } from 'react';
import { Alert, Autocomplete, Box, Button, CircularProgress, IconButton, List, ListItem, ListItemText, Paper, Stack, TextField, Tooltip, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useTranslation } from 'react-i18next';
import { fetchUsersList, updateUserSupportStatus } from '../auth/authApi';
import { resolveErrorText } from '../utils/resolveErrorText';
import { personLabel } from './peopleModel';
import { useAdminData } from './useAdminData';

export function SupportHelpers({ source } = {}) {
  const { t, i18n } = useTranslation();
  const local = useAdminData(fetchUsersList, !source);
  const users = source || local;
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const people = users.data?.results ?? users.data ?? [];
  const helpers = people.filter((person) => person.is_support_agent);
  const candidates = people.filter((person) => !person.is_support_agent);

  const change = async (person, enabled) => {
    if (locked.current) return;
    locked.current = true;
    setSaving(true);
    setError('');
    try {
      await updateUserSupportStatus(person.id, enabled);
      setSelected(null);
      users.reload();
    } catch (err) {
      setError(resolveErrorText(i18n, err, 'Auth.USER_SUPPORT_UPDATE_FAILED'));
    } finally {
      locked.current = false;
      setSaving(false);
    }
  };
  return <Stack component="section" spacing={1}>
    <Typography component="h2" variant="h6">{t('Rules.HELPERS')}</Typography>
    <Paper variant="outlined">
      {users.loading && <CircularProgress size={24} sx={{ m: 2 }} aria-label={t('PeopleAdmin.LOADING')} />}
      {users.error && <Alert severity="error" action={<Button onClick={users.reload}>{t('PeopleAdmin.RETRY')}</Button>}>
        {resolveErrorText(i18n, users.error, 'Auth.USER_LIST_FAILED')}
      </Alert>}
      {error && <Alert severity="error">{error}</Alert>}
      {users.data && <>
        {helpers.length ? <List disablePadding>
          {helpers.map((person) => <ListItem key={person.id} divider>
            <ListItemText primary={personLabel(person)} sx={{ overflowWrap: 'anywhere' }} />
            <Tooltip title={t('Rules.REMOVE_HELPER', { name: personLabel(person) })}><span>
              <IconButton aria-label={t('Rules.REMOVE_HELPER', { name: personLabel(person) })} disabled={saving} onClick={() => change(person, false)}><CloseIcon fontSize="small" /></IconButton>
            </span></Tooltip>
          </ListItem>)}
        </List> : <Typography sx={{ px: 2, pt: 1 }}>{t('Rules.NO_HELPERS')}</Typography>}
        <Stack direction="row" spacing={1} sx={{ p: 2 }}>
          <Autocomplete fullWidth size="small" options={candidates} value={selected} disabled={saving}
            onChange={(_, value) => setSelected(value)} isOptionEqualToValue={(a, b) => a.id === b.id}
            noOptionsText={t('Rules.NO_MATCHES')} openText={t('Rules.OPEN_LIST')} closeText={t('Rules.CLOSE_LIST')} clearText={t('Rules.CLEAR_CHOICE')}
            getOptionLabel={personLabel} filterOptions={(options, { inputValue }) => options.filter((person) =>
              [personLabel(person), person.email].some((value) => value?.toLocaleLowerCase().includes(inputValue.trim().toLocaleLowerCase())))}
            renderOption={({ key: _labelKey, ...optionProps }, person) => <li {...optionProps} key={person.id}>
              <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                <Typography>{personLabel(person)}</Typography>
                <Typography variant="body2" color="text.secondary">{person.email}</Typography>
              </Box>
            </li>}
            renderInput={(params) => <TextField {...params} label={t('Rules.ADD_PERSON')} />} />
          {selected && <Button variant="outlined" onClick={() => change(selected, true)} disabled={saving}>{t('Rules.ADD')}</Button>}
        </Stack>
      </>}
    </Paper>
  </Stack>;
}

