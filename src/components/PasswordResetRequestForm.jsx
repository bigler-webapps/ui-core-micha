// src/auth/components/PasswordResetRequestForm.jsx
import React, { useState } from 'react';
import { Box, Button, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { AboveLabelField } from './AboveLabelField';

export function PasswordResetRequestForm({ onSubmit, submitting = false, submitLabel }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!onSubmit) return;
    onSubmit(email);
  };

  return (
    <Box component="form" onSubmit={handleSubmit}>
      <Stack spacing={2}>
        <AboveLabelField
          label={t('Auth.EMAIL_LABEL')}
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={submitting}
        />
        <Button type="submit" variant="contained" fullWidth disabled={submitting}>
          {submitting
            ? t('Auth.RESET_REQUEST_BUTTON_LOADING')
            : submitLabel || t('Auth.RESET_REQUEST_BUTTON')}
        </Button>
      </Stack>
    </Box>
  );
}
