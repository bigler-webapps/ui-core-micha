import React, { useState, useEffect } from 'react';
import { Box, Button, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { AboveLabelField } from './AboveLabelField';
import { PasswordField } from './passwordFields';
import { SignInProviders } from './SignInProviders';

export function LoginForm({
  onSubmit,
  onForgotPassword,
  onSocialLogin,
  socialProviders,
  onPasskeyLogin,
  invalid = false,       // The last attempt refused address and password.
  errorId,               // The message saying so.
  disabled = false,
  initialIdentifier = '',
}) {
  const { t } = useTranslation();

  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [password, setPassword] = useState('');

  // Keep identifier in sync if initialIdentifier changes (e.g. recovery link)
  useEffect(() => {
    setIdentifier(initialIdentifier);
  }, [initialIdentifier]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!onSubmit) return;
    onSubmit({ identifier, password });
  };

  const describedBy = invalid ? { 'aria-describedby': errorId } : undefined;

  const forgotPassword = onForgotPassword && (
    <Button type="button" size="small" onClick={onForgotPassword} disabled={disabled}>
      {t('Auth.LOGIN_FORGOT_PASSWORD_BUTTON')}
    </Button>
  );

  const providers = (
    <SignInProviders
      providers={socialProviders}
      onProvider={onSocialLogin}
      onPasskey={onPasskeyLogin}
      disabled={disabled}
    />
  );

  // Prototype: inside the card every group is 16 px apart, also "Anmelden" and the row of providers.
  if (!onSubmit) {
    return (
      <Stack spacing={2}>
        {forgotPassword && <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>{forgotPassword}</Box>}
        {providers}
      </Stack>
    );
  }

  return (
    <Box component="form" onSubmit={handleSubmit}>
      <Stack spacing={2}>
        <AboveLabelField
          label={t('Auth.EMAIL_LABEL')}
          name="email"
          type="email"
          autoComplete="username"
          required
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          disabled={disabled}
          error={invalid}
          slotProps={{ htmlInput: describedBy }}
        />

        <PasswordField
          label={t('Auth.LOGIN_PASSWORD_LABEL')}
          labelAction={forgotPassword}
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={setPassword}
          disabled={disabled}
          error={invalid}
          htmlInput={describedBy}
        />

        <Button type="submit" variant="contained" fullWidth disabled={disabled}>
          {t('Auth.PAGE_LOGIN_TITLE')}
        </Button>
        {providers}
      </Stack>
    </Box>
  );
}
