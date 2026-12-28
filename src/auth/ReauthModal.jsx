import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { confirmAccountDeletionWithPasskey } from '../account/accountDeletionApi';
import { AboveLabelField } from '../components/AboveLabelField';
import { PasswordField } from '../components/passwordFields';
import { withEmphasis } from '../layout/AuthCard';
import { rejectReauth, resolveReauth, subscribe } from './reauth';
import {
  confirmAppCode,
  confirmMailCode,
  confirmWithPassword,
  refusalKind,
  requestMailCode,
} from './reauthApi';
import { chooseRecipient, orderedWays } from './reauthWays';

// The drawing (`account-prototype.html`, `.dialog.ask`): 444px wide, `calc(100% - 32px)` below `sm`; title, sentence or
// message, field, other ways and buttons 16px apart.
export const REAUTH_MODAL_PAPER_SX = {
  m: { xs: 2, sm: 4 },
  width: { xs: 'calc(100% - 32px)', sm: 'calc(100% - 64px)' },
  maxWidth: { xs: 'none', sm: 444 },
  maxHeight: { xs: 'calc(100% - 32px)', sm: 'calc(100% - 64px)' },
};
export const REAUTH_MODAL_CONTENT_SX = {
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  pt: 0,
  pb: 2,
  overflowWrap: 'anywhere',
};
export const REAUTH_MODAL_ACTIONS_SX = { px: 3, pt: 0, pb: 1.5 };
// One way per row, the text on the left edge of the content (the button padding is taken back).
export const REAUTH_MODAL_WAYS_SX = { display: 'grid', justifyItems: 'start', mt: -1, mb: -1, ml: -1 };
export const REAUTH_MODAL_CODE_SX = {
  '& input': {
    textAlign: 'center',
    fontSize: '20px',
    letterSpacing: '.4em',
    fontVariantNumeric: 'tabular-nums',
  },
};

const WAY_BUTTONS = {
  password: 'Auth.REAUTH_WITH_PASSWORD',
  mail: 'Auth.REAUTH_WITH_MAIL',
  app: 'Auth.REAUTH_WITH_APP',
  passkey: 'Auth.REAUTH_WITH_PASSKEY',
  recovery: 'Auth.REAUTH_WITH_RECOVERY',
};
const CODE_FIELD_LABELS = {
  code: 'Auth.REAUTH_MAIL_CODE_LABEL',
  app: 'Auth.REAUTH_APP_CODE_LABEL',
  recovery: 'Auth.REAUTH_RECOVERY_CODE_LABEL',
};
const PASSKEY_TEXTS = ['Auth.PASSKEY_CANCELLED', 'Auth.PASSKEY_NOT_SUPPORTED'];
const REFUSALS = {
  limit: 'Auth.REAUTH_TOO_MANY',
  expired: 'Auth.REAUTH_CODE_EXPIRED',
  failed: 'Auth.REAUTH_ERROR',
};

/** `accountEmail`: the address of the account, which a code goes to when the server lists it among the recipients. */
export function ReauthModal({ accountEmail }) {
  const { t } = useTranslation();
  const errorId = useId();
  const [ways, setWays] = useState(null);
  const [view, setView] = useState('none'); // 'password' | 'mail' | 'code' | 'app' | 'passkey' | 'none'
  const [recipient, setRecipient] = useState(null);
  const [mailSent, setMailSent] = useState(false);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState(null); // { text, field?: 'password' | 'code' }
  const [busy, setBusy] = useState(false);
  const [focusOn, setFocusOn] = useState(null);
  // The content of the dialog mounts in a portal after the effects of the first render; its form tells when it is there.
  const [formNode, setFormNode] = useState(null);
  const busyRef = useRef(false);
  const passwordRef = useRef(null);
  const codeRef = useRef(null);
  const primaryRef = useRef(null);

  // Read through a ref: a refreshed signed-in user while the dialog is open must not resubscribe, which resets the view.
  const accountEmailRef = useRef(accountEmail);
  accountEmailRef.current = accountEmail;

  useEffect(() => subscribe((active, asked) => {
    if (!active) {
      setWays(null);
      setPassword('');
      setCode('');
      setProblem(null);
      setBusy(false);
      busyRef.current = false;
      return;
    }
    const first = orderedWays(asked)[0];
    setWays(asked);
    setView(first || 'none');
    setRecipient(chooseRecipient(asked.recipients, accountEmailRef.current));
    setMailSent(false);
    setPassword('');
    setCode('');
    setProblem(null);
    setFocusOn('field');
  }), []);

  // Focus follows the state: the field the person types in, else the main button; a problem is read out by its alert.
  useEffect(() => {
    if (!focusOn || busy || !ways || !formNode) return;
    const target = {
      password: passwordRef,
      code: codeRef,
      app: codeRef,
      recovery: codeRef,
      mail: primaryRef,
      passkey: primaryRef,
      none: primaryRef,
    };
    const ref = problem?.field === 'password' ? passwordRef : target[view === 'code' ? 'code' : view];
    if (ref?.current) {
      ref.current.focus();
      setFocusOn(null);
    }
  }, [focusOn, busy, ways, view, problem, formNode]);

  const run = async (work) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const refuse = (error, field) => {
    const kind = refusalKind(error, { mailCode: view === 'code' });
    if (kind === 'wrong') {
      if (field === 'password') setPassword('');
      setProblem({ text: t(field === 'password' ? 'Auth.REAUTH_FAILED' : 'Auth.REAUTH_CODE_WRONG'), field });
    } else if (kind === 'expired' && view !== 'code') {
      // "No longer valid" on the password or the app code: «Neuen Code senden» exists only for the code from the mail.
      setProblem({ text: t(REFUSALS.failed) });
    } else {
      if (kind === 'expired') setCode('');
      setProblem({ text: t(REFUSALS[kind]), field: kind === 'expired' ? 'code' : undefined });
    }
    setFocusOn('field');
  };

  const sendCode = () => run(async () => {
    try {
      await requestMailCode(recipient);
    } catch (error) {
      const kind = refusalKind(error);
      setProblem({ text: t(kind === 'limit' ? 'Auth.REAUTH_TOO_MANY' : 'Auth.REAUTH_SEND_FAILED') });
      return;
    }
    setView('code');
    setMailSent(true);
    setCode('');
    setFocusOn('field');
  });

  const confirmWithPasskey = () => run(async () => {
    try {
      await confirmAccountDeletionWithPasskey();
    } catch (error) {
      // Only the texts about the passkey itself; the text of any other failure is the neutral one of this dialog.
      setProblem({ text: t(PASSKEY_TEXTS.includes(error?.code) ? error.code : 'Auth.REAUTH_ERROR') });
      setFocusOn('field');
      return;
    }
    resolveReauth();
  });

  const submit = (event) => {
    event.preventDefault();
    if (view === 'mail') return sendCode();
    if (view === 'passkey') return confirmWithPasskey();
    const field = view === 'password' ? 'password' : 'code';
    // An empty field sends nothing and puts the focus into the field.
    if (!(view === 'password' ? password : code.trim())) {
      (view === 'password' ? passwordRef : codeRef).current?.focus();
      return undefined;
    }
    const calls = {
      password: () => confirmWithPassword(password),
      code: () => confirmMailCode(code.trim()),
      app: () => confirmAppCode(code.trim()),
      recovery: () => confirmAppCode(code.trim()),
    };
    return run(async () => {
      try {
        await calls[view]();
      } catch (error) {
        refuse(error, field);
        return;
      }
      resolveReauth();
    });
  };

  const switchTo = (way) => {
    if (busyRef.current) return;
    if (way === 'passkey') {
      confirmWithPasskey();
      return;
    }
    setProblem(null);
    setCode('');
    setView(way === 'mail' && mailSent ? 'code' : way);
    setFocusOn('field');
  };

  const cancel = () => {
    if (busyRef.current) return;
    rejectReauth(new Error('cancelled'));
  };

  const open = ways !== null;
  const offered = ways ? orderedWays(ways) : [];
  const current = view === 'code' ? 'mail' : view;
  const others = offered.filter((way) => way !== current);
  const hasCodeField = view === 'code' || view === 'app' || view === 'recovery';
  const title = t(view === 'none' ? 'Auth.REAUTH_NONE_TITLE' : 'Auth.REAUTH_TITLE');
  const address = (key) => withEmphasis(
    t(key, { email: recipient, interpolation: { escapeValue: false } }),
    recipient,
  );

  let submitLabel = t('Auth.REAUTH_CONTINUE');
  if (view === 'mail') submitLabel = t('Auth.REAUTH_SEND_CODE');
  if (view === 'passkey') submitLabel = t('Auth.REAUTH_WITH_PASSKEY');

  return (
    <Dialog open={open} onClose={cancel} slotProps={{ paper: { sx: REAUTH_MODAL_PAPER_SX } }}>
      <form ref={setFormNode} onSubmit={submit} noValidate>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent sx={REAUTH_MODAL_CONTENT_SX}>
          {problem && (
            <Alert id={errorId} role="alert" severity="error">{problem.text}</Alert>
          )}
          {view === 'code' && !problem && (
            <Alert severity="success" role="status">
              <Box component="span" sx={{ overflowWrap: 'anywhere' }}>{address('Auth.REAUTH_CODE_SENT')}</Box>
            </Alert>
          )}
          {view === 'password' && (
            <>
              {!problem && <Typography color="text.secondary">{t('Auth.REAUTH_SUBTITLE')}</Typography>}
              <PasswordField
                label={t('Auth.LOGIN_PASSWORD_LABEL')}
                value={password}
                onChange={setPassword}
                autoComplete="current-password"
                inputRef={passwordRef}
                disabled={busy}
                error={problem?.field === 'password'}
                htmlInput={{ 'aria-describedby': problem?.field === 'password' ? errorId : undefined }}
              />
            </>
          )}
          {view === 'mail' && (
            <Typography color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              {address('Auth.REAUTH_MAIL_HINT')}
            </Typography>
          )}
          {view === 'passkey' && <Typography color="text.secondary">{t('Auth.REAUTH_PASSKEY_HINT')}</Typography>}
          {view === 'none' && <Typography>{t('Auth.REAUTH_NONE_TEXT')}</Typography>}
          {hasCodeField && (
            <>
              {view === 'app' && !problem && (
                <Typography color="text.secondary">{t('Auth.REAUTH_APP_HINT')}</Typography>
              )}
              {view === 'recovery' && !problem && (
                <Typography color="text.secondary">{t('Auth.REAUTH_RECOVERY_HINT')}</Typography>
              )}
              <AboveLabelField
                label={t(CODE_FIELD_LABELS[view])}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                inputRef={codeRef}
                disabled={busy}
                error={problem?.field === 'code'}
                sx={REAUTH_MODAL_CODE_SX}
                slotProps={{
                  htmlInput: {
                    autoComplete: 'one-time-code',
                    autoCapitalize: 'off',
                    spellCheck: false,
                    'aria-describedby': problem?.field === 'code' ? errorId : undefined,
                  },
                }}
              />
            </>
          )}
          {(others.length > 0 || view === 'code') && (
            <Box sx={REAUTH_MODAL_WAYS_SX}>
              {view === 'code' && (
                <Button disabled={busy} onClick={sendCode}>{t('Auth.REAUTH_NEW_CODE')}</Button>
              )}
              {others.map((way) => (
                <Button key={way} disabled={busy} onClick={() => switchTo(way)}>
                  {t(WAY_BUTTONS[way])}
                </Button>
              ))}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={REAUTH_MODAL_ACTIONS_SX}>
          {view === 'none' ? (
            <Button ref={primaryRef} onClick={cancel}>{t('Auth.REAUTH_CLOSE')}</Button>
          ) : (
            <>
              <Button onClick={cancel} disabled={busy}>{t('Auth.MFA_TOTP_CANCEL_BUTTON')}</Button>
              <Button
                ref={primaryRef}
                type="submit"
                variant="contained"
                disabled={busy}
              >
                {submitLabel}
              </Button>
            </>
          )}
        </DialogActions>
      </form>
    </Dialog>
  );
}
