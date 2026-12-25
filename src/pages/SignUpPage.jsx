import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { SignUpFlow } from '../components/SignUpContent';

// The form and its sign-up logic live in SignUpContent (UCM-AUTH-14); the page
// adds the card, the `?rt` registration link token and the way to the sign-in.
export function SignUpPage({ preferredSignupMode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const token = new URLSearchParams(location.search).get('rt') || '';

  return (
    <>
      <title>{`${t('App.NAME')} – ${t('Auth.LOGIN_SIGNUP_BUTTON')}`}</title>
      <SignUpFlow
        pageMode
        showProviders
        registrationContextToken={token}
        preferredSignupMode={preferredSignupMode}
        onGoToLogin={() => navigate('/login')}
      />
    </>
  );
}
