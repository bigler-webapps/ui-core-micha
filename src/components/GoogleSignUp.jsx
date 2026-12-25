import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { fetchCurrentUser } from '../auth/authApi';
import { confirmProviderSignUp, fetchProviderSignUpEmail } from '../auth/providerSignUpApi';
import { withEmphasis } from '../layout/AuthCard';
import { resolveErrorText } from '../utils/resolveErrorText';

// The server no longer holds the registration, or no longer allows it.
const isOver = (error) => error?.status === 403 || error?.status === 409;

/**
 * Opening an account with Google: names the address and asks before anything is created. `onEnded` leads
 * back to the sign-in when the started registration is gone, `onLeave` when the person wants another way.
 */
export function GoogleSignUp({ frame: Frame, onSignedIn, onEnded, onLeave }) {
  const { t, i18n } = useTranslation();
  const [email, setEmail] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const mounted = useRef(true);
  const created = useRef(false); // The account exists: only reading the user is left.

  useEffect(() => {
    mounted.current = true;
    let active = true;
    fetchProviderSignUpEmail()
      .then((address) => {
        if (!active) return;
        // Without an address there is nothing the person could agree to.
        if (address) setEmail(address);
        else setError(t('Auth.PROVIDER_SIGNUP_FAILED'));
      })
      .catch((err) => {
        if (!active) return;
        if (isOver(err)) onEnded();
        else setError(resolveErrorText(i18n, err, 'Auth.PROVIDER_SIGNUP_FAILED'));
      });
    return () => {
      active = false;
      mounted.current = false;
    };
  }, []);

  const confirm = async () => {
    setSaving(true);
    setError(null);
    try {
      if (!created.current) {
        await confirmProviderSignUp();
        created.current = true;
      }
      const user = await fetchCurrentUser();
      if (mounted.current) onSignedIn(user);
    } catch (err) {
      if (!mounted.current) return;
      if (isOver(err)) {
        onEnded();
        return;
      }
      setError(resolveErrorText(i18n, err, 'Auth.PROVIDER_SIGNUP_FAILED'));
      setSaving(false);
    }
  };

  const lead = email
    ? withEmphasis(t('Auth.PROVIDER_SIGNUP_LEAD', { email, app: t('App.NAME'), interpolation: { escapeValue: false } }), email)
    : null;

  return (
    <Frame title={t('Auth.OPEN_ACCOUNT')} lead={lead}>
      {error && <Alert severity="error">{error}</Alert>}
      {email === null && !error && (
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <CircularProgress aria-label={t('Auth.PROVIDER_SIGNUP_LOADING')} />
        </Box>
      )}
      {email !== null && (
        <Button type="button" variant="contained" fullWidth onClick={confirm} disabled={saving}>
          {t('Auth.OPEN_ACCOUNT')}
        </Button>
      )}
      <Button type="button" onClick={onLeave} disabled={saving}>
        {t('Auth.SIGN_IN_DIFFERENTLY')}
      </Button>
    </Frame>
  );
}
