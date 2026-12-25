// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18next from 'i18next';

vi.mock('../src/auth/authApi', () => ({ submitRegistrationRequest: vi.fn() }));
vi.mock('../src/utils/authService', () => ({ startSocialLogin: vi.fn() }));
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ search: '' }),
}));

import { AuthContext } from '../src/auth/AuthContext';
import { SignUpContent } from '../src/components/SignUpContent';
import { SignUpPage } from '../src/pages/SignUpPage';
import { uiCoreTranslations } from '../src/i18n/uiCoreTranslations';

afterEach(cleanup);

const authMethods = {
  signup_modes: ['self_signup_access_code', 'self_signup_open'],
};

function createI18n(language) {
  const resources = Object.fromEntries(
    Object.entries(uiCoreTranslations).map(([key, value]) => [key, value[language]]),
  );
  const instance = i18next.createInstance();
  instance.init({
    lng: language,
    fallbackLng: language,
    resources: { [language]: { translation: resources } },
    keySeparator: false,
    nsSeparator: false,
    interpolation: { escapeValue: false },
  });
  return instance;
}

function renderContent(props = {}, language = 'en') {
  const i18n = createI18n(language);
  return render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={{ authMethods }}>
        <SignUpContent {...props} />
      </AuthContext.Provider>
    </I18nextProvider>,
  );
}

function renderPage(props = {}) {
  const i18n = createI18n('en');
  return render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={{ authMethods }}>
        <SignUpPage {...props} />
      </AuthContext.Provider>
    </I18nextProvider>,
  );
}

const codeField = () => screen.queryByRole('textbox', { name: /Access code/ });

describe('signup preferred mode and submit labels', () => {
  it('shows the access code field right away when the code is preferred', () => {
    renderContent({ preferredSignupMode: 'self_signup_access_code' });

    expect(codeField()).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'I have an access code' })).toBeNull();
  });

  it.each([undefined, 'self_signup_open', 'self_signup_qr'])(
    'asks for the address only, with the code one press away, for the preference %j',
    (preferredSignupMode) => {
      renderContent({ preferredSignupMode });

      expect(codeField()).toBeNull();
      expect(screen.getByRole('button', { name: 'I have an access code' })).toBeTruthy();
    },
  );

  it.each([
    ['de', 'Weiter'],
    ['en', 'Continue'],
  ])('resolves the submit label from shared i18n in %s', (language, label) => {
    renderContent({}, language);

    expect(screen.getByRole('button', { name: label })).toBeTruthy();
  });

  it('passes the preferred mode through SignUpPage', () => {
    renderPage({ preferredSignupMode: 'self_signup_access_code' });

    expect(codeField()).toBeTruthy();
    expect(screen.getByText('We send you a link to confirm your address.')).toBeTruthy();
  });
});
