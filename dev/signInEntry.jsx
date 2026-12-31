// The shared sign-in pages in informal German against the harness transport. Open
// `?fixture=<scene>#account-signin` with one of the keys of SCENES.
import { useEffect, useMemo, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import i18next from 'i18next';
import { Box } from '@mui/material';

import { AuthContext } from '../src/auth/AuthContext';
import { createUiCoreTranslations } from '../src/i18n/uiCoreTranslations';
import { LoginPage } from '../src/pages/LoginPage';
import { PasswordInvitePage } from '../src/pages/PasswordInvitePage';
import { PasswordResetRequestPage } from '../src/pages/PasswordResetRequestPage';
import { SignUpPage } from '../src/pages/SignUpPage';
import { SignupConfirmPage } from '../src/pages/SignupConfirmPage';
import {
  EXPIRED_TOKEN, OTHER_ENDING, SIGN_IN_PERSON, WRONG_PASSWORD, enableSignInHarness,
} from './signInMock';

const translations = createUiCoreTranslations({ germanVariant: 'informal' });
const signInI18n = i18next.createInstance();
signInI18n.init({
  lng: 'de',
  fallbackLng: 'de',
  resources: {
    de: {
      translation: {
        ...Object.fromEntries(Object.entries(translations).map(([key, value]) => [key, value.de])),
        'App.NAME': 'Beispielverein',
      },
    },
  },
  interpolation: { escapeValue: false },
});

const LOGO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><circle cx="28" cy="28" r="28" fill="#3D5A99"/>'
  + '<text x="28" y="36" font-family="sans-serif" font-size="22" fill="#fff" text-anchor="middle">BV</text></svg>',
)}`;

const SIGN_IN = {
  password_login: true,
  password_reset: true,
  social_login: true,
  social_providers: ['google', 'microsoft'],
  passkey_login: true,
  signup: true,
  signup_modes: ['self_signup_open', 'self_signup_access_code'],
};
const BY_LINK = { ...SIGN_IN, signup_modes: ['self_signup_open', 'self_signup_qr'] };
const BY_ENDING = {
  ...SIGN_IN, signup_modes: ['self_signup_email_domain'], email_domain_hint: 'verein.example, schule.example',
};

// Steps are what a person would do: `[selector, text]` types, `[selector]` presses.
const address = (value = SIGN_IN_PERSON) => ['input[name="email"]', value];
const SUBMIT = ['form button[type="submit"]'];
const signInWith = (password) => [address(), ['input[name="password"]', password], SUBMIT];

const SCENES = {
  login: { path: '/login' },
  // The server has not said who is signed in (UCM-AUTH-32); `prueft` presses the button and stays there.
  ungeprueft: { path: '/login', unchecked: 'unreachable' },
  zuviel: { path: '/login', unchecked: 'rate_limited' },
  prueft: { path: '/login', unchecked: 'unreachable', steps: [['button.MuiButton-contained']] },
  // The page a person lands on after deleting their account (UCM-AUTH-25).
  geloescht: { path: '/login', accountDeleted: true },
  fehler: { path: '/login', steps: signInWith(WRONG_PASSWORD) },
  code: { path: '/login', steps: signInWith('ein-passwort') },
  gesendet: { path: '/reset-request-password', steps: [address(), SUBMIT] },
  abgelaufen: { path: `/reset/abc/${EXPIRED_TOKEN}` },
  einladung: { path: '/invite/abc/valid' },
  registrieren: { path: '/signup' },
  mitgoogle: { path: '/login?error=signup_available&error_process=login' },
  googleeingeladen: { path: '/login?error=invitation_pending&error_process=login' },
  mitlink: { path: '/signup?rt=valid', authMethods: BY_LINK },
  linkalt: { path: `/signup?rt=${EXPIRED_TOKEN}`, authMethods: BY_LINK, steps: [address(), SUBMIT] },
  endung: { path: '/signup', authMethods: BY_ENDING },
  endungfalsch: { path: '/signup', authMethods: BY_ENDING, steps: [address(`lina${OTHER_ENDING}`), SUBMIT] },
};

function setInputValue(input, value) {
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

// Walks the real pages like a person, so they need no property only the preview would use.
function useSceneSteps(steps) {
  useEffect(() => {
    if (!steps) return undefined;
    let index = 0;
    const timer = window.setInterval(() => {
      const [selector, text] = steps[index];
      const element = document.querySelector(selector);
      if (!element || element.disabled) return;
      if (text === undefined) element.click();
      else setInputValue(element, text);
      index += 1;
      if (index === steps.length) window.clearInterval(timer);
    }, 50);
    return () => window.clearInterval(timer);
  }, [steps]);
}

export default function SignInPagesEntry() {
  // Before the first request of a page.
  useState(enableSignInHarness);
  const [scene] = useState(() => (
    SCENES[new URLSearchParams(window.location.search).get('fixture')] || SCENES.login
  ));
  // Before the page mounts: the note an earlier document leaves behind when an account was deleted in it.
  useState(() => {
    if (scene.accountDeleted) window.sessionStorage.setItem('ui-core:account-deleted', 'earlier-document');
    else window.sessionStorage.removeItem('ui-core:account-deleted');
  });
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    navigate(scene.path, { replace: true });
    // Only on arrival; afterwards the pages are used by hand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);
  useSceneSteps(scene.steps);

  const auth = useMemo(() => ({
    user: null,
    loading: false,
    login: () => {},
    authMethods: scene.authMethods || SIGN_IN,
    sessionUnchecked: scene.unchecked || null,
    // Never answers, so the running state stays on screen.
    recheckSession: () => new Promise(() => {}),
    logo: LOGO,
  }), [scene]);

  return (
    <I18nextProvider i18n={signInI18n}>
      <AuthContext.Provider value={auth}>
        {/* The pages bring their own gutters, as in an app. */}
        <Box sx={{ mx: -2 }}>
          {pathname !== '/' && (
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignUpPage />} />
              <Route path="/signup/confirm" element={<SignupConfirmPage />} />
              <Route path="/reset-request-password" element={<PasswordResetRequestPage />} />
              <Route path="/invite/:uid/:token" element={<PasswordInvitePage />} />
              <Route path="/reset/:uid/:token" element={<PasswordInvitePage />} />
            </Routes>
          )}
        </Box>
      </AuthContext.Provider>
    </I18nextProvider>
  );
}
