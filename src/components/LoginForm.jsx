import React, { useState, useEffect } from 'react';
import { Box, TextField, Button, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';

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
    <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
      <Button type="button" size="small" onClick={onForgotPassword} disabled={disabled}>
        {t('Auth.LOGIN_FORGOT_PASSWORD_BUTTON')}
      </Button>
    </Box>
  );

  return (
    <Stack spacing={1}>
      {onSubmit ? (
        <Box component="form" onSubmit={handleSubmit}>
          <Stack spacing={2}>
            <TextField
              label={t('Auth.EMAIL_LABEL')}
              name="email"
              type="email"
              autoComplete="username"
              required
              fullWidth
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              disabled={disabled}
              error={invalid}
              slotProps={{ htmlInput: describedBy }}
            />

            <Box>
              {forgotPassword}
              <PasswordField
                label={t('Auth.LOGIN_PASSWORD_LABEL')}
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={setPassword}
                disabled={disabled}
                error={invalid}
                htmlInput={describedBy}
              />
            </Box>

            <Button type="submit" variant="contained" fullWidth disabled={disabled}>
              {t('Auth.PAGE_LOGIN_TITLE')}
            </Button>
          </Stack>
        </Box>
      ) : forgotPassword}

      <SignInProviders
        providers={socialProviders}
        onProvider={onSocialLogin}
        onPasskey={onPasskeyLogin}
        disabled={disabled}
      />
    </Stack>
  );
}
