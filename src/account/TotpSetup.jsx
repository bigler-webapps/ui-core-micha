import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Alert, Box, Button, Stack, TextField, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

/** QR code, the key for people who cannot scan, and the first code from the app. */
export function TotpSetup({ secret, uri, busy, error, onSubmit, onCancel }) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [showKey, setShowKey] = useState(false);

  const submit = (event) => {
    event.preventDefault();
    if (code.trim()) onSubmit(code.trim());
  };

  return (
    <Box component="form" onSubmit={submit} noValidate>
      <Stack spacing={2}>
        <Typography>{t('MyAccount.FACTOR_SCAN')}</Typography>
        {error && <Alert severity="error">{error}</Alert>}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ xs: 'center', sm: 'flex-start' }}>
          {/* The library draws dark on light in both colour modes; the margin keeps the code scannable. */}
          <Box sx={{ lineHeight: 0, border: 1, borderColor: 'divider', flexShrink: 0 }}>
            <QRCodeSVG value={uri} size={148} marginSize={2} title={t('MyAccount.FACTOR_QR_LABEL')} />
          </Box>
          <Stack spacing={1.5} alignItems="flex-start" sx={{ flex: 1, alignSelf: 'stretch', minWidth: 0 }}>
            <TextField
              label={t('MyAccount.FACTOR_CODE')}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoComplete="one-time-code"
              autoFocus
              disabled={busy}
              fullWidth
              slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 6, 'data-account-action': 'totp-code' } }}
            />
            {showKey ? (
              <Box>
                <Typography variant="body2" color="text.secondary">{t('MyAccount.FACTOR_KEY')}</Typography>
                <Typography sx={{ fontFamily: 'monospace', overflowWrap: 'anywhere' }}>
                  {secret.match(/.{1,4}/g)?.join(' ')}
                </Typography>
              </Box>
            ) : (
              <Button size="small" onClick={() => setShowKey(true)}>{t('MyAccount.FACTOR_NO_SCAN')}</Button>
            )}
          </Stack>
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button type="submit" variant="contained" disabled={busy || !code.trim()} data-account-action="totp-enable">
            {t('MyAccount.FACTOR_ENABLE')}
          </Button>
          <Button onClick={onCancel} disabled={busy}>{t('MyAccount.CANCEL')}</Button>
        </Stack>
      </Stack>
    </Box>
  );
}
