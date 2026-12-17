// src/auth/pages/PasswordInvitePage.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { Button, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { NarrowPage } from '../layout/PageLayout';
import { PasswordSetForm } from '../components/PasswordSetForm';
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

export function PasswordInvitePage() {
  const { uid, token } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const searchParams = new URLSearchParams(location.search);
  const nextPath = searchParams.get('next');

  const [submitting, setSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState(null);
  const [submitErrorKey, setSubmitErrorKey] = useState(null);
  const [successKey, setSuccessKey] = useState(null);
  const [continueTarget, setContinueTarget] = useState(null);
  const [checked, setChecked] = useState(false);

  // Unterscheidung Invite-Link vs klassischer Reset
  const isInvite = location.pathname.startsWith('/invite/');

  // Page-Titel/Subtitel-Keys anhand isInvite bestimmen
  const pageTitleKey = isInvite
    ? 'Auth.PAGE_INVITE_TITLE'
    : 'Auth.PAGE_RESET_PASSWORD_TITLE';

  const pageSubtitleKey = isInvite
    ? 'Auth.PAGE_INVITE_SUBTITLE'
    : 'Auth.PAGE_RESET_PASSWORD_SUBTITLE';

  useEffect(() => {
    if (!uid || !token || !hasValidLinkShape(uid, token)) {
      setErrorKey(t('Auth.RESET_LINK_INVALID'));
      setChecked(true);
      return;
    }

    const check = async () => {
      try {
        await verifyResetToken(uid, token);
        setChecked(true);
      } catch (err) {
        setErrorKey(resolveErrorText(i18n, err, 'Auth.RESET_LINK_INVALID'));
        setChecked(true);
      }
    };

    check();
  }, [uid, token]);

  const handleSubmit = async (newPassword) => {
    if (!uid || !token || !hasValidLinkShape(uid, token)) {
      return;
    }

    setSubmitting(true);
    setSubmitErrorKey(null);
    setSuccessKey(null);

    try {
      await setNewPassword(uid, token, newPassword);
      setSuccessKey(
        isInvite
          ? 'Auth.RESET_PASSWORD_SUCCESS_INVITE'
          : 'Auth.RESET_PASSWORD_SUCCESS_RESET',
      );
      // Same-origin check via URL parser — startsWith('/') alone misses
      // bypasses like `/\evil.com`, which WHATWG-parses to `https://evil.com/`
      // for special schemes. The parser normalises backslashes and protocol-
      // relative forms, so any cross-origin result is caught here.
      let safeNextPath = null;
      // Require leading-slash absolute path on the raw input (rejects
      // relative inputs like `account/settings` and protocol-relative `//host`
      // before they reach the URL parser, which would normalise both into a
      // same-origin pathname starting with `/`).
      if (
        nextPath &&
        typeof nextPath === 'string' &&
        nextPath.startsWith('/') &&
        !nextPath.startsWith('//')
      ) {
        try {
          const parsed = new URL(nextPath, window.location.origin);
          // Catches WHATWG bypasses like `/\evil.com` that resolve to a
          // different origin even though the raw input started with `/`.
          if (parsed.origin === window.location.origin) {
            safeNextPath = parsed.pathname + parsed.search + parsed.hash;
          }
        } catch {
          // fall through to default redirect
        }
      }
      const target = safeNextPath
        ? `/login?next=${encodeURIComponent(safeNextPath)}`
        : '/login';
      setContinueTarget(target);
    } catch (err) {
      // Told apart by CODE, not by the presence of `messages` (a submission
      // can fail with a link problem too, e.g. the token expires in the gap
      // between the page's initial verifyResetToken check and this submit) —
      // only a password rejection keeps the form; a link problem must still
      // end in the same invalid-link state the initial check produces.
      if (err.code === 'Auth.RESET_LINK_INVALID') {
        setErrorKey(resolveErrorText(i18n, err, 'Auth.RESET_LINK_INVALID'));
      } else {
        const responseMessages = err.raw?.messages || err.response?.data?.messages;
        setSubmitErrorKey(
          Array.isArray(responseMessages) && responseMessages.length > 0
            ? responseMessages.join(' ')
            : resolveErrorText(i18n, err, 'Auth.RESET_PASSWORD_FAILED'),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Loading/Validierung des Links
  if (!checked && !errorKey) {
    return (
      <NarrowPage title={t('Auth.PAGE_CHECKING_LINK_TITLE')}>
        <Typography>{t('Auth.PAGE_CHECKING_LINK_TEXT')}</Typography>
      </NarrowPage>
    );
  }

  return (
    <NarrowPage
      title={t(pageTitleKey)}
      subtitle={t(pageSubtitleKey)}
    >
      <title>{`${t('App.NAME')} – ${t(pageTitleKey)}`}</title>

      {errorKey && (
        <Typography color="error" gutterBottom>
          {errorKey}
        </Typography>
      )}

      {successKey && (
        <>
          <Typography color="primary" gutterBottom>
            {t(successKey)}
          </Typography>
          <Button
            variant="contained"
            onClick={() => navigate(continueTarget)}
          >
            {t('Auth.SIGNUP_GO_TO_LOGIN')}
          </Button>
        </>
      )}

      {submitErrorKey && !successKey && (
        <Typography color="error" gutterBottom>
          {submitErrorKey}
        </Typography>
      )}

      {!successKey && !errorKey && (
        <PasswordSetForm onSubmit={handleSubmit} submitting={submitting} />
      )}
    </NarrowPage>
  );
}
