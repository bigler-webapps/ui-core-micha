// S13: Completes a pending registration with the signed pending-token from the
// email link and the account's first password. Shared by SignupConfirmPage and
// embedded flows (UCM-AUTH-14). Success never signs the person in: the host (the
// page: /login) shows the separate login, which preserves any MFA / login-event
// flow the app may enforce.
import React, { useContext, useState } from 'react';
import { Alert, Button, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { AuthContext } from '../auth/AuthContext';
import { confirmRegistration } from '../auth/authApi';
import { AuthBackButton, AuthCard, AuthFootAction, AuthSection } from '../layout/AuthCard';
import { PasswordSetForm } from './PasswordSetForm';
import { RegistrationLinkExpired } from './RegistrationLinkExpired';
import { resolveErrorText } from '../utils/resolveErrorText';
import { registrationRules } from '../utils/signupRules';

// The link in the mail no longer works; a new registration sends a new one.
const DEAD_MAIL_LINK_CODES = new Set(['Auth.PENDING_TOKEN_EXPIRED', 'Auth.PENDING_TOKEN_INVALID']);

// The registration link or QR code the person started from no longer works.
const DEAD_REGISTRATION_LINK_CODES = new Set([
  'Auth.QR_TOKEN_EXHAUSTED',
  'Auth.SIGNUP_QR_EXPIRED',
  'Auth.SIGNUP_QR_INVALID',
  'Auth.SELF_SIGNUP_DISABLED',
]);

/**
 * The confirmation shared by SignupConfirmPage (`pageMode`) and SignupConfirmContent.
 * `onConfirmed(email)` receives the address the server named, if any.
 */
export function SignupConfirmFlow({ pageMode = false, token = '', onConfirmed, onGoToSignup, onGoToLogin }) {
  const { t, i18n } = useTranslation();
  const { authMethods } = useContext(AuthContext) || {};
  const Frame = pageMode ? AuthCard : AuthSection;

  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(0); // a new form, and so an empty field, after each success
  const [failure, setFailure] = useState(null); // { code, text }

  const handleSubmit = async (password) => {
    setFailure(null);
    setSubmitting(true);
    try {
      const data = await confirmRegistration({ token, password });
      setConfirmed((count) => count + 1);
      onConfirmed?.(data?.email || '');
    } catch (err) {
      setFailure({ code: err?.code, text: resolveErrorText(i18n, err, 'Auth.PENDING_TOKEN_INVALID') });
    } finally {
      setSubmitting(false);
    }
  };

  if (DEAD_REGISTRATION_LINK_CODES.has(failure?.code)) {
    return (
      <RegistrationLinkExpired
        frame={Frame}
        onContinueWithoutLink={registrationRules(authMethods).open ? onGoToSignup : null}
        foot={onGoToLogin && (
          <AuthBackButton onClick={onGoToLogin}>{t('Auth.BACK_TO_LOGIN')}</AuthBackButton>
        )}
      />
    );
  }

  if (!token || DEAD_MAIL_LINK_CODES.has(failure?.code)) {
    return (
      <Frame
        title={t('Auth.LINK_EXPIRED_TITLE')}
        lead={failure?.text || t('Auth.PENDING_TOKEN_INVALID', 'This confirmation link is invalid or expired.')}
      >
        {(onGoToSignup || onGoToLogin) && (
          <Stack spacing={2}>
            {onGoToSignup && (
              <Button type="button" onClick={onGoToSignup} variant="contained" fullWidth>
                {t('Auth.SIGNUP_REQUEST_NEW', 'Request a new invitation')}
              </Button>
            )}
            {onGoToLogin && (
              <Button type="button" onClick={onGoToLogin}>
                {t('Auth.SIGNUP_GO_TO_LOGIN', 'Go to login')}
              </Button>
            )}
          </Stack>
        )}
      </Frame>
    );
  }

  return (
    <Frame
      title={t('Auth.WELCOME_TO_APP', { app: t('App.NAME'), interpolation: { escapeValue: false } })}
      lead={t('Auth.PAGE_INVITE_SUBTITLE')}
      foot={onGoToLogin && (
        <AuthFootAction
          text={t('Auth.SIGNUP_ALREADY_HAVE_ACCOUNT', 'Already have an account?')}
          action={t('Auth.SIGNUP_GO_TO_LOGIN', 'Go to login')}
          onClick={onGoToLogin}
        />
      )}
    >
      {failure && <Alert severity="error">{failure.text}</Alert>}
      <PasswordSetForm
        key={confirmed}
        onSubmit={handleSubmit}
        submitting={submitting}
        label={t('Auth.LOGIN_PASSWORD_LABEL', 'Password')}
        submitLabel={submitting
          ? t('Auth.SIGNUP_CONFIRM_SUBMITTING', 'Confirming…')
          : t('Auth.SIGNUP_CONFIRM_SUBMIT', 'Confirm registration')}
      />
    </Frame>
  );
}

/**
 * Props:
 * - `token`: the pending-registration token (the page reads `?token`).
 * - `onSuccess()`: called without arguments after the registration was confirmed.
 * - `onGoToSignup`, `onGoToLogin`: optional navigation; each button is hidden
 *   without its handler.
 * The token and the password stay inside this component.
 */
export function SignupConfirmContent({ token, onSuccess, onGoToSignup, onGoToLogin }) {
  return (
    <SignupConfirmFlow
      token={token}
      onConfirmed={() => onSuccess?.()}
      onGoToSignup={onGoToSignup}
      onGoToLogin={onGoToLogin}
    />
  );
}
