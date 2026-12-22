import React, { useContext, useState } from 'react';
import { Alert, Box, Button, Stack, TextField } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { AuthContext } from '../auth/AuthContext';
import { updateUserProfile } from '../auth/authApi';
import { accountErrorText } from './accountErrorText';
import { accountIdentity } from './accountState';

function NameForm() {
  const { t, i18n } = useTranslation();
  const { user, login } = useContext(AuthContext);
  // Only what the person edited; untouched fields follow the account.
  const [draft, setDraft] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);

  const firstName = draft.firstName ?? user.first_name ?? '';
  const lastName = draft.lastName ?? user.last_name ?? '';

  const edit = (field) => (event) => {
    const { value } = event.target;
    setSaved(false);
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const updated = await updateUserProfile({ first_name: firstName, last_name: lastName });
      login(updated);
      setDraft({});
      setSaved(true);
    } catch (err) {
      setError(accountErrorText(i18n, err, 'MyAccount.NAME_SAVE_FAILED', 'Auth.PROFILE_UPDATE_FAILED'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box component="form" onSubmit={submit} noValidate>
      <Stack spacing={2} alignItems="flex-start">
        {error && <Alert severity="error">{error}</Alert>}
        <Box sx={{ display: 'grid', gap: 2, alignSelf: 'stretch', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
          <TextField
            label={t('MyAccount.FIRST_NAME')}
            value={firstName}
            onChange={edit('firstName')}
            disabled={saving}
            autoComplete="given-name"
            fullWidth
          />
          <TextField
            label={t('MyAccount.LAST_NAME')}
            value={lastName}
            onChange={edit('lastName')}
            disabled={saving}
            autoComplete="family-name"
            fullWidth
          />
        </Box>
        <Button type="submit" variant="contained" disabled={saving}>{t('MyAccount.SAVE')}</Button>
        {saved && <Alert severity="success" role="status">{t('MyAccount.SAVED')}</Alert>}
      </Stack>
    </Box>
  );
}

/** First and last name of the signed-in person. */
export function AccountNameSettings() {
  const { user } = useContext(AuthContext);
  if (!user) return null;
  return <NameForm key={accountIdentity(user)} />;
}
