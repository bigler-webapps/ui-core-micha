// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const authApi = vi.hoisted(() => ({
  verifyResetToken: vi.fn(),
  setNewPassword: vi.fn(),
}));

vi.mock('../src/auth/authApi', () => authApi);
vi.mock('react-i18next', () => {
  const KEYS = {
    'Auth.PAGE_INVITE_TITLE': 'Set password',
    'Auth.PAGE_INVITE_SUBTITLE': 'Choose a password.',
    'Auth.PAGE_RESET_PASSWORD_TITLE': 'Reset password',
    'Auth.PAGE_CHECKING_LINK_TITLE': 'Checking link',
    'Auth.PAGE_CHECKING_LINK_TEXT': 'Checking…',
    'Auth.RESET_LINK_INVALID': 'The link is invalid or expired.',
    'Auth.LOGIN_PASSWORD_LABEL': 'Password',
    'Auth.NEW_PASSWORD_LABEL': 'New password',
    'Auth.OPEN_ACCOUNT': 'Open account',
    'Auth.SAVE_PASSWORD': 'Save password',
    'Auth.SEND_NEW_LINK': 'Send a new link',
  };
  const t = (key, fallback) => KEYS[key] ?? (typeof fallback === 'string' ? fallback : key);
  return {
    useTranslation: () => ({
      t,
      // resolveErrorText (AUTH-10) reads i18n.exists/i18n.t off the object
      // useTranslation() returns — this mock must carry both, not just `t`.
      i18n: { exists: (key) => Object.hasOwn(KEYS, key), t },
    }),
  };
});

function LocationProbe() {
  const location = useLocation();
  return (
    <>
      <output data-testid="pathname">{location.pathname}</output>
      <output data-testid="search">{location.search}</output>
      <output data-testid="state">{JSON.stringify(location.state)}</output>
    </>
  );
}

const pathname = () => screen.getByTestId('pathname').textContent;
const passwordFields = () => [...screen.queryAllByLabelText('Password'), ...screen.queryAllByLabelText('New password')];

function enterPassword(label, password, button) {
  fireEvent.change(screen.getByLabelText(label), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: button }));
}

function renderPage(route = '/invite/uid/token') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <LocationProbe />
      <Routes>
        <Route path="/invite/:uid/:token" element={<PasswordInvitePage />} />
        <Route path="/reset/:uid/:token" element={<PasswordInvitePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

import { PasswordInvitePage } from '../src/pages/PasswordInvitePage';

describe('PasswordInvitePage auth flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authApi.verifyResetToken.mockResolvedValue({});
  });

  afterEach(() => cleanup());

  it('keeps the form and shows the server password reason so the person can retry', async () => {
    authApi.setNewPassword
      .mockRejectedValueOnce({
        response: {
          data: {
            code: 'Auth.RESET_PASSWORD_INVALID',
            messages: ['This password is too common.'],
          },
        },
      })
      .mockResolvedValueOnce({});

    renderPage();
    await screen.findByLabelText('Password');
    enterPassword('Password', 'password123', 'Open account');

    await waitFor(() => expect(screen.getByText('This password is too common.')).toBeTruthy());
    expect(screen.getByLabelText('Password')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Open account' }));
    await waitFor(() => expect(pathname()).toBe('/login'));
    expect(authApi.setNewPassword).toHaveBeenCalledTimes(2);
  });

  it('shows the invalid-link state, not a retryable form, when the link expires during submit', async () => {
    // The initial verifyResetToken check can pass and the token can still
    // expire before setNewPassword is called (a real race, not hypothetical)
    // -- told apart by the server's CODE, not by treating every submit
    // error as a password rejection.
    authApi.setNewPassword.mockRejectedValueOnce({ code: 'Auth.RESET_LINK_INVALID' });

    renderPage();
    await screen.findByLabelText('Password');
    enterPassword('Password', 'password123', 'Open account');

    await waitFor(() => expect(screen.getByText('The link is invalid or expired.')).toBeTruthy());
    expect(passwordFields()).toHaveLength(0);
  });

  it('shows the invalid-link state with a new link on offer when token verification fails', async () => {
    authApi.verifyResetToken.mockRejectedValue({ code: 'Auth.RESET_LINK_INVALID' });

    renderPage();

    await waitFor(() => expect(screen.getByText('The link is invalid or expired.')).toBeTruthy());
    expect(passwordFields()).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Send a new link' })).toBeTruthy();
  });

  it('verifies a well-formed link with the unchanged arguments', async () => {
    renderPage('/reset/MQ_a-b/c1x2-0123abcdef');

    await waitFor(() => expect(screen.getByLabelText('New password')).toBeTruthy());
    expect(authApi.verifyResetToken).toHaveBeenCalledWith('MQ_a-b', 'c1x2-0123abcdef');
  });

  it('verifies a well-formed invite link with the unchanged arguments', async () => {
    renderPage('/invite/MQ_a-b/c1x2-0123abcdef');

    await waitFor(() => expect(screen.getByLabelText('Password')).toBeTruthy());
    expect(authApi.verifyResetToken).toHaveBeenCalledWith('MQ_a-b', 'c1x2-0123abcdef');
  });

  it.each([
    ['a uid with a path traversal', '/reset/..%2Fadmin/token'],
    ['a uid with an encoded slash', '/reset/a%2Fb/token'],
    ['a token with a query character', '/reset/uid/tok%3Fx%3D1'],
    ['a token with a dot', '/invite/uid/tok.en'],
  ])('sends no request and shows the invalid-link state for %s', async (_label, route) => {
    renderPage(route);

    await waitFor(() => expect(screen.getByText('The link is invalid or expired.')).toBeTruthy());
    expect(passwordFields()).toHaveLength(0);
    expect(authApi.verifyResetToken).not.toHaveBeenCalled();
    expect(authApi.setNewPassword).not.toHaveBeenCalled();
  });

  it('leads to the sign-in page after saving, with the message and the address', async () => {
    authApi.verifyResetToken.mockResolvedValue({ email: 'ada@example.test' });
    authApi.setNewPassword.mockResolvedValue({});

    renderPage('/reset/uid/token?next=/account');
    await screen.findByLabelText('New password');
    enterPassword('New password', 'new-password', 'Save password');

    await waitFor(() => expect(pathname()).toBe('/login'));
    expect(JSON.parse(screen.getByTestId('state').textContent))
      .toEqual({ passwordSaved: 'reset', email: 'ada@example.test' });
  });

  it.each([
    ['keeps a path of this app', '/account', '?next=%2Faccount'],
    ['drops a protocol-relative address', '//evil.com', ''],
    ['drops a backslash address', '/\\evil.com', ''],
  ])('%s given as next', async (_label, next, search) => {
    authApi.setNewPassword.mockResolvedValue({});

    renderPage(`/reset/uid/token?next=${next}`);
    await screen.findByLabelText('New password');
    enterPassword('New password', 'new-password', 'Save password');

    await waitFor(() => expect(pathname()).toBe('/login'));
    expect(screen.getByTestId('search').textContent).toBe(search);
  });
});
