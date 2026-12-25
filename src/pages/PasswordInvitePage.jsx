// src/auth/pages/PasswordInvitePage.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { Alert } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { AuthBackButton, AuthCard } from '../layout/AuthCard';
import { PasswordSetForm } from '../components/PasswordSetForm';
import { ResetLinkRequest } from '../components/ResetLinkRequest';
import { verifyResetToken, setNewPassword } from '../auth/authApi';
import { resolveErrorText } from '../utils/resolveErrorText';

// Django's uid is base64url and the token is `<base36 ts>-<hash>`: letters,
// digits, `-` and `_` only. Anything else in the link (`/`, `.`, `?`, `%`)
// could steer the API path, so such a link is treated as invalid.
const LINK_SEGMENT_PATTERN = /^[A-Za-z0-9_-]+$/;

function hasValidLinkShape(uid, token) {
  return (
    typeof uid === 'string' &&
    typeof token === 'string' &&
    LINK_SEGMENT_PATTERN.test(uid) &&
    LINK_SEGMENT_PATTERN.test(token)
  );
}

// Where to go once the password is saved: the sign-in page, keeping a `next` of this app.
function signInTarget(nextPath) {
  // Require leading-slash absolute path on the raw input (rejects relative
  // inputs like `account/settings` and protocol-relative `//host` before they
  // reach the URL parser, which would normalise both into a same-origin
  // pathname starting with `/`).
  if (!nextPath || !nextPath.startsWith('/') || nextPath.startsWith('//')) return '/login';
  try {
    // Same-origin check via URL parser — startsWith('/') alone misses bypasses
    // like `/\evil.com`, which WHATWG-parses to `https://evil.com/` for special
    // schemes.
    const parsed = new URL(nextPath, window.location.origin);
    if (parsed.origin !== window.location.origin) return '/login';
    return `/login?next=${encodeURIComponent(parsed.pathname + parsed.search + parsed.hash)}`;
  } catch {
    return '/login';
  }
}

export function PasswordInvitePage() {
  const { uid, token } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const nextPath = new URLSearchParams(location.search).get('next');

  const [submitting, setSubmitting] = useState(false);
  const [linkError, setLinkError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [email, setEmail] = useState('');
  const [checked, setChecked] = useState(false);

  // Unterscheidung Invite-Link vs klassischer Reset
  const isInvite = location.pathname.startsWith('/invite/');

  useEffect(() => {
    if (!uid || !token || !hasValidLinkShape(uid, token)) {
      setLinkError(t('Auth.RESET_LINK_INVALID'));
      setChecked(true);
      return undefined;
    }

    let active = true;
    const check = async () => {
      try {
        const data = await verifyResetToken(uid, token);
        if (!active) return;
        setEmail(data?.email || '');
        setChecked(true);
      } catch (err) {
        if (!active) return;
        setLinkError(resolveErrorText(i18n, err, 'Auth.RESET_LINK_INVALID'));
        setChecked(true);
      }
    };

    check();
    return () => {
      active = false;
    };
  }, [uid, token]);

  const handleSubmit = async (newPassword) => {
    if (!uid || !token || !hasValidLinkShape(uid, token)) {
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const data = await setNewPassword(uid, token, newPassword);
      navigate(signInTarget(nextPath), {
        replace: true,
        state: { passwordSaved: isInvite ? 'invite' : 'reset', email: data?.email || email },
      });
    } catch (err) {
      // Told apart by CODE, not by the presence of `messages` (a submission
      // can fail with a link problem too, e.g. the token expires in the gap
      // between the page's initial verifyResetToken check and this submit) —
      // only a password rejection keeps the form; a link problem must still
      // end in the same invalid-link state the initial check produces.
      if (err?.code === 'Auth.RESET_LINK_INVALID') {
        setLinkError(resolveErrorText(i18n, err, 'Auth.RESET_LINK_INVALID'));
      } else {
        const responseMessages = err?.raw?.messages || err?.response?.data?.messages;
        setSubmitError(
          Array.isArray(responseMessages) && responseMessages.length > 0
            ? responseMessages.join(' ')
            : resolveErrorText(i18n, err, 'Auth.RESET_PASSWORD_FAILED'),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  // The document title says what the link was for, whatever the card shows.
  const documentTitle = (
    <title>{`${t('App.NAME')} – ${t(isInvite ? 'Auth.PAGE_INVITE_TITLE' : 'Auth.PAGE_RESET_PASSWORD_TITLE')}`}</title>
  );

  if (linkError) {
    return (
      <>
        {documentTitle}
        <ResetLinkRequest
          frame={AuthCard}
          title={t('Auth.LINK_EXPIRED_TITLE')}
          lead={linkError}
          submitLabel={t('Auth.SEND_NEW_LINK')}
          foot={(
            <AuthBackButton onClick={() => navigate('/login')}>
              {t('Auth.BACK_TO_LOGIN')}
            </AuthBackButton>
          )}
        />
      </>
    );
  }

  // Loading/Validierung des Links
  if (!checked) {
    return (
      <>
        {documentTitle}
        <AuthCard title={t('Auth.PAGE_CHECKING_LINK_TITLE')} lead={t('Auth.PAGE_CHECKING_LINK_TEXT')} />
      </>
    );
  }

  return (
    <>
      {documentTitle}
      <AuthCard
        title={isInvite
          ? t('Auth.WELCOME_TO_APP', { app: t('App.NAME'), interpolation: { escapeValue: false } })
          : t('Auth.CHOOSE_PASSWORD_TITLE')}
        lead={isInvite ? t('Auth.PAGE_INVITE_SUBTITLE') : null}
      >
        {submitError && <Alert severity="error">{submitError}</Alert>}
        <PasswordSetForm
          onSubmit={handleSubmit}
          submitting={submitting}
          label={t(isInvite ? 'Auth.LOGIN_PASSWORD_LABEL' : 'Auth.NEW_PASSWORD_LABEL')}
          submitLabel={t(isInvite ? 'Auth.OPEN_ACCOUNT' : 'Auth.SAVE_PASSWORD')}
        />
      </AuthCard>
    </>
  );
}
