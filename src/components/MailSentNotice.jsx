import React, { useState } from 'react';
import { Alert, Button, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { withEmphasis } from '../layout/AuthCard';
import { resolveErrorText } from '../utils/resolveErrorText';

/**
 * "Check your inbox" after a link was asked for. `lead` is the translated sentence naming `email`;
 * `onResend` sends the same request again and may reject with the reason.
 */
export function MailSentNotice({ frame: Frame, email, lead, onResend, onOtherAddress, failedKey, foot }) {
  const { t, i18n } = useTranslation();
  const [sending, setSending] = useState(false);
  const [resent, setResent] = useState(false);
  const [error, setError] = useState(null);

  const resend = async () => {
    setSending(true);
    setResent(false);
    setError(null);
    try {
      await onResend();
      setResent(true);
    } catch (err) {
      setError(resolveErrorText(i18n, err, failedKey));
    } finally {
      setSending(false);
    }
  };

  return (
    <Frame title={t('Auth.CHECK_INBOX_TITLE')} lead={withEmphasis(lead, email)} foot={foot}>
      {error && <Alert severity="error">{error}</Alert>}
      {resent && <Alert severity="success" role="status">{t('Auth.LINK_RESENT')}</Alert>}
      <Typography variant="body2" color="text.secondary" textAlign="center">
        {t('Auth.CHECK_SPAM_HINT')}
      </Typography>
      <Button type="button" variant="outlined" fullWidth onClick={resend} disabled={sending}>
        {t('Auth.SEND_AGAIN')}
      </Button>
      <Button type="button" onClick={onOtherAddress} disabled={sending}>
        {t('Auth.USE_OTHER_ADDRESS')}
      </Button>
    </Frame>
  );
}
