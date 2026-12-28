import React, { useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { AuthContext } from '../auth/AuthContext';
import { leaveAccountDeletedNotice } from '../auth/accountDeletedNotice';
import { AboveLabelField } from '../components/AboveLabelField';
import { PasswordField } from '../components/passwordFields';
import { GoogleSignIcon, MicrosoftSignIcon } from '../components/providerIcons';
import { withEmphasis } from '../layout/AuthCard';
import { resetComposerDrafts } from '../messaging/composerDrafts';
import { reportOfflineAccountEnded } from '../offline/data/sessionHook';
import { startSocialLogin } from '../utils/authService';
import { resolveErrorText } from '../utils/resolveErrorText';
import {
  confirmAccountDeletionWithPasskey,
  deleteOwnAccount,
  fetchAccountDeletion,
  prepareAccountDeletion,
  sendAccountDeletionCode,
} from './accountDeletionApi';
import { accountDayAndTime, accountIdentity, providerName } from './accountState';
import { useLoadOnReturn } from './useAccountResource';

export const ACCOUNT_DELETION_ROW = 'delete-account';

// Marks the round trip to Google or Microsoft. It is taken once, so that a reload of the return address sends no code.
const CONFIRMATION_KEY = 'ui-core:account-deletion-confirm';
const RETURN_PARAMS = ['confirm', 'error', 'error_process'];
// Codes of a provider return that mean: signed in, but not with a connected account.
const OTHER_ACCOUNT_CODES = new Set(['signup_available', 'no_account', 'invitation_pending', 'not_connected']);
const PROVIDER_ICONS = { google: GoogleSignIcon, microsoft: MicrosoftSignIcon };
const CODE_SX = {
  '& input': { letterSpacing: '.4em', fontSize: 20, textAlign: 'center', fontVariantNumeric: 'tabular-nums' },
};
function rememberConfirmation(provider, identity) {
  try {
    window.sessionStorage.setItem(CONFIRMATION_KEY, JSON.stringify({ provider, identity }));
  } catch {
    // Without storage the return sends no code by itself; "send a code" stays.
  }
}

function takeConfirmation() {
  try {
    const stored = window.sessionStorage.getItem(CONFIRMATION_KEY);
    window.sessionStorage.removeItem(CONFIRMATION_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

function confirmationCallbackUrl(provider) {
  const url = new URL(window.location.href);
  RETURN_PARAMS.forEach((name) => url.searchParams.delete(name));
  url.searchParams.set('row', ACCOUNT_DELETION_ROW);
  url.searchParams.set('confirm', provider);
  return url.toString();
}

/** No answer, or a server that broke down on the way: whether the account is gone is not known. */
function answerWasLost(err) {
  if (err?.code === 'Auth.ACCOUNT_DELETION_CHECK_FAILED') return false;
  // A 403 that is neither a code of the server nor the framework's own answer (a proxy page) tells nothing.
  if (err?.status === 403 && !err.raw?.code && !saysSignedOut(err)) return true;
  return err?.status == null || (err.status >= 500 && !String(err.code).startsWith('Auth.'));
}

/** A 403 without a code counts only when it is the framework's answer: an object with a string `detail`. */
function saysSignedOut(err) {
  if (err?.status === 401 || err?.code === 'not_authenticated') return true;
  return err?.status === 403 && !err.raw?.code && typeof err.raw?.detail === 'string';
}

/** Something open, a new address, or deleting not offered: no code is sent and nothing is offered. */
function isBlocked(info) {
  return (info.open_matters?.length > 0) || Boolean(info.available_from)
    || info.offered === false || info.can_delete === false;
}

function OpenMatters({ matters }) {
  const { t } = useTranslation();
  const idPrefix = useId();
  return (
    <div>
      <Typography>{t('MyAccount.DELETE_OPEN_INTRO')}</Typography>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, mt: 1, p: 0 }}>
        {matters.map((matter, index) => (
          <Box
            component="li"
            key={`${matter.code}:${matter.path}:${index}`}
            sx={{
              display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, py: 1, borderTop: index ? 1 : 0, borderColor: 'divider',
            }}
          >
            <Box sx={{ flex: '1 1 11rem', minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography id={`${idPrefix}-${index}`} fontWeight={600}>{matter.title}</Typography>
              <Typography variant="body2" color="text.secondary">{matter.summary}</Typography>
            </Box>
            <Box sx={{ flexShrink: 0 }}>
              <Button
                component={RouterLink}
                to={matter.path}
                variant="outlined"
                size="small"
                aria-describedby={`${idPrefix}-${index}`}
              >
                {matter.action_label}
              </Button>
            </Box>
          </Box>
        ))}
      </Box>
    </div>
  );
}

function DeletionSteps({ onSetPassword }) {
  const { t, i18n } = useTranslation();
  const { user, logout } = useContext(AuthContext);
  const [searchParams, setSearchParams] = useSearchParams();
  const errorId = useId();
  // What the address says on arrival from Google or Microsoft, read once.
  const [returned] = useState(() => (
    searchParams.has('confirm') ? { error: searchParams.get('error') } : null
  ));

  const [info, setInfo] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [step, setStep] = useState('start'); // 'start' | 'code'
  const [confirmedWith, setConfirmedWith] = useState(null);
  const [sent, setSent] = useState(null); // { count, minutes } of the code that is on its way
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState(null); // { text, field?: 'password' | 'code' }
  const [unsure, setUnsure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [focusOn, setFocusOn] = useState(null);

  const busyRef = useRef(false);
  const sequence = useRef(0);
  const passwordRef = useRef(null);
  const codeRef = useRef(null);
  const problemRef = useRef(null);
  const blockedRef = useRef(null);
  const codeAfterReturn = useRef(null);

  const load = useCallback(async () => {
    sequence.current += 1;
    const current = sequence.current;
    try {
      const data = await fetchAccountDeletion();
      if (current !== sequence.current) return;
      setInfo(data);
      setLoadError(null);
    } catch (err) {
      // An answer already on screen stays when only reading it again failed: the server decides again anyway.
      if (current === sequence.current) setLoadError(err);
    }
  }, []);

  useEffect(() => {
    load();
    return () => {
      sequence.current += 1;
    };
  }, [load]);

  const run = async (work) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await work();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const finishDeleted = async () => {
    leaveAccountDeletedNotice();
    resetComposerDrafts();
    // Nothing kept on the device and nothing on screen may outlive the account.
    await Promise.allSettled([reportOfflineAccountEnded(), logout?.({ accountDeleted: true })]);
    // A page the browser kept from before and restores with its back button is loaded anew.
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) window.location.reload();
    });
    window.location.replace('/login');
  };

  /** After a lost answer: asks the server again before anything is offered. */
  const checkWhetherDeleted = async () => {
    try {
      const data = await fetchAccountDeletion({ skipAuthRedirect: true });
      setInfo(data);
      setUnsure(false);
      setProblem({ text: t('MyAccount.DELETE_NOT_DELETED') });
      setFocusOn({ name: 'problem' });
    } catch (err) {
      if (saysSignedOut(err)) {
        await finishDeleted();
      } else if (!answerWasLost(err)) {
        // The server still knows the session, so the account is still there.
        setUnsure(false);
        setProblem({ text: t('MyAccount.DELETE_NOT_DELETED') });
        setFocusOn({ name: 'problem' });
      }
    }
  };

  const requestCode = async () => {
    setProblem(null);
    try {
      const data = await sendAccountDeletionCode();
      setStep('code');
      setCode('');
      setSent((previous) => ({
        count: (previous?.count || 0) + 1,
        minutes: Math.round((data?.expires_in || 600) / 60),
      }));
      setFocusOn({ name: info?.confirmation.method === 'password' && !password ? 'password' : 'code' });
    } catch (err) {
      setSent(null);
      setProblem({ text: resolveErrorText(i18n, err, 'MyAccount.DELETE_SEND_FAILED') });
    }
  };

  const confirmFailed = (err) => {
    // The server's view of how to confirm has changed: read it again.
    if (err?.code === 'Auth.ACCOUNT_DELETION_CONFIRM_WITH_PASSWORD'
      || err?.code === 'Auth.ACCOUNT_DELETION_NO_CONFIRMATION_METHOD') load();
    setProblem({ text: resolveErrorText(i18n, err, 'MyAccount.DELETE_PREPARE_FAILED') });
  };

  const confirmWithProvider = async (provider) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setProblem(null);
    try {
      await prepareAccountDeletion();
      rememberConfirmation(provider, accountIdentity(user));
      // The browser leaves the page, so the buttons stay locked.
      await startSocialLogin(provider, { process: 'login', callbackUrl: confirmationCallbackUrl(provider) });
    } catch (err) {
      takeConfirmation();
      confirmFailed(err);
      busyRef.current = false;
      setBusy(false);
    }
  };

  const confirmWithPasskey = () => run(async () => {
    setProblem(null);
    try {
      await prepareAccountDeletion();
      await confirmAccountDeletionWithPasskey();
    } catch (err) {
      confirmFailed(err);
      return;
    }
    setStep('code');
    setConfirmedWith('Passkey');
    await requestCode();
  });

  const deleteFailed = async (err) => {
    if (err?.code === 'Auth.ACCOUNT_ALREADY_DELETED') {
      await finishDeleted();
      return;
    }
    if (answerWasLost(err)) {
      setUnsure(true);
      await checkWhetherDeleted();
      return;
    }
    const text = resolveErrorText(i18n, err, 'MyAccount.DELETE_FAILED');
    switch (err.code) {
      case 'Auth.ACCOUNT_DELETION_PASSWORD_INVALID':
      case 'Auth.ACCOUNT_DELETION_PASSWORD_REQUIRED':
        setPassword('');
        setProblem({ text, field: 'password' });
        setFocusOn({ name: 'password' });
        break;
      case 'Auth.ACCOUNT_DELETION_CODE_EXPIRED':
      case 'Auth.ACCOUNT_DELETION_CODE_TOO_MANY_TRIES':
        setCode('');
      // falls through
      case 'Auth.ACCOUNT_DELETION_CODE_INVALID':
      case 'Auth.ACCOUNT_DELETION_CODE_REQUIRED':
        setProblem({ text, field: 'code' });
        setFocusOn({ name: 'code' });
        break;
      case 'Auth.ACCOUNT_DELETION_CONFIRMATION_REQUIRED':
        setStep('start');
        setConfirmedWith(null);
        setSent(null);
        setCode('');
        setProblem({ text });
        setFocusOn({ name: 'problem' });
        break;
      case 'Auth.ACCOUNT_DELETION_OPEN_MATTERS': {
        const open = err.raw?.open_matters;
        // Without the data the list cannot be shown: the form stays and the sentence of the code is the problem.
        if (Array.isArray(open) && open.length > 0) {
          setInfo((previous) => ({ ...previous, can_delete: false, open_matters: open }));
          setFocusOn({ name: 'blocked' });
        } else {
          setProblem({ text });
          setFocusOn({ name: 'problem' });
        }
        break;
      }
      case 'Auth.ACCOUNT_DELETION_NEW_ADDRESS': {
        const from = err.raw?.available_from;
        if (from) {
          setInfo((previous) => ({ ...previous, can_delete: false, available_from: from }));
          setFocusOn({ name: 'blocked' });
        } else {
          setProblem({ text });
          setFocusOn({ name: 'problem' });
        }
        break;
      }
      default:
        setProblem({ text });
        setFocusOn({ name: 'problem' });
    }
  };

  // The one way to delete: the red button, and Enter in either field.
  const submit = (event) => {
    event.preventDefault();
    run(async () => {
      setProblem(null);
      try {
        await deleteOwnAccount(info.confirmation.method === 'password' ? { password, code } : { code });
      } catch (err) {
        await deleteFailed(err);
        return;
      }
      await finishDeleted();
    });
  };

  // Coming back asks again what is open; after a lost answer, whether the account is still there.
  useLoadOnReturn(unsure ? () => run(checkWhetherDeleted) : load);

  // Back from Google or Microsoft: say what came of it, and send the code once after a success.
  useEffect(() => {
    if (!returned) return;
    const next = new URLSearchParams(searchParams);
    RETURN_PARAMS.forEach((name) => next.delete(name));
    setSearchParams(next, { replace: true, preventScrollReset: true });

    const asked = takeConfirmation();
    if (!asked) return;
    const provider = providerName(asked.provider);
    const values = { provider, interpolation: { escapeValue: false } };
    if (asked.identity !== accountIdentity(user)) {
      setProblem({ text: t('MyAccount.DELETE_SIGNED_IN_AS_OTHER') });
    } else if (returned.error) {
      let key = 'MyAccount.DELETE_CONFIRM_FAILED';
      if (returned.error === 'cancelled') key = 'MyAccount.DELETE_CONFIRM_CANCELLED';
      else if (OTHER_ACCOUNT_CODES.has(returned.error)) key = 'MyAccount.DELETE_CONFIRM_OTHER_ACCOUNT';
      setProblem({ text: t(key, values) });
    } else {
      // The code waits for the state of the server: something may have become open meanwhile.
      codeAfterReturn.current = provider;
    }
  }, []);

  // The one code after a confirmation that succeeded, sent when the state has arrived and nothing blocks.
  useEffect(() => {
    const provider = codeAfterReturn.current;
    if (!provider || (!info && !loadError)) return;
    codeAfterReturn.current = null;
    if (!info || isBlocked(info)) return;
    setStep('code');
    setConfirmedWith(provider);
    run(requestCode);
  }, [info, loadError]);

  // Coming back from the provider with the browser's back button can restore the page as it was left: still locked.
  useEffect(() => {
    const restored = (event) => {
      if (!event.persisted) return;
      busyRef.current = false;
      setBusy(false);
    };
    window.addEventListener('pageshow', restored);
    return () => window.removeEventListener('pageshow', restored);
  }, []);

  useEffect(() => {
    if (!focusOn || busy) return;
    const target = { password: passwordRef, code: codeRef, problem: problemRef, blocked: blockedRef }[focusOn.name];
    if (!target.current) return;
    target.current.focus();
    setFocusOn(null);
  }, [focusOn, busy, info, unsure]);

  if (unsure) {
    return (
      <Stack spacing={1.5} alignItems="flex-start">
        <Alert severity="warning">{t('MyAccount.DELETE_UNKNOWN')}</Alert>
        <Button variant="outlined" disabled={busy} onClick={() => run(checkWhetherDeleted)}>
          {t('MyAccount.DELETE_CHECK_AGAIN')}
        </Button>
      </Stack>
    );
  }

  if (!info) {
    if (!loadError) {
      return (
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <CircularProgress size={24} aria-label={t('MyAccount.STATE_LOADING')} />
        </Box>
      );
    }
    // Asking again does not help a session that may not delete.
    const final = loadError.status === 403 || loadError.status === 404;
    return (
      <Alert
        severity="error"
        action={final ? undefined : <Button color="inherit" onClick={() => load()}>{t('MyAccount.RETRY')}</Button>}
      >
        {resolveErrorText(i18n, loadError, 'MyAccount.LOAD_FAILED')}
      </Alert>
    );
  }

  const matters = info.open_matters || [];
  if (matters.length > 0 || info.available_from) {
    const from = accountDayAndTime(info.available_from, i18n.language);
    return (
      <Stack ref={blockedRef} tabIndex={-1} spacing={1.5} sx={{ outline: 'none' }}>
        {info.available_from && (
          <Alert severity="info">
            {from
              ? t('MyAccount.DELETE_NEW_ADDRESS', { ...from, interpolation: { escapeValue: false } })
              : t('Auth.ACCOUNT_DELETION_NEW_ADDRESS')}
          </Alert>
        )}
        {matters.length > 0 && <OpenMatters matters={matters} />}
      </Stack>
    );
  }
  if (info.offered === false || info.can_delete === false) {
    return (
      <Alert severity="info">
        {t(info.offered === false ? 'Auth.ACCOUNT_DELETION_NOT_OFFERED' : 'Auth.ACCOUNT_DELETION_BLOCKED')}
      </Alert>
    );
  }

  /** A sentence that names the address of the account, the address set in bold. */
  const withAddress = (key, values) => withEmphasis(
    t(key, { ...values, email: user.email, interpolation: { escapeValue: false } }),
    user.email,
  );
  const sentText = () => (confirmedWith
    ? withAddress('MyAccount.DELETE_CONFIRMED_CODE_SENT', {
      provider: confirmedWith,
      minutes: Math.round((info.confirmation.window_seconds || 300) / 60),
    })
    : withAddress('MyAccount.DELETE_CODE_SENT', { minutes: sent.minutes }));

  const needsPassword = info.confirmation.method === 'password';
  const providers = needsPassword ? [] : (info.confirmation.providers || []);
  const passkey = !needsPassword && Boolean(info.confirmation.passkey);
  const noWayToConfirm = !needsPassword && providers.length === 0 && !passkey;
  const problemAlert = problem && (
    <Alert id={errorId} ref={problemRef} tabIndex={-1} severity="error">{problem.text}</Alert>
  );
  const describes = (field) => (problem?.field === field ? errorId : undefined);

  let body;
  if (noWayToConfirm) {
    body = (
      <>
        {problemAlert}
        <Typography>{t(onSetPassword ? 'MyAccount.DELETE_SET_PASSWORD_FIRST' : 'MyAccount.DELETE_NO_CONFIRMATION')}</Typography>
        {onSetPassword && (
          <Box>
            <Button variant="outlined" onClick={onSetPassword}>{t('MyAccount.DELETE_SET_PASSWORD_BUTTON')}</Button>
          </Box>
        )}
      </>
    );
  } else if (step === 'start') {
    body = (
      <>
        {problemAlert}
        <Typography sx={{ overflowWrap: 'anywhere' }}>
          {withAddress(needsPassword ? 'MyAccount.DELETE_NEEDS_PASSWORD_AND_CODE' : 'MyAccount.DELETE_CONFIRM_FIRST')}
        </Typography>
        <Stack direction="row" flexWrap="wrap" gap={1}>
          {needsPassword && (
            <Button variant="outlined" disabled={busy} onClick={() => run(requestCode)}>
              {t('MyAccount.DELETE_SEND_CODE')}
            </Button>
          )}
          {providers.map((provider) => {
            const Icon = PROVIDER_ICONS[provider];
            return (
              <Button
                key={provider}
                variant="outlined"
                disabled={busy}
                startIcon={Icon ? <Icon /> : undefined}
                onClick={() => confirmWithProvider(provider)}
              >
                {t('MyAccount.DELETE_CONFIRM_WITH', { provider: providerName(provider) })}
              </Button>
            );
          })}
          {passkey && (
            <Button variant="outlined" disabled={busy} onClick={confirmWithPasskey}>
              {t('MyAccount.DELETE_CONFIRM_PASSKEY')}
            </Button>
          )}
        </Stack>
      </>
    );
  } else {
    body = (
      <Box component="form" noValidate onSubmit={submit} sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'minmax(0, 1fr)' }}>
        {!problem && sent && (
          <Alert key={sent.count} severity="success" role="status">
            <Box component="span" sx={{ overflowWrap: 'anywhere' }}>{sentText()}</Box>
          </Alert>
        )}
        {!problem && !sent && confirmedWith && (
          <Alert severity="success" role="status">
            {t('MyAccount.DELETE_CONFIRMED', { provider: confirmedWith })}
          </Alert>
        )}
        {problemAlert}
        {needsPassword && (
          <PasswordField
            label={t('MyAccount.DELETE_PASSWORD_LABEL')}
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            inputRef={passwordRef}
            error={problem?.field === 'password'}
            htmlInput={{ 'aria-describedby': describes('password') }}
          />
        )}
        <AboveLabelField
          label={t('MyAccount.DELETE_CODE_LABEL')}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          inputRef={codeRef}
          error={problem?.field === 'code'}
          sx={CODE_SX}
          slotProps={{ htmlInput: { inputMode: 'numeric', autoComplete: 'one-time-code', 'aria-describedby': describes('code') } }}
        />
        <Stack direction="row" flexWrap="wrap" gap={1}>
          <Button type="submit" variant="contained" color="error" disabled={busy}>
            {t('MyAccount.DELETE_BUTTON')}
          </Button>
          <Button type="button" variant="text" disabled={busy} onClick={() => run(requestCode)}>
            {t('MyAccount.DELETE_SEND_NEW_CODE')}
          </Button>
        </Stack>
      </Box>
    );
  }

  return (
    <Stack spacing={1.5}>
      <Typography>{[...(info.deleted || []), t('MyAccount.DELETE_IRREVERSIBLE')].join(' ')}</Typography>
      {info.kept?.length > 0 && <Typography color="text.secondary">{info.kept.join(' ')}</Typography>}
      {body}
    </Stack>
  );
}

/**
 * "Delete account" in its row of "My account". The server decides what is offered; a code is only sent by the button or
 * by the return from a confirmation that succeeded. `onSetPassword` leads an account that cannot confirm to its
 * password, when the app lets passwords be set.
 */
export function AccountDeletionSettings({ onSetPassword }) {
  const { t } = useTranslation();
  const { user } = useContext(AuthContext);
  // The code goes by mail, and the server does not say in advance that there is nowhere to send it.
  if (!user?.email) return <Alert severity="info">{t('MyAccount.DELETE_NO_EMAIL')}</Alert>;
  return <DeletionSteps onSetPassword={onSetPassword} />;
}
