import React, { useState } from 'react';
import { Alert } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { requestPasswordReset } from '../auth/authApi';
import { resolveErrorText } from '../utils/resolveErrorText';
import { MailSentNotice } from './MailSentNotice';
import { PasswordResetRequestForm } from './PasswordResetRequestForm';

/**
 * Asking for a link to choose a new password: the address, then "check your inbox". The answer is the same
 * with and without an account.
 */
export function ResetLinkRequest({ frame: Frame, title, lead, submitLabel, foot }) {
  const { t, i18n } = useTranslation();
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState(null);
  const [error, setError] = useState(null);

  const handleSubmit = async (email) => {
    setError(null);

    if (!email) {
      setError(t('Auth.EMAIL_REQUIRED'));
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setSentTo(email);
    } catch (err) {
      setError(resolveErrorText(i18n, err, 'Auth.RESET_REQUEST_FAILED'));
    } finally {
      setSubmitting(false);
    }
  };

  if (sentTo !== null) {
    return (
      <MailSentNotice
        frame={Frame}
        email={sentTo}
        lead={t('Auth.RESET_REQUEST_ACCEPTED', { email: sentTo, interpolation: { escapeValue: false } })}
        onResend={() => requestPasswordReset(sentTo)}
        onOtherAddress={() => setSentTo(null)}
        failedKey="Auth.RESET_REQUEST_FAILED"
        foot={foot}
      />
    );
  }

  return (
    <Frame title={title} lead={lead} foot={foot}>
      {error && <Alert severity="error">{error}</Alert>}
      <PasswordResetRequestForm onSubmit={handleSubmit} submitting={submitting} submitLabel={submitLabel} />
    </Frame>
  );
}
