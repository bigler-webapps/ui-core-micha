// "My account" (UCM-AUTH-21): the real page in informal German against the harness transport. Open
// `?fixture=<scene>#account-self` with start, angaben, ohnepw, einrichten, codes, passkeys, verbunden or
// datenschutz, or with a state of "Konto löschen" (UCM-AUTH-25): loeschen, loeschenoffen, loeschencode,
// loeschenfalsch, loeschencodefalsch, loeschengesperrt, loeschenohnemail, loeschengoogle or loeschenbestaetigt, or with
// a state of the dialog "Bestätige, dass du es bist" (UCM-AUTH-30): bestaetigen, bestaetigenfalsch, bestaetigenmail,
// bestaetigencode, bestaetigencodefalsch, bestaetigenapp or bestaetigenohne.
import { useEffect, useMemo, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import i18next from 'i18next';
import { Avatar, Box, Button, FormControlLabel, Stack, Switch } from '@mui/material';

import { MyAccountPage } from '../src/account/MyAccountPage';
import { AuthContext } from '../src/auth/AuthContext';
import { ReauthModal } from '../src/auth/ReauthModal';
import { requestReauth } from '../src/auth/reauth';
import { createUiCoreTranslations } from '../src/i18n/uiCoreTranslations';
import { PrivacyProvider } from '../src/privacy/PrivacyProvider';
import {
  DELETION_CODE, DELETION_WRONG_PASSWORD, accountHarnessUser, enableAccountHarness,
} from './accountMock';

const translations = createUiCoreTranslations({ germanVariant: 'informal' });
const accountI18n = i18next.createInstance();
accountI18n.init({
  lng: 'de',
  fallbackLng: 'de',
  resources: { de: { translation: Object.fromEntries(Object.entries(translations).map(([key, value]) => [key, value.de])) } },
  interpolation: { escapeValue: false },
});

const AUTH_METHODS = {
  password_change: true,
  social_login: true,
  social_providers: ['google', 'microsoft'],
  passkeys_manage: true,
  mfa_enabled: true,
  mfa_totp: true,
  mfa_recovery_codes: true,
  required_auth_factor_count: 1,
  two_factor_required: false,
};

const SCENE_ROWS = {
  angaben: 'profile',
  ohnepw: 'password',
  einrichten: 'two-factor',
  codes: 'two-factor',
  passkeys: 'passkeys',
  verbunden: 'connections',
  datenschutz: 'privacy',
};

// The states of "Konto löschen" and what a person does in the open row to get there:
// `[selector, text]` types, `[selector]` presses.
const SEND_CODE = ['button'];
const deleteWith = (password, code) => [
  SEND_CODE,
  ['input[autocomplete="current-password"]', password],
  ['input[autocomplete="one-time-code"]', code],
  ['button[type="submit"]'],
];
const DELETION_SCENES = {
  loeschen: [],
  loeschenoffen: [],
  loeschencode: [SEND_CODE],
  loeschenfalsch: deleteWith(DELETION_WRONG_PASSWORD, DELETION_CODE),
  loeschencodefalsch: deleteWith('ein-passwort', '000000'),
  loeschengesperrt: [],
  loeschenohnemail: [],
  loeschengoogle: [],
  loeschenbestaetigt: [],
};
// Both without a password.
const GOOGLE_SCENES = ['loeschengoogle', 'loeschenbestaetigt'];
// Confirming again by a code: the account has no password.
const MAIL_CONFIRM_SCENES = ['bestaetigenmail', 'bestaetigencode', 'bestaetigencodefalsch'];

function sceneUser(scene) {
  if (scene === 'ohnepw' || GOOGLE_SCENES.includes(scene) || MAIL_CONFIRM_SCENES.includes(scene)) return { ...accountHarnessUser, has_password: false };
  if (scene === 'loeschenohnemail') return { ...accountHarnessUser, email: '' };
  return accountHarnessUser;
}

const APP_ROWS = [{ key: 'departments', label: 'Meine Ressorts', state: 'JG', to: '/departments' }];
const NOTIFICATIONS = {
  state: 'Per E-Mail',
  content: <FormControlLabel control={<Switch defaultChecked />} label="Per E-Mail" />,
};
const PROFILE_CONTENT = (
  <Stack direction="row" spacing={2} alignItems="center">
    <Avatar sx={{ width: 56, height: 56, bgcolor: 'primary.main', color: 'primary.contrastText' }}>LE</Avatar>
    <Button variant="outlined" size="small">Bild wählen</Button>
  </Stack>
);

function setInputValue(input, value) {
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

// Walks the real setup like a person, so the page needs no property only the preview would use.
function useSceneSteps(scene) {
  useEffect(() => {
    if (scene !== 'einrichten' && scene !== 'codes') return undefined;
    const find = (action) => document.querySelector(`[data-account-action="${action}"]`);
    let step = 'start';
    const timer = window.setInterval(() => {
      if (step === 'start') {
        const start = find('totp-start');
        if (!start || start.disabled) return;
        start.click();
        step = scene === 'codes' ? 'code' : 'done';
      } else if (step === 'code') {
        const input = find('totp-code');
        if (!input) return;
        setInputValue(input, '123456');
        step = 'enable';
      } else if (step === 'enable') {
        const enable = find('totp-enable');
        if (!enable || enable.disabled) return;
        enable.click();
        step = 'done';
      }
      if (step === 'done') window.clearInterval(timer);
    }, 50);
    return () => window.clearInterval(timer);
  }, [scene]);
}

// "Confirm it is you" (UCM-AUTH-30): the ways the server names, and what a person does in the dialog to get there.
// Each step returns true once it is done; the dialog is the real one, against the mock transport.
const EMAIL = accountHarnessUser.email;
const type = (selector, text) => (dialog) => {
  const input = dialog.querySelector(selector);
  if (!input || input.disabled) return false;
  setInputValue(input, text);
  return true;
};
const press = (match) => (dialog) => {
  const button = [...dialog.querySelectorAll('button')].find((item) => match(item) && !item.disabled);
  if (!button) return false;
  button.click();
  return true;
};
const submit = press((button) => button.type === 'submit');
const withLabel = (label) => press((button) => button.textContent === label);
const CONFIRM_SCENES = {
  bestaetigen: { ways: { password: true, passkey: true }, steps: [] },
  bestaetigenfalsch: {
    ways: { password: true, passkey: true },
    steps: [type('input[autocomplete="current-password"]', DELETION_WRONG_PASSWORD), submit],
  },
  bestaetigenmail: { ways: { recipients: [EMAIL] }, steps: [] },
  bestaetigencode: { ways: { recipients: [EMAIL] }, steps: [submit] },
  bestaetigencodefalsch: {
    ways: { recipients: [EMAIL] },
    steps: [submit, type('input[autocomplete="one-time-code"]', '482931'), submit],
  },
  bestaetigenapp: {
    ways: { password: true, app: true, passkey: true },
    steps: [withLabel(accountI18n.t('Auth.REAUTH_WITH_APP'))],
  },
  bestaetigenohne: { ways: {}, steps: [] },
};

function useConfirmScene(scene) {
  useEffect(() => {
    const config = CONFIRM_SCENES[scene];
    if (!config) return undefined;
    requestReauth({ password: false, recipients: [], app: false, passkey: false, ...config.ways }).catch(() => {});
    let index = 0;
    const timer = window.setInterval(() => {
      const dialog = document.querySelector('[role="dialog"]');
      if (!dialog) return;
      if (index < config.steps.length && !config.steps[index](dialog)) return;
      index += 1;
      if (index > config.steps.length) window.clearInterval(timer);
    }, 120);
    return () => window.clearInterval(timer);
  }, [scene]);
}

// Acts in the open row "Konto löschen" like a person, then brings it into view: it is the last one of its box.
function useDeletionScene(scene) {
  useEffect(() => {
    const steps = DELETION_SCENES[scene];
    if (!steps) return undefined;
    const label = accountI18n.t('MyAccount.ROW_DELETE');
    let index = 0;
    const timer = window.setInterval(() => {
      const region = document.querySelector(`[role="region"][aria-label="${label}"]`);
      if (!region || region.querySelector('[role="progressbar"]')) return;
      if (index < steps.length) {
        const [selector, text] = steps[index];
        const element = region.querySelector(selector);
        if (!element || element.disabled) return;
        if (text === undefined) element.click();
        else setInputValue(element, text);
        index += 1;
        return;
      }
      region.parentElement.scrollIntoView({ block: 'start' });
      window.clearInterval(timer);
    }, 50);
    return () => window.clearInterval(timer);
  }, [scene]);
}

export default function AccountSelfEntry() {
  const [scene] = useState(() => new URLSearchParams(window.location.search).get('fixture') || 'start');
  // Before the first request of the page.
  useState(() => {
    enableAccountHarness(scene);
    // `loeschenbestaetigt`: the person comes back from confirming with Google, as the page itself noted it.
    if (scene === 'loeschenbestaetigt') {
      window.sessionStorage.setItem(
        'ui-core:account-deletion-confirm',
        JSON.stringify({ provider: 'google', identity: accountHarnessUser.id }),
      );
    }
  });
  // `ohnepw` and the Google scenes: the account was opened with Google and has no password yet.
  const [user, setUser] = useState(() => sceneUser(scene));
  const navigate = useNavigate();

  useEffect(() => {
    let row = SCENE_ROWS[scene];
    if (DELETION_SCENES[scene]) row = 'delete-account';
    const confirm = scene === 'loeschenbestaetigt' ? '&confirm=google' : '';
    if (row) navigate({ search: `?row=${row}${confirm}` }, { replace: true });
    // Only on arrival; afterwards the rows are used by hand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);
  useSceneSteps(scene);
  useDeletionScene(scene);
  useConfirmScene(scene);

  const auth = useMemo(() => ({
    user,
    authMethods: AUTH_METHODS,
    loading: false,
    login: (next) => setUser((previous) => ({ ...previous, ...next })),
    refreshUser: async () => {},
    logout: async () => setUser(null),
  }), [user]);

  return (
    <I18nextProvider i18n={accountI18n}>
      <AuthContext.Provider value={auth}>
        <PrivacyProvider apiBase="/api/privacy/dev/necessary-only/">
          {/* The page brings its own gutters, as in an app. */}
          <Box sx={{ mx: -2 }}>
            <MyAccountPage
              appName="JG"
              appRows={APP_ROWS}
              notifications={NOTIFICATIONS}
              profileContent={PROFILE_CONTENT}
            />
          </Box>
          <ReauthModal accountEmail={user?.email} />
        </PrivacyProvider>
      </AuthContext.Provider>
    </I18nextProvider>
  );
}
