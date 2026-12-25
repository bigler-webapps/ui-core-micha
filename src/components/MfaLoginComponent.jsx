import React, { useState } from 'react';
import { Box, Button, Stack, Alert } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { AboveLabelField } from './AboveLabelField';
import { authenticateWithMFA, fetchCurrentUser, requestMfaSupportHelp } from '../auth/authApi';
import { AuthBackButton, AuthSection } from '../layout/AuthCard';
import { loginWithPasskey } from '../utils/authService';
import { resolveErrorText } from '../utils/resolveErrorText';

const WAYS_SX = {
  display: 'flex', flexDirection: 'column', alignItems: 'flex-start', borderTop: 1, borderColor: 'divider', pt: 1,
};
const APP_CODE_STYLE = { letterSpacing: '0.4em', fontSize: 20, textAlign: 'center' };
const RECOVERY_CODE_STYLE = { fontSize: 20, textAlign: 'center' };

/**
 * The second step of a sign-in: a code from the app or a recovery code, a passkey, or help by the support.
 * `frame` is `AuthCard` on the sign-in page and `AuthSection` where the step is embedded.
 */
export function MfaLoginComponent({ availableTypes, identifier, onSuccess, onCancel, frame: Frame = AuthSection }) {
  const { t, i18n } = useTranslation();
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState(null);
  const [view, setView] = useState('code'); // 'code' | 'help' | 'helpSent'
  const [recoveryChosen, setRecoveryChosen] = useState(false);
  const [helpMessage, setHelpMessage] = useState('');

  const types = Array.isArray(availableTypes) ? availableTypes : [];
  const supportsTotp = types.includes('totp');
  const supportsRecovery = types.includes('recovery_codes');
  const supportsCode = supportsTotp || supportsRecovery;
  const supportsWebauthn = types.includes('webauthn');
  const recovery = supportsRecovery && (recoveryChosen || !supportsTotp);

  const handleSubmitCode = async (event) => {
    event.preventDefault();
    setErrorText(null);
    setSubmitting(true);
    try {
      const trimmed = code.trim();
      const isRecovery = trimmed.length > 6;

      await authenticateWithMFA({ code: trimmed });

      const user = await fetchCurrentUser();

      onSuccess({
        user,
        method: isRecovery ? 'recovery_code' : 'totp',
      });
    } catch (err) {
      setErrorText(resolveErrorText(i18n, err, 'Auth.MFA_AUTHENTICATE_FAILED'));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasskey = async () => {
    setErrorText(null);
    setSubmitting(true);
    try {
      // Use standard passkey login (starts a fresh session flow).
      // This allows users to bypass the password MFA step if they have a valid passkey.
      const user = await loginWithPasskey();
      onSuccess({ user, method: 'webauthn' });
    } catch (err) {
      if (err.code === 'Auth.PASSKEY_CANCELLED') {
        setErrorText(t('Auth.PASSKEY_CANCELLED'));
      } else {
        // eslint-disable-next-line no-console
        console.error(err);
        setErrorText(t('Auth.PASSKEY_FAILED'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleNeedHelp = async (event) => {
    event.preventDefault();
    setErrorText(null);
    setSubmitting(true);
    try {
      await requestMfaSupportHelp(identifier || '', helpMessage || '');
      setView('helpSent');
    } catch (err) {
      setErrorText(resolveErrorText(i18n, err, 'Auth.MFA_HELP_REQUEST_FAILED'));
    } finally {
      setSubmitting(false);
    }
  };

  const show = (nextView) => {
    setErrorText(null);
    setView(nextView);
  };

  const foot = (
    <AuthBackButton onClick={onCancel} disabled={submitting}>
      {t('Auth.BACK_TO_LOGIN')}
    </AuthBackButton>
  );
  const error = errorText && <Alert severity="error">{errorText}</Alert>;

  if (view !== 'code') {
    return (
      <Frame title={t('Auth.MFA_HELP_TITLE')} lead={view === 'help' ? t('Auth.MFA_HELP_LEAD') : null} foot={foot}>
        {error}
        {view === 'helpSent' ? (
          <Alert severity="success" role="status">{t('Auth.MFA_HELP_REQUESTED')}</Alert>
        ) : (
          <Box component="form" onSubmit={handleNeedHelp}>
            <Stack spacing={2}>
              <AboveLabelField
                label={t('Auth.MFA_HELP_MESSAGE_LABEL')}
                placeholder={t('Auth.MFA_HELP_MESSAGE_PLACEHOLDER')}
                name="message"
                multiline
                minRows={3}
                value={helpMessage}
                onChange={(event) => setHelpMessage(event.target.value)}
                disabled={submitting}
              />
              <Button type="submit" variant="contained" fullWidth disabled={submitting}>
                {t('Auth.MFA_HELP_SUBMIT')}
              </Button>
            </Stack>
          </Box>
        )}
      </Frame>
    );
  }

  const passkeyButton = supportsWebauthn && (
    <Button
      type="button"
      variant={supportsCode ? 'text' : 'contained'}
      fullWidth={!supportsCode}
      onClick={handlePasskey}
      disabled={submitting}
    >
      {t('Auth.LOGIN_USE_PASSKEY_BUTTON')}
    </Button>
  );

  let lead = t('Auth.MFA_PASSKEY_LEAD');
  if (supportsCode) lead = recovery ? t('Auth.MFA_RECOVERY_CODE_LEAD') : t('Auth.MFA_APP_CODE_LEAD');

  return (
    <Frame title={supportsCode ? t('Auth.MFA_CODE_TITLE') : t('Auth.MFA_TITLE')} lead={lead} foot={foot}>
      {error}
      {supportsCode ? (
        <Box component="form" onSubmit={handleSubmitCode}>
          <Stack spacing={2}>
            <AboveLabelField
              label={recovery ? t('Auth.MFA_RECOVERY_CODE_LABEL') : t('Auth.MFA_CODE_LABEL')}
              name="code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              disabled={submitting}
              autoComplete="one-time-code"
              slotProps={{
                htmlInput: {
                  inputMode: recovery ? 'text' : 'numeric',
                  style: recovery ? RECOVERY_CODE_STYLE : APP_CODE_STYLE,
                },
              }}
            />
            <Button type="submit" variant="contained" fullWidth disabled={submitting || !code.trim()}>
              {t('Auth.MFA_VERIFY')}
            </Button>
          </Stack>
        </Box>
      ) : passkeyButton}

      <Box sx={WAYS_SX}>
        {supportsCode && passkeyButton}
        {supportsTotp && supportsRecovery && (
          <Button
            type="button"
            onClick={() => {
              setRecoveryChosen(!recovery);
              setCode('');
              setErrorText(null);
            }}
            disabled={submitting}
          >
            {recovery ? t('Auth.MFA_USE_APP_CODE') : t('Auth.MFA_USE_RECOVERY_CODE')}
          </Button>
        )}
        <Button type="button" onClick={() => show('help')} disabled={submitting}>
          {t('Auth.MFA_NEED_HELP')}
        </Button>
      </Box>
    </Frame>
  );
}
