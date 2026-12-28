import React, { useContext, useEffect, useState } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import GoogleIcon from '@mui/icons-material/Google';
import LinkIcon from '@mui/icons-material/Link';
import MicrosoftIcon from '@mui/icons-material/Microsoft';
import { useTranslation } from 'react-i18next';

import { AuthContext } from '../auth/AuthContext';
import { disconnectAccount, fetchConnectedAccounts } from '../auth/authApi';
import { confirmBeforeLeaving } from '../auth/reauthCheck';
import { startSocialLogin } from '../utils/authService';
import { AccountConfirmDialog } from './AccountConfirmDialog';
import { accountErrorText } from './accountErrorText';
import { AccountResourceNotice } from './AccountResourceNotice';
import { useAccountResource } from './useAccountResource';
import { accountIdentity, accountOffers, providerName } from './accountState';

const PROVIDER_ICONS = { google: GoogleIcon, microsoft: MicrosoftIcon };
const LAST_WAY_IN = new Set(['no_password', 'no_verified_email', 'disconnect_last']);

/** Where the provider sends the person back to: this page with the connections open. */
function connectCallbackUrl() {
  const url = new URL(window.location.href);
  url.searchParams.delete('error');
  url.searchParams.delete('error_process');
  url.searchParams.set('row', 'connections');
  return url.toString();
}

function returnedFromFailedConnect() {
  const params = new URLSearchParams(window.location.search);
  return params.get('error_process') === 'connect' && Boolean(params.get('error'));
}

function Connections({ providers }) {
  const { t, i18n } = useTranslation();
  const connections = useAccountResource('connections', fetchConnectedAccounts);
  const [asked, setAsked] = useState(null);
  const [busy, setBusy] = useState(false);
  const [connectFailed, setConnectFailed] = useState(returnedFromFailedConnect);
  const [error, setError] = useState(null);

  // Coming back with the browser's back button can restore the page with the buttons still locked.
  useEffect(() => {
    const unlock = (event) => {
      if (event.persisted) setBusy(false);
    };
    window.addEventListener('pageshow', unlock);
    return () => window.removeEventListener('pageshow', unlock);
  }, []);

  const connect = async (provider) => {
    // Stays locked while the browser leaves for the provider, so that no second flow starts.
    setBusy(true);
    setConnectFailed(false);
    setError(null);
    try {
      // The page is about to leave: confirming again happens first, and cancelling leaves the page as it was.
      if (!(await confirmBeforeLeaving())) {
        setBusy(false);
        return;
      }
      await startSocialLogin(provider, { process: 'connect', callbackUrl: connectCallbackUrl() });
    } catch (err) {
      setError(accountErrorText(i18n, err, 'MyAccount.CONNECT_FAILED', 'Auth.SOCIAL_LOGIN_FAILED'));
      setBusy(false);
    }
  };

  const disconnect = async ({ provider, uid }) => {
    setAsked(null);
    setBusy(true);
    setConnectFailed(false);
    setError(null);
    try {
      await disconnectAccount(provider, uid);
    } catch (err) {
      const lastWayIn = LAST_WAY_IN.has(err?.code);
      const refusal = t('MyAccount.DISCONNECT_LAST', { provider: providerName(provider) });
      setError(lastWayIn
        ? refusal
        : accountErrorText(i18n, err, 'MyAccount.DISCONNECT_FAILED', 'Auth.SOCIAL_DISCONNECT_FAILED'));
    } finally {
      await connections.reload();
      setBusy(false);
    }
  };

  if (connections.status !== 'ready') {
    return <AccountResourceNotice failed={connections.status === 'error'} onRetry={connections.reload} />;
  }

  const rows = providers.flatMap((provider) => {
    const accounts = connections.data.filter((account) => account.provider?.id === provider);
    if (accounts.length === 0) return [{ provider, account: null, several: false }];
    return accounts.map((account) => ({ provider, account, several: accounts.length > 1 }));
  });

  return (
    <Stack spacing={1.5}>
      {connectFailed && <Alert severity="error">{t('MyAccount.CONNECT_FAILED')}</Alert>}
      {error && <Alert severity="error">{error}</Alert>}
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {rows.map(({ provider, account, several }) => {
          const Icon = PROVIDER_ICONS[provider] || LinkIcon;
          const name = providerName(provider);
          // Several accounts of one provider are told apart by their own name.
          const accountName = several ? account.display || account.uid : null;
          const target = accountName ? `${name} (${accountName})` : name;
          return (
            <Box
              component="li"
              key={`${provider}:${account?.uid ?? ''}`}
              aria-label={name}
              sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, py: 1 }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                <Icon color="action" />
                <Box sx={{ minWidth: 0 }}>
                  <Typography fontWeight={600}>{name}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                    {t(account ? 'MyAccount.CONNECTED' : 'MyAccount.NOT_CONNECTED')}
                    {several && account.display ? ` · ${account.display}` : ''}
                  </Typography>
                </Box>
              </Box>
              {account ? (
                <Button
                  color="error"
                  size="small"
                  disabled={busy}
                  aria-label={`${t('MyAccount.DISCONNECT')}: ${target}`}
                  onClick={() => setAsked({ provider, uid: account.uid, accountName })}
                >
                  {t('MyAccount.DISCONNECT')}
                </Button>
              ) : (
                <Button
                  variant="outlined"
                  size="small"
                  disabled={busy}
                  aria-label={`${t('MyAccount.CONNECT')}: ${target}`}
                  onClick={() => connect(provider)}
                >
                  {t('MyAccount.CONNECT')}
                </Button>
              )}
            </Box>
          );
        })}
      </Box>
      {asked && (
        <AccountConfirmDialog
          title={t('MyAccount.DISCONNECT_TITLE')}
          text={t(asked.accountName ? 'MyAccount.DISCONNECT_TEXT_ONE_OF' : 'MyAccount.DISCONNECT_TEXT', {
            provider: providerName(asked.provider),
            account: asked.accountName,
          })}
          confirmLabel={t('MyAccount.DISCONNECT')}
          onCancel={() => setAsked(null)}
          onConfirm={() => disconnect(asked)}
        />
      )}
    </Stack>
  );
}

/** Google and Microsoft: the state, connecting and disconnecting. */
export function AccountConnectionSettings() {
  const { user, authMethods } = useContext(AuthContext);
  const { providers } = accountOffers(authMethods);
  if (!user || providers.length === 0) return null;
  return <Connections key={accountIdentity(user)} providers={providers} />;
}
