import React, { useContext, useState } from 'react';
import { Alert, Box, Button, IconButton, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { useTranslation } from 'react-i18next';

import { AuthContext } from '../auth/AuthContext';
import { changePassword } from '../auth/authApi';
import { accountErrorText } from './accountErrorText';
import { accountIdentity, accountOffers } from './accountState';

// Read out, not shown: the icon and the colour say it on screen.
const SCREEN_READER_ONLY_SX = {
  position: 'absolute', width: '1px', height: '1px', m: '-1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap',
};

function PasswordField({ label, value, onChange, autoComplete, disabled }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      label={label}
      type={visible ? 'text' : 'password'}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      autoComplete={autoComplete}
      disabled={disabled}
      fullWidth
      slotProps={{
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                edge="end"
                aria-label={`${visible ? t('MyAccount.PASSWORD_HIDE') : t('MyAccount.PASSWORD_SHOW')}: ${label}`}
                onClick={() => setVisible((current) => !current)}
              >
                {visible ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

function PasswordForm() {
  const { t, i18n } = useTranslation();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);

  // Hints only: the server validates, and an app may configure other rules.
  const rules = [
    ['MyAccount.PASSWORD_RULE_LENGTH', next.length >= 8],
    ['MyAccount.PASSWORD_RULE_DIGITS', next.length > 0 && !/^\d+$/.test(next)],
  ];

  const submit = async (event) => {
    event.preventDefault();
    setSaved(false);
    setError(null);
    if (!current) {
      setError(t('MyAccount.PASSWORD_CURRENT_MISSING'));
      return;
    }
    setSaving(true);
    try {
      await changePassword(current, next);
      setCurrent('');
      setNext('');
      setSaved(true);
    } catch (err) {
      setError(accountErrorText(i18n, err, 'MyAccount.PASSWORD_CHANGE_FAILED', 'Auth.PASSWORD_CHANGE_FAILED'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box component="form" onSubmit={submit} noValidate>
      <Stack spacing={2} alignItems="stretch">
        {error && <Alert severity="error">{error}</Alert>}
        <PasswordField label={t('MyAccount.PASSWORD_CURRENT')} value={current} onChange={setCurrent} autoComplete="current-password" disabled={saving} />
        <Box>
          <PasswordField label={t('MyAccount.PASSWORD_NEW')} value={next} onChange={setNext} autoComplete="new-password" disabled={saving} />
          <Box component="ul" sx={{ m: 0, mt: 1, p: 0, listStyle: 'none' }}>
            {rules.map(([key, met]) => (
              <Box component="li" key={key} data-met={met} sx={{ position: 'relative', display: 'flex',alignItems: 'center', gap: 1, color: met ? 'success.main' : 'text.secondary' }}>
                {met ? <CheckIcon fontSize="small" /> : <FiberManualRecordIcon sx={{ fontSize: 8, mx: 0.75 }} />}
                <Typography variant="body2" component="span">{t(key)}</Typography>
                <Box component="span" sx={SCREEN_READER_ONLY_SX}>
                  {`: ${t(met ? 'MyAccount.PASSWORD_RULE_MET' : 'MyAccount.PASSWORD_RULE_UNMET')}`}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
        <Box>
          <Button type="submit" variant="contained" disabled={saving}>{t('MyAccount.SAVE')}</Button>
        </Box>
        {saved && <Alert severity="success" role="status">{t('MyAccount.PASSWORD_CHANGED')}</Alert>}
      </Stack>
    </Box>
  );
}

/** Changing the password. Renders nothing when the app does not offer it. */
export function AccountPasswordSettings() {
  const { user, authMethods } = useContext(AuthContext);
  if (!user || !accountOffers(authMethods).password) return null;
  return <PasswordForm key={accountIdentity(user)} />;
}
