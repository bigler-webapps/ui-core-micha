import React from 'react';
import { createInstance } from 'i18next';
import { render } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { I18nextProvider } from 'react-i18next';
import { vi } from 'vitest';

import { AuthContext } from '../src/auth/AuthContext';
import { authTranslations } from '../src/i18n/authTranslations';
import { signInAdminTranslations } from '../src/i18n/signInAdminTranslations';
import { billingTranslations } from '../src/i18n/billingTranslations';

// Real English texts, so the tests read like the page.
export async function makePeopleI18n(language = 'en') {
  const i18n = createInstance();
  const all = { ...authTranslations, ...billingTranslations, ...signInAdminTranslations };
  const resources = {};
  ['de', 'en', 'fr', 'sw'].forEach((locale) => {
    resources[locale] = { translation: Object.fromEntries(Object.entries(all).map(([key, value]) => [key, value[locale]])) };
  });
  await i18n.init({ lng: language, fallbackLng: 'en', resources, keySeparator: false, interpolation: { escapeValue: false } });
  return i18n;
}

export const ADMIN = {
  id: 1,
  email: 'lina.exempel@example.org',
  first_name: 'Lina',
  last_name: 'Exempel',
  role: 'admin',
  available_roles: ['member', 'admin'],
  ui_permissions: { can_view_users: true, can_send_invites: true, can_view_auth_policy: true },
};

export const person = (id, first, last, role = 'member', lastLogin = null) => ({
  id,
  email: `${first}.${last}@example.org`.toLowerCase(),
  first_name: first,
  last_name: last,
  role,
  last_login: lastLogin,
  successful_login: Boolean(lastLogin),
  is_invited: !lastLogin,
});

export const lina = person(1, 'Lina', 'Exempel', 'admin', '2026-12-20T09:30:00Z');
export const mia = person(2, 'Mia', 'Muster', 'member', '2026-12-18T09:30:00Z');
export const noemi = person(3, 'Noemi', 'Probe', 'member', null);
export const jonas = person(4, 'Jonas', 'Vorlage', 'admin', '2026-12-06T09:30:00Z');
export const sam = person(5, 'Sam', 'Exempel', 'member', null);
export const FIVE = [lina, mia, noemi, jonas, sam];

export const sixty = () => Array.from({ length: 60 }, (_unused, index) => person(
  index + 1,
  `P${String(index + 1).padStart(2, '0')}`,
  'Test',
  'member',
  index % 4 ? '2026-12-10T09:30:00Z' : null,
));

export function renderPeople(ui, { i18n, user = ADMIN } = {}) {
  const withProviders = (content, currentUser) => (
    <ThemeProvider theme={createTheme()}>
      <I18nextProvider i18n={i18n}>
        <AuthContext.Provider value={{ user: currentUser, loading: false, login: vi.fn(), refreshUser: vi.fn() }}>{content}</AuthContext.Provider>
      </I18nextProvider>
    </ThemeProvider>
  );
  const view = render(withProviders(ui, user));
  return { ...view, rerenderPeople: (content, currentUser = user) => view.rerender(withProviders(content, currentUser)) };
}

/** Every media query answers `matches`: true is a phone for the list. */
export function stubViewport(matches) {
  window.matchMedia = (media) => ({
    matches,
    media,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  });
}

export function stubClipboard() {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  return writeText;
}

/** The names in the list, in order. */
export const listedNames = (screen) => screen.queryAllByRole('listitem')
  .map((item) => item.querySelector('[data-person-open] span').textContent);
