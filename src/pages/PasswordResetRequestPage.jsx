// src/auth/pages/PasswordResetRequestPage.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { AuthBackButton, AuthCard } from '../layout/AuthCard';
import { ResetLinkRequest } from '../components/ResetLinkRequest';

export function PasswordResetRequestPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <>
      <title>{`${t('App.NAME')} – ${t('Auth.PAGE_RESET_PASSWORD_TITLE')}`}</title>
      <ResetLinkRequest
        frame={AuthCard}
        title={t('Auth.LOGIN_FORGOT_PASSWORD_BUTTON')}
        lead={t('Auth.PAGE_RESET_REQUEST_SUBTITLE')}
        foot={(
          <AuthBackButton onClick={() => navigate('/login')}>
            {t('Auth.BACK_TO_LOGIN')}
          </AuthBackButton>
        )}
      />
    </>
  );
}
