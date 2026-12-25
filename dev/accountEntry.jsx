// "My account" (UCM-AUTH-21): the real page in informal German against the harness transport. Open
// `?fixture=<scene>#account-self` with start, angaben, ohnepw, einrichten, codes, passkeys, verbunden or
// datenschutz.
import { useEffect, useMemo, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import i18next from 'i18next';
import { Avatar, Box, Button, FormControlLabel, Stack, Switch } from '@mui/material';

import { MyAccountPage } from '../src/account/MyAccountPage';
import { AuthContext } from '../src/auth/AuthContext';
import { createUiCoreTranslations } from '../src/i18n/uiCoreTranslations';
import { PrivacyProvider } from '../src/privacy/PrivacyProvider';
import { accountHarnessUser, enableAccountHarness } from './accountMock';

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

export default function AccountSelfEntry() {
  // Before the first request of the page.
  useState(enableAccountHarness);
  const [scene] = useState(() => new URLSearchParams(window.location.search).get('fixture') || 'start');
  // `ohnepw`: the account was opened with Google and has no password yet.
  const [user, setUser] = useState(() => (
    scene === 'ohnepw' ? { ...accountHarnessUser, has_password: false } : accountHarnessUser
  ));
  const navigate = useNavigate();

  useEffect(() => {
    const row = SCENE_ROWS[scene];
    if (row) navigate({ search: `?row=${row}` }, { replace: true });
    // Only on arrival; afterwards the rows are used by hand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);
  useSceneSteps(scene);

  const auth = useMemo(() => ({
    user,
    authMethods: AUTH_METHODS,
    loading: false,
    login: (next) => setUser((previous) => ({ ...previous, ...next })),
    refreshUser: async () => {},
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
        </PrivacyProvider>
      </AuthContext.Provider>
    </I18nextProvider>
  );
}
