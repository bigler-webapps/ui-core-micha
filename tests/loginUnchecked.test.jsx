// @vitest-environment jsdom
// The shared sign-in page with the real AuthProvider while the server cannot say who is signed in.
import React, { useContext } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  act, cleanup, fireEvent, render, screen, waitFor,
} from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import i18next from 'i18next';

import apiClient from '../src/auth/apiClient';
import { AuthContext, AuthProvider } from '../src/auth/AuthContext';
import { createUiCoreTranslations } from '../src/i18n/uiCoreTranslations';
import { LoginPage } from '../src/pages/LoginPage';

const translations = createUiCoreTranslations({ germanVariant: 'informal' });
const i18n = i18next.createInstance();
const originalAdapter = apiClient.defaults.adapter;

const PERSON = { id: 1, first_name: 'Ada' };
const RETRY = 'Nochmals versuchen';
const CHECKING = 'Wird geprüft';
const UNREACHABLE = 'Gerade nicht erreichbar';
const LIMITED = 'Zu viele Anfragen';

// What the next "who is signed in" questions are answered with.
let answer;
let questions;
// What a password sign-in is answered with.
let loginAnswer;

const ok = (config, data) => Promise.resolve({ config, data, status: 200, headers: {} });
const fail = (config, status, data = {}) => Promise.reject(
  Object.assign(new Error(`HTTP ${status}`), { config, response: status ? { status, data } : undefined }),
);
const failing = (status) => (config) => fail(config, status);
const signedIn = (config) => ok(config, PERSON);
const secondStepDemanded = (config) => fail(config, 401, {
  data: { flows: [{ id: 'mfa_authenticate', is_pending: true, types: ['totp'] }] },
});

function heldBack() {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  return {
    answer: (config) => gate.then((next) => next(config)),
    release: (next) => act(async () => { release(next); }),
  };
}

function adapter(config) {
  const url = String(config.url);
  if (url.endsWith('/api/users/current/')) {
    questions += 1;
    return answer(config);
  }
  if (url.endsWith('/api/auth-methods/')) {
    return ok(config, { password_login: true, passkey_login: true, social_login: false });
  }
  if (url.endsWith('/auth/login')) {
    return loginAnswer(config);
  }
  return ok(config, {});
}

beforeAll(async () => {
  await i18n.init({
    lng: 'de',
    resources: {
      de: { translation: Object.fromEntries(Object.entries(translations).map(([key, value]) => [key, value.de])) },
    },
    keySeparator: false,
    nsSeparator: false,
    interpolation: { escapeValue: false },
  });
});

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  apiClient.defaults.adapter = adapter;
  questions = 0;
  answer = failing(0);
  loginAnswer = secondStepDemanded;
  // jsdom knows no passkeys, and the page offers the button only where the browser does.
  window.PublicKeyCredential = function PublicKeyCredential() {};
});

afterEach(() => {
  cleanup();
  apiClient.defaults.adapter = originalAdapter;
  delete window.PublicKeyCredential;
});

function State() {
  // Not an <output>: that element has the role "status", which belongs to the announcement.
  return <span data-testid="state">{String(useContext(AuthContext).sessionUnchecked)}</span>;
}

function Arrived() {
  const { pathname, search } = useLocation();
  return <span data-testid="arrived">{pathname + search}</span>;
}

function open(entry = '/login') {
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[entry]}>
        <AuthProvider>
          <State />
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="*" element={<Arrived />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </I18nextProvider>,
  );
}

const button = (name) => screen.getByRole('button', { name });
const emailField = () => document.querySelector('input[name="email"]');
const passwordField = () => document.querySelector('input[name="password"]');
const press = (name) => act(async () => { fireEvent.click(button(name)); });
const messageShown = () => screen.findByRole('heading', { name: UNREACHABLE });
const answeredUnchecked = () => waitFor(() => expect(screen.getByTestId('state').textContent).toBe('unreachable'));

describe('the message in place of the form', () => {
  it.each([
    [0, UNREACHABLE, 'Wir konnten nicht prüfen, ob du angemeldet bist.'],
    [500, UNREACHABLE, 'Wir konnten nicht prüfen, ob du angemeldet bist.'],
    [429, LIMITED, 'Wir konnten nicht prüfen, ob du angemeldet bist. Versuche es später nochmals.'],
  ])('shows its own text for status %i and no field', async (status, title, text) => {
    answer = failing(status);
    open();

    expect(await screen.findByRole('heading', { name: title })).toBeTruthy();
    expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getByText('Nicht angemeldet?')).toBeTruthy();
    expect(button(RETRY)).toBeTruthy();
    expect(emailField()).toBeNull();
  });

  it('asks once per press and offers nothing while it runs', async () => {
    open();
    await messageShown();
    const request = heldBack();
    answer = request.answer;

    await press(RETRY);
    expect(button(CHECKING).disabled).toBe(true);
    expect(button('Anmelden').disabled).toBe(true);
    fireEvent.click(button(CHECKING));
    await waitFor(() => expect(questions).toBe(2));

    await request.release(failing(429));
    expect(await screen.findByRole('heading', { name: LIMITED })).toBeTruthy();
    expect(questions).toBe(2);
  });

  it('announces a renewed failure and gives the button the focus again', async () => {
    open();
    await messageShown();
    expect(screen.getByRole('status').textContent).toBe('');

    await press(RETRY);

    await waitFor(() => expect(screen.getByRole('status').textContent).toContain(UNREACHABLE));
    expect(document.activeElement).toBe(button(RETRY));
  });

  it('keeps the announcement out of the layout', async () => {
    open();
    await messageShown();

    const style = window.getComputedStyle(screen.getByRole('status'));
    expect([style.position, style.width, style.height]).toEqual(['absolute', '1px', '1px']);
  });

  it('announces a second failed attempt again', async () => {
    open();
    await messageShown();
    await press(RETRY);
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain(UNREACHABLE));
    const request = heldBack();
    answer = request.answer;

    await press(RETRY);
    await waitFor(() => expect(questions).toBe(3));
    expect(screen.getByRole('status').textContent).toBe('');

    await request.release(failing(0));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain(UNREACHABLE));
  });

  it('does not follow the router state for a sign-in with the form after a refused attempt', async () => {
    open({ pathname: '/login', state: { from: '/c' } });
    await messageShown();
    answer = failing(401);
    await press(RETRY);
    await waitFor(() => expect(emailField()).toBeTruthy());
    answer = signedIn;
    loginAnswer = (config) => ok(config, {});

    fireEvent.change(emailField(), { target: { value: 'ada@example.org' } });
    fireEvent.change(passwordField(), { target: { value: 'secret' } });
    await act(async () => { fireEvent.submit(document.querySelector('form')); });

    await waitFor(() => expect(screen.getByTestId('arrived').textContent).toBe('/'));
  });

  it('shows the form when the new attempt is refused', async () => {
    open();
    await messageShown();
    answer = failing(401);

    await press(RETRY);

    await waitFor(() => expect(emailField()).toBeTruthy());
    expect(button('Mit Passkey anmelden')).toBeTruthy();
    expect(screen.queryByRole('button', { name: RETRY })).toBeNull();
  });

  it.each([
    ['?next=', '/login?next=%2Freports%3Fa%3D1', '/reports?a=1'],
    ['a location in the router state', { pathname: '/login', state: { from: { pathname: '/b', search: '?x=1' } } }, '/b?x=1'],
    ['a path in the router state', { pathname: '/login', state: { from: '/c' } }, '/c'],
    ['nothing handed over', '/login', '/'],
    ['a foreign ?next=', '/login?next=%2F%2Fevil.example', '/'],
    ['a foreign address in the state', { pathname: '/login', state: { from: 'https://evil.example/' } }, '/'],
  ])('leads back after a success with %s', async (_label, entry, target) => {
    open(entry);
    await messageShown();
    answer = signedIn;

    await press(RETRY);

    await waitFor(() => expect(screen.getByTestId('arrived').textContent).toBe(target));
  });

  it('keeps the form after "Anmelden", also through the second step', async () => {
    open();
    await messageShown();

    await press('Anmelden');
    fireEvent.change(emailField(), { target: { value: 'ada@example.org' } });
    fireEvent.change(passwordField(), { target: { value: 'secret' } });
    await act(async () => { fireEvent.submit(document.querySelector('form')); });
    await screen.findByRole('button', { name: translations['Auth.BACK_TO_LOGIN'].de });
    await press(translations['Auth.BACK_TO_LOGIN'].de);

    expect(emailField()).toBeTruthy();
    expect(screen.queryByRole('button', { name: RETRY })).toBeNull();
  });
});

describe('what a person is doing is not interrupted', () => {
  async function openHeldBack(entry) {
    const request = heldBack();
    answer = request.answer;
    open(entry);
    await waitFor(() => expect(questions).toBe(1));
    return request;
  }

  async function expectFormAfterFailure(request) {
    await request.release(failing(0));
    await answeredUnchecked();
    expect(emailField()).toBeTruthy();
    expect(screen.queryByRole('button', { name: RETRY })).toBeNull();
  }

  it('keeps a form somebody is typing into', async () => {
    const request = await openHeldBack();
    fireEvent.input(emailField(), { target: { value: 'ada' } });
    await expectFormAfterFailure(request);
    expect(emailField().value).toBe('ada');
  });

  it('keeps a form somebody has started to sign in with', async () => {
    const request = await openHeldBack();
    await press('Mit Passkey anmelden');
    await expectFormAfterFailure(request);
  });

  it.each([
    ['a recovery link', '/login#recovery=invalid'],
    ['a provider return with a result', '/login?error=cancelled'],
    ['a saved password', { pathname: '/login', state: { passwordSaved: 'reset' } }],
  ])('keeps the page after %s', async (_label, entry) => {
    await expectFormAfterFailure(await openHeldBack(entry));
  });

  it('keeps the page after a deleted account', async () => {
    window.sessionStorage.setItem('ui-core:account-deleted', 'earlier-document');
    await expectFormAfterFailure(await openHeldBack());
  });
});
