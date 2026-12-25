// src/auth/components/PasswordSetForm.jsx
import React, { useState } from 'react';
import { Box, Button, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { PasswordField, PasswordRules } from './passwordFields';

/**
 * Choosing a new password: one field that can be shown, with its conditions beneath.
 * Caller passes onSubmit(newPassword) and handles redirect / API call.
 * `passwordRulesHint` replaces the listed conditions of an app with other rules.
 */
export function PasswordSetForm({
  onSubmit,
  submitting = false,
  passwordRulesHint,
  minPasswordLength = 8,
  allowNumericPassword = false,
  label,
  submitLabel,
}) {
  const { t } = useTranslation();

  const [password, setPassword] = useState('');
  const [localErrorKey, setLocalErrorKey] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    setLocalErrorKey(null);

    if (!password) {
      setLocalErrorKey('Auth.PASSWORD_SET_LOCAL_REQUIRED');
      return;
    }

    if (minPasswordLength > 0 && password.length < minPasswordLength) {
      // The fixed sentence names 8; any other minimum is named by the condition itself.
      setLocalErrorKey(minPasswordLength === 8 ? 'Auth.PASSWORD_TOO_SHORT_LOCAL' : 'MyAccount.PASSWORD_RULE_LENGTH');
      return;
    }

    if (!allowNumericPassword && /^\d+$/.test(password)) {
      setLocalErrorKey('Auth.PASSWORD_NUMERIC_LOCAL');
      return;
    }

    if (onSubmit) {
      onSubmit(password);
    }
  };

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate>
      <Stack spacing={2}>
        <Box>
          <PasswordField
            label={label || t('Auth.NEW_PASSWORD_LABEL')}
            name="new_password"
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
            disabled={submitting}
            error={Boolean(localErrorKey)}
            helperText={localErrorKey ? t(localErrorKey, { min: minPasswordLength }) : passwordRulesHint}
          />
          {!passwordRulesHint && (
            <PasswordRules
              password={password}
              showLength={minPasswordLength > 0}
              minLength={minPasswordLength}
              showDigits={!allowNumericPassword}
            />
          )}
        </Box>

        <Button type="submit" variant="contained" fullWidth disabled={submitting}>
          {submitLabel || t(submitting ? 'Auth.PASSWORD_SET_BUTTON_LOADING' : 'Auth.PASSWORD_SET_BUTTON')}
        </Button>
      </Stack>
    </Box>
  );
}
