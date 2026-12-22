import React, { useContext, useState } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { AuthContext } from '../auth/AuthContext';
import {
  activateTotp,
  deactivateTotp,
  fetchAuthenticators,
  fetchRecoveryCodes,
  generateRecoveryCodes,
  requestTotpKey,
} from '../auth/authApi';
import { AccountConfirmDialog } from './AccountConfirmDialog';
import { accountErrorText } from './accountErrorText';
import { AccountResourceNotice } from './AccountResourceNotice';
import { RecoveryCodes } from './RecoveryCodes';
import { TotpSetup } from './TotpSetup';
import { useAccountResource } from './useAccountResource';
import { accountIdentity, accountOffers, isSecondFactorRequired } from './accountState';

const codeList = (data) => {
  const codes = data?.unused_codes || data?.codes;
  if (!Array.isArray(codes)) throw new Error('Auth.RECOVERY_CODES_FETCH_FAILED');
  return codes;
};

function TwoFactor() {
  const { t, i18n } = useTranslation();
  const { user, authMethods, refreshUser } = useContext(AuthContext);
  const offers = accountOffers(authMethods);
  const required = isSecondFactorRequired(user, authMethods);
  const authenticators = useAccountResource('authenticators', fetchAuthenticators);

  // 'idle' shows the state of the server; 'scan' and 'codes' are steps that exist only on this screen.
  const [stage, setStage] = useState('idle');
  const [setup, setSetup] = useState(null);
  const [codes, setCodes] = useState(null);
  const [justEnabled, setJustEnabled] = useState(false);
  const [ask, setAsk] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const list = authenticators.status === 'ready' ? authenticators.data : [];
  const hasTotp = list.some((item) => item.type === 'totp');
  const hasPasskey = list.some((item) => item.type === 'webauthn');
  const recovery = list.find((item) => item.type === 'recovery_codes');

  const afterChange = async () => {
    await authenticators.reload();
    try {
      await refreshUser?.();
    } catch {
      // The account state is read again with the next request.
    }
  };

  const startSetup = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await requestTotpKey();
      if (result.exists) {
        // Set up in the meantime, for example in a second tab.
        await authenticators.reload();
      } else if (!result.secret || !result.key_uri) {
        setError(t('MyAccount.FACTOR_SETUP_FAILED'));
      } else {
        setSetup({ secret: result.secret, uri: result.key_uri });
        setStage('scan');
      }
    } catch (err) {
      setError(accountErrorText(i18n, err, 'MyAccount.FACTOR_SETUP_FAILED', 'Auth.TOTP_REQUEST_FAILED'));
    } finally {
      setBusy(false);
    }
  };

  const loadCodes = async (request) => {
    setCodes(null);
    setError(null);
    try {
      setCodes(codeList(await request()));
    } catch (err) {
      setError(accountErrorText(i18n, err, 'MyAccount.CODES_LOAD_FAILED', 'Auth.RECOVERY_CODES_FETCH_FAILED'));
    }
  };

  const enable = async (code) => {
    setBusy(true);
    setError(null);
    try {
      await activateTotp(code);
    } catch (err) {
      setError(accountErrorText(i18n, err, 'MyAccount.FACTOR_ENABLE_FAILED', 'Auth.TOTP_ACTIVATE_FAILED'));
      await authenticators.reload();
      setBusy(false);
      return;
    }
    setSetup(null);
    setBusy(false);
    if (offers.recoveryCodes) {
      setJustEnabled(true);
      setStage('codes');
      loadCodes(fetchRecoveryCodes);
    } else {
      setStage('idle');
    }
    await afterChange();
  };

  const closeSteps = () => {
    setStage('idle');
    setSetup(null);
    setCodes(null);
    setJustEnabled(false);
    setError(null);
  };

  const disable = async () => {
    setAsk(null);
    setBusy(true);
    setError(null);
    try {
      if (required) {
        // Look again before switching off: the passkey may have been removed in a second tab.
        const fresh = await authenticators.reload();
        if (!fresh?.some((item) => item.type === 'webauthn')) return;
      }
      await deactivateTotp();
      await afterChange();
    } catch (err) {
      setError(accountErrorText(i18n, err, 'MyAccount.FACTOR_DISABLE_FAILED', 'Auth.TOTP_DEACTIVATE_FAILED'));
      await authenticators.reload();
    } finally {
      setBusy(false);
    }
  };

  const createCodes = async () => {
    setAsk(null);
    setBusy(true);
    setError(null);
    try {
      setCodes(codeList(await generateRecoveryCodes()));
      setJustEnabled(false);
      setStage('codes');
    } catch (err) {
      setError(accountErrorText(i18n, err, 'MyAccount.CODES_NEW_FAILED', 'Auth.RECOVERY_CODES_GENERATE_FAILED'));
    } finally {
      await authenticators.reload();
      setBusy(false);
    }
  };

  // The steps are kept on screen even if the state behind them is being read again.
  if (stage === 'scan' && setup) {
    return <TotpSetup secret={setup.secret} uri={setup.uri} busy={busy} error={error} onSubmit={enable} onCancel={closeSteps} />;
  }

  if (stage === 'codes') {
    return (
      <Stack spacing={2}>
        {justEnabled && <Alert severity="success" role="status">{t('MyAccount.FACTOR_ENABLED')}</Alert>}
        {error && (
          <Alert severity="error" action={<Button color="inherit" onClick={() => loadCodes(fetchRecoveryCodes)}>{t('MyAccount.RETRY')}</Button>}>
            {error}
          </Alert>
        )}
        {codes && <RecoveryCodes codes={codes} onKept={closeSteps} />}
        {!codes && !error && <AccountResourceNotice />}
        {!codes && error && <Box><Button onClick={closeSteps}>{t('MyAccount.CLOSE')}</Button></Box>}
      </Stack>
    );
  }

  if (authenticators.status !== 'ready') {
    return <AccountResourceNotice failed={authenticators.status === 'error'} onRetry={authenticators.reload} />;
  }

  return (
    <Stack spacing={2} alignItems="flex-start">
      {error && <Alert severity="error">{error}</Alert>}
      {!hasTotp && hasPasskey && (
        <Typography>{t(offers.totp ? 'MyAccount.FACTOR_BY_PASSKEY' : 'MyAccount.FACTOR_BY_PASSKEY_ONLY')}</Typography>
      )}
      {(hasTotp || offers.totp) && <Typography>{t(hasTotp ? 'MyAccount.FACTOR_ACTIVE' : 'MyAccount.FACTOR_INTRO')}</Typography>}
      {!hasTotp && !hasPasskey && !offers.totp && (
        <Typography>{t(offers.passkeys ? 'MyAccount.FACTOR_PASSKEY_HINT' : 'MyAccount.FACTOR_UNAVAILABLE')}</Typography>
      )}
      {!hasTotp && offers.totp && (
        <Button variant="contained" onClick={startSetup} disabled={busy} data-account-action="totp-start">
          {t('MyAccount.FACTOR_SETUP')}
        </Button>
      )}
      {offers.recoveryCodes && (hasTotp || hasPasskey) && (
        <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap" justifyContent="space-between" alignItems="center" sx={{ alignSelf: 'stretch' }}>
          <Box>
            <Typography fontWeight={600}>{t('MyAccount.CODES_TITLE')}</Typography>
            {recovery && (
              <Typography variant="body2" color="text.secondary">
                {t('MyAccount.CODES_REMAINING', { unused: recovery.unused_code_count, total: recovery.total_code_count })}
              </Typography>
            )}
          </Box>
          <Button variant="outlined" size="small" onClick={() => setAsk('codes')} disabled={busy}>{t('MyAccount.CODES_NEW')}</Button>
        </Stack>
      )}
      {hasTotp && required && !hasPasskey && (
        <Typography variant="body2" color="text.secondary">
          {t(offers.passkeys ? 'MyAccount.FACTOR_REQUIRED' : 'MyAccount.FACTOR_REQUIRED_ONLY')}
        </Typography>
      )}
      {hasTotp && !(required && !hasPasskey) && (
        <Button color="error" size="small" onClick={() => setAsk('off')} disabled={busy}>{t('MyAccount.FACTOR_DISABLE')}</Button>
      )}

      {ask === 'off' && (
        <AccountConfirmDialog
          title={t('MyAccount.FACTOR_DISABLE_TITLE')}
          text={t(hasPasskey ? 'MyAccount.FACTOR_DISABLE_TEXT_PASSKEY' : 'MyAccount.FACTOR_DISABLE_TEXT')}
          confirmLabel={t('MyAccount.FACTOR_DISABLE')}
          onCancel={() => setAsk(null)}
          onConfirm={disable}
        />
      )}
      {ask === 'codes' && (
        <AccountConfirmDialog
          title={t('MyAccount.CODES_NEW_TITLE')}
          text={t('MyAccount.CODES_NEW_TEXT')}
          confirmLabel={t('MyAccount.CODES_NEW_CONFIRM')}
          destructive={false}
          onCancel={() => setAsk(null)}
          onConfirm={createCodes}
        />
      )}
    </Stack>
  );
}

/** Two-step confirmation with an authenticator app and the recovery codes. */
export function AccountTwoFactorSettings() {
  const { user, authMethods } = useContext(AuthContext);
  if (!user || !accountOffers(authMethods).twoFactor) return null;
  return <TwoFactor key={accountIdentity(user)} />;
}
