import React, { useContext, useState } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { AuthContext } from '../auth/AuthContext';
import { changePassword } from '../auth/authApi';
import { PasswordField, PasswordRules } from '../components/passwordFields';
import { accountErrorText } from './accountErrorText';
import { accountIdentity, accountOffers } from './accountState';

/**
 * `hasPassword` false: the account was opened with Google and has none yet, so there is no current one to
 * ask for. `onSaved` reads the user again; the form then turns into the one for changing it.
 */
function PasswordForm({ hasPassword: accountHasPassword, onSaved }) {
  const { t, i18n } = useTranslation();
  // A first password saved here counts at once, also where the user cannot be read again.
  const [firstSaved, setFirstSaved] = useState(false);
  const hasPassword = accountHasPassword || firstSaved;
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedKey, setSavedKey] = useState(null);
  const [error, setError] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    setSavedKey(null);
    setError(null);
    if (hasPassword && !current) {
      setError(t('MyAccount.PASSWORD_CURRENT_MISSING'));
      return;
    }
    setSaving(true);
    try {
      await changePassword(hasPassword ? current : undefined, next);
      setCurrent('');
      setNext('');
      setSavedKey(hasPassword ? 'MyAccount.PASSWORD_CHANGED' : 'MyAccount.PASSWORD_SAVED');
    } catch (err) {
      setError(accountErrorText(i18n, err, 'MyAccount.PASSWORD_CHANGE_FAILED', 'Auth.PASSWORD_CHANGE_FAILED'));
      setSaving(false);
      return;
    }
    if (!hasPassword) {
      setFirstSaved(true);
      try {
        await onSaved?.();
      } catch {
        // Saved all the same; only what the page says about the account stays older.
      }
    }
    setSaving(false);
  };

  return (
    <Box component="form" onSubmit={submit} noValidate>
      <Stack spacing={2} alignItems="stretch">
        {!hasPassword && <Typography color="text.secondary">{t('MyAccount.PASSWORD_GOOGLE_ONLY')}</Typography>}
        {error && <Alert severity="error">{error}</Alert>}
        {hasPassword && (
          <PasswordField label={t('MyAccount.PASSWORD_CURRENT')} value={current} onChange={setCurrent} autoComplete="current-password" disabled={saving} />
        )}
        <Box>
          <PasswordField label={t('MyAccount.PASSWORD_NEW')} value={next} onChange={setNext} autoComplete="new-password" disabled={saving} />
          <PasswordRules password={next} />
        </Box>
        <Box>
          <Button type="submit" variant="contained" disabled={saving}>{t('MyAccount.SAVE')}</Button>
        </Box>
        {savedKey && <Alert severity="success" role="status">{t(savedKey)}</Alert>}
      </Stack>
    </Box>
  );
}

/** Setting or changing the password. Renders nothing when the app does not offer it. */
export function AccountPasswordSettings() {
  const { user, authMethods, refreshUser } = useContext(AuthContext);
  if (!user || !accountOffers(authMethods).password) return null;
  return (
    <PasswordForm
      key={accountIdentity(user)}
      hasPassword={user.has_password !== false}
      onSaved={refreshUser}
    />
  );
}
