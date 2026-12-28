// src/auth/pages/PasswordChangePage.jsx
import React, { useState } from 'react';
import { Alert } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { AuthCard } from '../layout/AuthCard';
import { PasswordChangeForm } from '../components/PasswordChangeForm';
import { changePassword } from '../auth/authApi';
import { resolveErrorText } from '../utils/resolveErrorText';

export function PasswordChangePage() {
  const { t, i18n } = useTranslation();

  const [submitting, setSubmitting] = useState(false);
  const [successKey, setSuccessKey] = useState(null);
  const [errorKey, setErrorKey] = useState(null);

  const handleSubmit = async (oldPassword, newPassword) => {
    setSuccessKey(null);
    setErrorKey(null);
    setSubmitting(true);

    try {
      await changePassword(oldPassword, newPassword);
      setSuccessKey('Auth.RESET_PASSWORD_SUCCESS');
    } catch (err) {
      // Cancelled confirmation: nothing was changed, so no message and the form keeps its input.
      if (err?.reauthCancelled === true) return false;
      setErrorKey(resolveErrorText(i18n, err, 'Auth.PASSWORD_CHANGE_FAILED'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <title>{`${t('App.NAME')} – ${t('Auth.CHANGE_PASSWORD_BUTTON')}`}</title>
      <AuthCard
        title={t('Auth.CHANGE_PASSWORD_BUTTON')}
        lead={t('Auth.PAGE_CHANGE_PASSWORD_SUBTITLE')}
      >
        {successKey && <Alert severity="success" role="status">{t(successKey)}</Alert>}
        {errorKey && <Alert severity="error">{errorKey}</Alert>}
        <PasswordChangeForm
          onSubmit={handleSubmit}
          submitting={submitting}
        />
      </AuthCard>
    </>
  );
}
