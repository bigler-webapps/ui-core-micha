import React from 'react';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { useTranslation } from 'react-i18next';

/** Stands in for a topic while its state is loading or could not be loaded. */
export function AccountResourceNotice({ failed = false, onRetry }) {
  const { t } = useTranslation();
  if (failed) {
    return (
      <Alert
        severity="error"
        action={<Button color="inherit" onClick={() => onRetry()}>{t('MyAccount.RETRY')}</Button>}
      >
        {t('MyAccount.LOAD_FAILED')}
      </Alert>
    );
  }
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center' }}>
      <CircularProgress size={24} aria-label={t('MyAccount.STATE_LOADING')} />
    </Box>
  );
}
