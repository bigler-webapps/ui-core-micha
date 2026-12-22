import React, { useContext, useState } from 'react';
import { Alert, Box, Button, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import { useTranslation } from 'react-i18next';

import { AuthContext } from '../auth/AuthContext';
import { deletePasskey, fetchAuthenticators, fetchPasskeys } from '../auth/authApi';
import { registerPasskey } from '../utils/authService';
import { AccountConfirmDialog } from './AccountConfirmDialog';
import { accountErrorText } from './accountErrorText';
import { AccountResourceNotice } from './AccountResourceNotice';
import { useAccountResource } from './useAccountResource';
import { accountIdentity, accountOffers, deviceName, formatAccountDate, isSecondFactorRequired } from './accountState';

const hasTotp = (list) => Boolean(list?.some((item) => item.type === 'totp'));

function Passkeys() {
  const { t, i18n } = useTranslation();
  const { user, authMethods, refreshUser } = useContext(AuthContext);
  const required = isSecondFactorRequired(user, authMethods);
  const passkeys = useAccountResource('passkeys', fetchPasskeys);
  // Needed to know whether an authenticator app remains as a second factor, required or not.
  const authenticators = useAccountResource('authenticators', fetchAuthenticators);

  const [asked, setAsked] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  const supported = typeof window !== 'undefined' && Boolean(window.PublicKeyCredential);

  const afterChange = async () => {
    await Promise.all([passkeys.reload(), authenticators.reload()]);
    try {
      await refreshUser?.();
    } catch {
      // The account state is read again with the next request.
    }
  };

  const add = async () => {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await registerPasskey(deviceName());
      setMessage(t('MyAccount.PASSKEY_ADDED'));
    } catch (err) {
      const cancelled = err?.message === 'Auth.PASSKEY_CANCELLED';
      setError(cancelled
        ? t('MyAccount.PASSKEY_CANCELLED')
        : accountErrorText(i18n, err, 'MyAccount.PASSKEY_ADD_FAILED', 'Auth.PASSKEY_CREATE_FAILED'));
    } finally {
      await afterChange();
      setBusy(false);
    }
  };

  const remove = async (passkey) => {
    setAsked(null);
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      if (required) {
        // Look again before removing: another factor may be gone since the list was read.
        const [fresh, factors] = await Promise.all([passkeys.reload(), authenticators.reload()]);
        if (!fresh || (fresh.length <= 1 && !hasTotp(factors))) return;
      }
      await deletePasskey(passkey.id);
      setMessage(t('MyAccount.PASSKEY_REMOVED'));
    } catch (err) {
      setError(accountErrorText(i18n, err, 'MyAccount.PASSKEY_REMOVE_FAILED', 'Auth.PASSKEY_DELETE_FAILED'));
    } finally {
      await afterChange();
      setBusy(false);
    }
  };

  if (passkeys.status !== 'ready') {
    return <AccountResourceNotice failed={passkeys.status === 'error'} onRetry={passkeys.reload} />;
  }

  const list = passkeys.data;
  // With one passkey left, what removing it means depends on the authenticator app: claim nothing until it is known.
  const factorUnknown = list.length === 1 && authenticators.status !== 'ready';
  const lastSecondStep = list.length === 1 && authenticators.status === 'ready' && !hasTotp(authenticators.data);
  const onlySecondFactor = required && lastSecondStep;
  const removable = !factorUnknown && !onlySecondFactor;

  const usedText = (passkey) => {
    const lastUsed = formatAccountDate(passkey.last_used_at, i18n.language);
    if (lastUsed) return t('MyAccount.PASSKEY_LAST_USED', { date: lastUsed });
    const created = formatAccountDate(passkey.created_at, i18n.language);
    return created ? t('MyAccount.PASSKEY_ADDED_ON', { date: created }) : '';
  };

  return (
    <Stack spacing={1.5} alignItems="flex-start">
      <Typography>{t('MyAccount.PASSKEYS_INTRO')}</Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {message && <Alert severity="success" role="status">{message}</Alert>}
      {list.length > 0 && (
        <Box component="ul" sx={{ alignSelf: 'stretch', m: 0, p: 0, listStyle: 'none' }}>
          {list.map((passkey) => {
            const name = passkey.name || t('MyAccount.PASSKEY_UNNAMED');
            const removeLabel = t('MyAccount.PASSKEY_REMOVE_LABEL', { name });
            return (
              <Box component="li" key={passkey.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, py: 0.5 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{name}</Typography>
                  <Typography variant="body2" color="text.secondary">{usedText(passkey)}</Typography>
                </Box>
                {removable && (
                  <Tooltip title={removeLabel}>
                    <span>
                      <IconButton aria-label={removeLabel} onClick={() => setAsked(passkey)} disabled={busy}>
                        <DeleteOutlinedIcon />
                      </IconButton>
                    </span>
                  </Tooltip>
                )}
              </Box>
            );
          })}
        </Box>
      )}
      {factorUnknown && (
        <Box sx={{ alignSelf: 'stretch' }}>
          <AccountResourceNotice failed={authenticators.status === 'error'} onRetry={authenticators.reload} />
        </Box>
      )}
      {onlySecondFactor && (
        <Typography variant="body2" color="text.secondary">{t('MyAccount.PASSKEY_REQUIRED')}</Typography>
      )}
      {supported ? (
        <Button variant="outlined" startIcon={<AddIcon />} onClick={add} disabled={busy}>{t('MyAccount.PASSKEY_ADD')}</Button>
      ) : (
        <Alert severity="info">{t('MyAccount.PASSKEY_UNSUPPORTED')}</Alert>
      )}
      {asked && !factorUnknown && (
        <AccountConfirmDialog
          title={t('MyAccount.PASSKEY_REMOVE_TITLE')}
          text={t(lastSecondStep ? 'MyAccount.PASSKEY_REMOVE_TEXT_LAST' : 'MyAccount.PASSKEY_REMOVE_TEXT')}
          confirmLabel={t('MyAccount.PASSKEY_REMOVE_CONFIRM')}
          onCancel={() => setAsked(null)}
          onConfirm={() => remove(asked)}
        />
      )}
    </Stack>
  );
}

/** The passkeys of the signed-in person: list, add, remove. */
export function AccountPasskeySettings() {
  const { user, authMethods } = useContext(AuthContext);
  if (!user || !accountOffers(authMethods).passkeys) return null;
  return <Passkeys key={accountIdentity(user)} />;
}
