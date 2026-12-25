import React, { useState } from 'react';
import { createInstance } from 'i18next';
import { render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { vi } from 'vitest';

import { AuthContext } from '../src/auth/AuthContext';
import { authTranslations } from '../src/i18n/authTranslations';
import { PrivacyProvider } from '../src/privacy/PrivacyProvider';
import { makeChoices, makePrivacyManifest } from './privacyTestUtils';

export const AUTH_METHODS = {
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

export const USER = {
  id: 5,
  email: 'lina.exempel@example.org',
  first_name: 'Lina',
  last_name: 'Exempel',
  language: 'en',
  security_state: { required_auth_factor_count: 1 },
};

export async function makeAccountI18n(language = 'en') {
  const i18n = createInstance();
  const resources = {};
  ['de', 'en', 'fr', 'sw'].forEach((locale) => {
    resources[locale] = {
      translation: Object.fromEntries(Object.entries(authTranslations).map(([key, value]) => [key, value[locale]])),
    };
  });
  await i18n.init({ lng: language, fallbackLng: 'en', resources, keySeparator: false, interpolation: { escapeValue: false } });
  return i18n;
}

/** A privacy API that keeps the choice like the server does. */
export function makePrivacyApi(values = {}, { manifest = makePrivacyManifest() } = {}) {
  let current = makeChoices(manifest, values);
  return {
    getManifest: vi.fn(async () => manifest),
    getChoices: vi.fn(async () => structuredClone(current)),
    primeCsrf: vi.fn(async () => {}),
    saveChoices: vi.fn(async (body) => {
      current = makeChoices(manifest, body.choices, { seq: current.seq + 1, receiptState: 'present' });
      return structuredClone(current);
    }),
  };
}

function AuthHarness({ initialUser, authMethods, loading, onLogin, onRefresh, onLogout, children }) {
  const [user, setUser] = useState(initialUser);
  const value = {
    user,
    authMethods,
    loading,
    login: (next) => {
      onLogin?.(next);
      setUser((previous) => ({ ...previous, ...next }));
    },
    // `onRefresh` plays the server: what it returns is the account as read again.
    refreshUser: async () => {
      const fresh = await onRefresh?.();
      if (fresh) setUser((previous) => ({ ...previous, ...fresh }));
    },
    logout: async () => {
      await onLogout?.();
      setUser(null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function LocationProbe() {
  const location = useLocation();
  return (
    <>
      <output data-testid="location-path">{location.pathname}</output>
      <output data-testid="location-search">{location.search}</output>
    </>
  );
}

export function renderAccount(ui, {
  i18n,
  user = USER,
  authMethods = AUTH_METHODS,
  loading = false,
  privacyApi = null,
  route = '/account',
  onLogin,
  onRefresh,
  onLogout,
} = {}) {
  const content = privacyApi ? <PrivacyProvider api={privacyApi}>{ui}</PrivacyProvider> : ui;
  return render(
    <ThemeProvider theme={createTheme()}>
      <I18nextProvider i18n={i18n}>
        <AuthHarness
          initialUser={user}
          authMethods={authMethods}
          loading={loading}
          onLogin={onLogin}
          onRefresh={onRefresh}
          onLogout={onLogout}
        >
          <MemoryRouter initialEntries={[route]}>
            {content}
            <LocationProbe />
          </MemoryRouter>
        </AuthHarness>
      </I18nextProvider>
    </ThemeProvider>,
  );
}

/** A row of the page, found by its label; the button text is the label followed by the state. */
export const row = (label) => screen.getByRole('button', { name: new RegExp(`^${label}`) });
export const queryRow = (label) => screen.queryByRole('button', { name: new RegExp(`^${label}`) });
export const isOpen = (label) => row(label).getAttribute('aria-expanded') === 'true';
