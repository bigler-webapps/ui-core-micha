import React, {
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Alert, Box, Button, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { AuthContext } from '../auth/AuthContext';
import { submitRegistrationRequest } from '../auth/authApi';
import { AuthBackButton, AuthCard, AuthFootAction, AuthSection } from '../layout/AuthCard';
import { AboveLabelField } from './AboveLabelField';
import { TurnstileWidget } from './TurnstileWidget';
import { GoogleSignUp } from './GoogleSignUp';
import { MailSentNotice } from './MailSentNotice';
import { RegistrationLinkExpired } from './RegistrationLinkExpired';
import { GoogleSignIcon } from './providerIcons';
import { startSocialLogin } from '../utils/authService';
import { sanitizeContinuation } from '../utils/continuation';
import { resolveErrorText } from '../utils/resolveErrorText';
import { namedEndings, registrationRules } from '../utils/signupRules';

const TURNSTILE_SIGNUP_MODES = new Set([
  'self_signup_open',
  'self_signup_email_domain',
]);

// Refusals that mean the registration link itself no longer works.
const DEAD_LINK_CODES = new Set([
  'Auth.SIGNUP_QR_EXPIRED',
  'Auth.SIGNUP_QR_INVALID',
  'Auth.QR_TOKEN_EXHAUSTED',
  'Auth.SELF_SIGNUP_DISABLED',
]);

const googleReturned = () => typeof window !== 'undefined'
  && new URLSearchParams(window.location.search).get('error') === 'signup_available';

/**
 * The registration shared by SignUpPage (`pageMode`: card, title and the way to the sign-in) and
 * SignUpContent. It asks for what the rules of the app need; see SignUpContent for the props.
 */
export function SignUpFlow({
  pageMode = false,
  onGoToLogin,
  registrationContextToken = '',
  preferredSignupMode,
  onModeChange,
  onSubmitted,
  showProviders = false,
  continuation,
  renderAdditionalField,
  additionalRegistrationData,
}) {
  const { t, i18n } = useTranslation();
  const { authMethods, login } = useContext(AuthContext) || {};
  const Frame = pageMode ? AuthCard : AuthSection;

  const [email, setEmail] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [codeAsked, setCodeAsked] = useState(false);
  const [linkDropped, setLinkDropped] = useState(false);
  const [linkDead, setLinkDead] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(null); // { key, email, mode }
  const [error, setError] = useState(null); // { text, address: the address is the reason }
  const [turnstileToken, setTurnstileToken] = useState('');
  const [providerTransition, setProviderTransition] = useState(false);
  const [confirmingGoogle, setConfirmingGoogle] = useState(() => !pageMode && showProviders && googleReturned());
  const turnstileWidgetRef = useRef(null);
  const errorId = useId();

  const rules = registrationRules(authMethods, preferredSignupMode);
  const byLink = Boolean(registrationContextToken) && !linkDropped;
  const codeShown = !byLink && (rules.codeRequired || (rules.codeOffered && (rules.codeFirst || codeAsked)));
  let mode = codeShown ? 'self_signup_access_code' : rules.mode;
  if (byLink) mode = 'self_signup_qr';

  const turnstileRequired = Boolean(authMethods?.turnstile_site_key)
    && TURNSTILE_SIGNUP_MODES.has(mode);
  // Google brings no fields of the host along, so it is not offered where the host asks for some,
  // and it would drop an access code the person typed.
  const googleOffered = showProviders
    && !byLink
    && rules.open
    && !accessCode
    && !renderAdditionalField
    && !additionalRegistrationData
    && Boolean(authMethods?.social_login)
    && Boolean(authMethods?.social_providers?.includes('google'));

  // Coming back with the browser's back button can restore the page as it was left: still redirecting.
  useEffect(() => {
    const restored = (event) => {
      if (event.persisted) setProviderTransition(false);
    };
    window.addEventListener('pageshow', restored);
    return () => window.removeEventListener('pageshow', restored);
  }, []);

  useEffect(() => {
    if (mode) onModeChange?.(mode);
  }, [mode]);

  useEffect(() => {
    setTurnstileToken('');
  }, [mode, authMethods?.turnstile_site_key]);

  const send = (address, sendMode) => submitRegistrationRequest({
    email: address,
    mode: sendMode,
    accessCode: sendMode === 'self_signup_access_code' ? accessCode : '',
    registrationContextToken: sendMode === 'self_signup_qr' ? registrationContextToken : null,
    turnstileToken: turnstileRequired ? turnstileToken : undefined,
    ...(additionalRegistrationData ? { additionalRegistrationData } : {}),
  });

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);

    if (!email) {
      setError({ text: t('Auth.EMAIL_REQUIRED'), address: true });
      return;
    }

    if (mode === 'self_signup_access_code' && !accessCode) {
      setError({ text: t('Auth.SIGNUP_ACCESS_CODE_REQUIRED') });
      return;
    }

    if (turnstileRequired && !turnstileToken) return;

    setSubmitting(true);
    try {
      const res = await send(email, mode);
      // The backend's own response code is already mode-agnostic and accurate.
      setSent({ key: res?.code || 'Auth.INVITE_SENT', email, mode });
      setTurnstileToken('');
      onSubmitted?.(email);
    } catch (err) {
      if (byLink && DEAD_LINK_CODES.has(err?.code)) {
        setLinkDead(true);
        return;
      }
      setError({
        text: resolveErrorText(i18n, err, 'Auth.INVITE_FAILED'),
        address: err?.code === 'Auth.EMAIL_DOMAIN_NOT_ALLOWED',
      });
      if (turnstileRequired) {
        setTurnstileToken('');
        turnstileWidgetRef.current?.reset();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setProviderTransition(true);
    const callbackUrl = sanitizeContinuation(continuation);
    try {
      await startSocialLogin('google', callbackUrl ? { callbackUrl } : {});
    } catch (err) {
      setProviderTransition(false);
      setError({ text: resolveErrorText(i18n, err, 'Auth.SOCIAL_LOGIN_FAILED') });
    }
  };

  const continueWithoutLink = () => {
    setLinkDropped(true);
    setLinkDead(false);
    setError(null);
  };

  // The provider answer is used up once the confirmation is left: a reload must not reopen it.
  const leaveGoogle = () => {
    setConfirmingGoogle(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('error');
    window.history.replaceState(window.history.state, '', url);
  };

  const backFoot = pageMode && (
    <AuthBackButton onClick={onGoToLogin}>{t('Auth.BACK_TO_LOGIN')}</AuthBackButton>
  );
  // Always there on the page, closed or open: a person must have a way forward.
  const accountFoot = pageMode && (
    <AuthFootAction
      text={t('Auth.SIGNUP_ALREADY_HAVE_ACCOUNT')}
      action={t('Auth.SIGNUP_GO_TO_LOGIN')}
      onClick={onGoToLogin}
    />
  );

  if (confirmingGoogle) {
    return (
      <GoogleSignUp
        frame={Frame}
        onSignedIn={login}
        onEnded={() => {
          leaveGoogle();
          setError({ text: t('Auth.PROVIDER_SIGNUP_ENDED') });
        }}
        onLeave={leaveGoogle}
      />
    );
  }

  if (linkDead) {
    return (
      <RegistrationLinkExpired
        frame={Frame}
        onContinueWithoutLink={rules.open ? continueWithoutLink : null}
        foot={backFoot}
      />
    );
  }

  if (sent) {
    return (
      <MailSentNotice
        frame={Frame}
        email={sent.email}
        lead={t(sent.key, { email: sent.email, interpolation: { escapeValue: false } })}
        // A protected request needs a new captcha answer, which only the form can get.
        onResend={TURNSTILE_SIGNUP_MODES.has(sent.mode) && authMethods?.turnstile_site_key
          ? () => setSent(null)
          : () => send(sent.email, sent.mode)}
        onOtherAddress={() => {
          setSent(null);
          setEmail('');
        }}
        failedKey="Auth.INVITE_FAILED"
        foot={backFoot}
      />
    );
  }

  const title = byLink
    ? t('Auth.WELCOME_TO_APP', { app: t('App.NAME'), interpolation: { escapeValue: false } })
    : t('Auth.OPEN_ACCOUNT');

  if (!mode) {
    return <Frame title={title} lead={t('Auth.SIGNUP_NEEDS_INVITATION')} foot={accountFoot} />;
  }

  let lead = t('Auth.SIGNUP_LINK_LEAD');
  if (mode === 'self_signup_email_domain') {
    const endings = namedEndings(authMethods?.email_domain_hint, t('Auth.SIGNUP_ENDINGS_OR'));
    lead = endings
      ? t('Auth.SIGNUP_ENDINGS_LEAD', { endings, interpolation: { escapeValue: false } })
      : t('Auth.SIGNUP_ORGANISATION_LEAD');
  }

  return (
    <Frame title={title} lead={lead} foot={accountFoot}>
      {error && <Alert id={errorId} severity="error">{error.text}</Alert>}

      <Box component="form" onSubmit={handleSubmit}>
        <Stack spacing={2}>
          <AboveLabelField
            label={t('Auth.EMAIL_LABEL')}
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
            error={Boolean(error?.address)}
            slotProps={{ htmlInput: error?.address ? { 'aria-describedby': errorId } : undefined }}
          />

          {codeShown && (
            <AboveLabelField
              label={t('Auth.ACCESS_CODE_LABEL')}
              name="access_code"
              type="text"
              autoComplete="off"
              required
              value={accessCode}
              onChange={(event) => setAccessCode(event.target.value)}
              disabled={submitting}
            />
          )}

          {renderAdditionalField?.({ disabled: submitting })}

          {turnstileRequired && (
            <TurnstileWidget
              ref={turnstileWidgetRef}
              siteKey={authMethods.turnstile_site_key}
              onToken={setTurnstileToken}
            />
          )}

          <Button
            type="submit"
            variant="contained"
            fullWidth
            disabled={submitting || providerTransition || (turnstileRequired && !turnstileToken)}
          >
            {submitting ? t('Auth.SIGNUP_SUBMITTING') : t('Auth.SIGNUP_SUBMIT')}
          </Button>
        </Stack>
      </Box>

      {googleOffered && (
        <Button
          type="button"
          variant="outlined"
          color="inherit"
          fullWidth
          startIcon={<GoogleSignIcon />}
          onClick={handleGoogle}
          disabled={submitting || providerTransition}
        >
          {t('Auth.SIGNUP_WITH_GOOGLE')}
        </Button>
      )}

      {providerTransition && (
        <Alert severity="info">{t('Auth.PROVIDER_TRANSITION', { provider: 'Google' })}</Alert>
      )}

      {!byLink && rules.codeOffered && !codeShown && (
        <Button type="button" onClick={() => setCodeAsked(true)} disabled={submitting}>
          {t('Auth.SIGNUP_HAVE_ACCESS_CODE')}
        </Button>
      )}
    </Frame>
  );
}

/**
 * The sign-up form for embedded flows: what the registration rules of the app ask for, Turnstile, the
 * registration link context and the existing registration request. No card and no title.
 *
 * Props:
 * - `registrationContextToken`: the token of a registration link or its QR code. With it the address is
 *   the only thing asked for.
 * - `preferredSignupMode`: `self_signup_access_code` shows the access code field right away where the code
 *   is optional.
 * - `onModeChange(mode)`: reports the mode the next request is sent with.
 * - `onSubmitted(email)`: called after the request succeeded, with the email only.
 * - `showProviders` (default false) and `continuation`: opening an account with Google where registration
 *   is open and the app offers Google; the validated continuation is the provider callback URL, and this
 *   component asks for the confirmation when the browser returns there.
 * - `renderAdditionalField({ disabled })`: optional host-rendered field placed
 *   in the form. The host owns its label, translations, validation and error
 *   text; `disabled` follows the shared form's submitting state.
 * - `additionalRegistrationData`: optional flat object of app-owned request
 *   fields. Empty values are omitted and protected registration fields are
 *   ignored by the request helper. Keep this value in transient component state;
 *   the shared form does not persist it or add it to a URL or logs.
 * The access code, link token and Turnstile token never leave this component.
 */
export function SignUpContent({
  registrationContextToken,
  preferredSignupMode,
  onModeChange,
  onSubmitted,
  showProviders,
  continuation,
  renderAdditionalField,
  additionalRegistrationData,
}) {
  return (
    <SignUpFlow
      registrationContextToken={registrationContextToken}
      preferredSignupMode={preferredSignupMode}
      onModeChange={onModeChange}
      onSubmitted={onSubmitted}
      showProviders={showProviders}
      continuation={continuation}
      renderAdditionalField={renderAdditionalField}
      additionalRegistrationData={additionalRegistrationData}
    />
  );
}
