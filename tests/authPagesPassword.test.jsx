// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import { createInstance } from 'i18next';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const authApi = vi.hoisted(() => ({
  fetchRecoverySessionToken: vi.fn(),
  requestPasswordReset: vi.fn(),
  setNewPassword: vi.fn(),
  verifyResetToken: vi.fn(),
}));

vi.mock('../src/auth/authApi', () => authApi);
vi.mock('../src/utils/authService', () => ({ loginWithPasskey: vi.fn(), startSocialLogin: vi.fn() }));

import { AuthContext } from '../src/auth/AuthContext';
import { PasswordSetForm } from '../src/components/PasswordSetForm';
import { authTranslations } from '../src/i18n/authTranslations';
import { LoginPage } from '../src/pages/LoginPage';
import { PasswordInvitePage } from '../src/pages/PasswordInvitePage';
import { PasswordResetRequestPage } from '../src/pages/PasswordResetRequestPage';

const en = (key) => authTranslations[key].en;

let i18n;

beforeAll(async () => {
  i18n = createInstance();
  await i18n.init({
    lng: 'en',
    resources: {
      en: { translation: Object.fromEntries(Object.entries(authTranslations).map(([key, value]) => [key, value.en])) },
    },
    keySeparator: false,
    nsSeparator: false,
    interpolation: { escapeValue: false },
  });
});

beforeEach(() => {
  vi.resetAllMocks();
  authApi.requestPasswordReset.mockResolvedValue();
  authApi.verifyResetToken.mockResolvedValue({ email: 'lina@example.org' });
  authApi.setNewPassword.mockResolvedValue({});
});

afterEach(cleanup);

function renderAt(route) {
  return render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[route]}>
        <AuthContext.Provider value={{
          user: null, loading: false, login: vi.fn(), authMethods: { password_login: true, password_reset: true },
        }}
        >
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/reset-request-password" element={<PasswordResetRequestPage />} />
            <Route path="/invite/:uid/:token" element={<PasswordInvitePage />} />
            <Route path="/reset/:uid/:token" element={<PasswordInvitePage />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </I18nextProvider>,
  );
}

const button = (key) => screen.getByRole('button', { name: en(key) });
const emailField = () => screen.getByRole('textbox', { name: new RegExp(en('Auth.EMAIL_LABEL')) });
const passwordField = (key) => screen.getByLabelText(new RegExp(`^${en(key)}`), { selector: 'input' });

function askFor(submitKey) {
  fireEvent.change(emailField(), { target: { value: 'lina@example.org' } });
  fireEvent.click(button(submitKey));
}

const inbox = () => screen.findByRole('heading', { name: en('Auth.CHECK_INBOX_TITLE') });
const acceptedSentence = () => en('Auth.RESET_REQUEST_ACCEPTED').replace('{{email}}', 'lina@example.org');
const lengthRule = (min = 8) => en('MyAccount.PASSWORD_RULE_LENGTH').replace('{{min}}', String(min));
const condition = (text) => screen.getByText(text).closest('li');

describe('forgotten password', () => {
  it('points to the inbox with an answer that does not tell whether there is an account', async () => {
    renderAt('/reset-request-password');

    askFor('Auth.RESET_REQUEST_BUTTON');
    await inbox();

    expect(document.body.textContent).toContain(acceptedSentence());
    expect(authApi.requestPasswordReset).toHaveBeenCalledWith('lina@example.org');

    fireEvent.click(button('Auth.SEND_AGAIN'));
    expect(await screen.findByText(en('Auth.LINK_RESENT'))).toBeTruthy();
    expect(authApi.requestPasswordReset).toHaveBeenCalledTimes(2);

    fireEvent.click(button('Auth.USE_OTHER_ADDRESS'));
    expect(emailField()).toBeTruthy();
  });

  it('offers a new link on the page of an expired one', async () => {
    authApi.verifyResetToken.mockRejectedValue({ code: 'Auth.RESET_LINK_INVALID' });
    renderAt('/invite/uid/token');

    await screen.findByRole('heading', { name: en('Auth.LINK_EXPIRED_TITLE') });
    expect(screen.getByText(en('Auth.RESET_LINK_INVALID'))).toBeTruthy();
    askFor('Auth.SEND_NEW_LINK');

    await inbox();
    expect(document.body.textContent).toContain(acceptedSentence());
  });

  it('asks for the address before it sends anything', () => {
    renderAt('/reset-request-password');

    // Submitted directly: the required field would hold back a click.
    fireEvent.submit(emailField().closest('form'));

    expect(screen.getByRole('alert').textContent).toBe(en('Auth.EMAIL_REQUIRED'));
    expect(authApi.requestPasswordReset).not.toHaveBeenCalled();
  });

  it('keeps the address and says so when the request is refused', async () => {
    authApi.requestPasswordReset.mockRejectedValue({ code: 'Auth.RESET_REQUEST_FAILED' });
    renderAt('/reset-request-password');

    askFor('Auth.RESET_REQUEST_BUTTON');

    expect((await screen.findByRole('alert')).textContent).toBe(en('Auth.RESET_REQUEST_FAILED'));
    expect(emailField().value).toBe('lina@example.org');
    expect(screen.queryByRole('heading', { name: en('Auth.CHECK_INBOX_TITLE') })).toBeNull();
  });

  it('says so when sending again is refused', async () => {
    renderAt('/reset-request-password');
    askFor('Auth.RESET_REQUEST_BUTTON');
    await inbox();
    authApi.requestPasswordReset.mockRejectedValue({ code: 'Auth.RESET_REQUEST_FAILED' });

    fireEvent.click(button('Auth.SEND_AGAIN'));

    expect((await screen.findByRole('alert')).textContent).toBe(en('Auth.RESET_REQUEST_FAILED'));
    expect(screen.queryByText(en('Auth.LINK_RESENT'))).toBeNull();
    expect(button('Auth.SEND_AGAIN').disabled).toBe(false);
  });
});

describe('choosing a password', () => {
  it('shows the password on request and hides it again', async () => {
    renderAt('/reset/uid/token');
    await screen.findByRole('heading', { name: en('Auth.CHOOSE_PASSWORD_TITLE') });
    const field = passwordField('Auth.NEW_PASSWORD_LABEL');
    const toggle = (key) => screen.getByRole('button', { name: `${en(key)}: ${en('Auth.NEW_PASSWORD_LABEL')}` });
    expect(field.type).toBe('password');

    fireEvent.click(toggle('MyAccount.PASSWORD_SHOW'));
    expect(field.type).toBe('text');

    fireEvent.click(toggle('MyAccount.PASSWORD_HIDE'));
    expect(field.type).toBe('password');
  });

  it('reads out whether a condition is met', async () => {
    renderAt('/reset/uid/token');
    await screen.findByRole('heading', { name: en('Auth.CHOOSE_PASSWORD_TITLE') });
    expect(condition(lengthRule()).textContent).toBe(`${lengthRule()}: ${en('MyAccount.PASSWORD_RULE_UNMET')}`);

    fireEvent.change(passwordField('Auth.NEW_PASSWORD_LABEL'), { target: { value: 'long-enough' } });

    expect(condition(lengthRule()).textContent).toBe(`${lengthRule()}: ${en('MyAccount.PASSWORD_RULE_MET')}`);
  });

  it('names a configured minimum length and ticks it only there', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <PasswordSetForm onSubmit={vi.fn()} minPasswordLength={12} />
      </I18nextProvider>,
    );
    const met = () => condition(lengthRule(12)).getAttribute('data-met');

    fireEvent.change(passwordField('Auth.NEW_PASSWORD_LABEL'), { target: { value: 'eleven-char' } });
    expect(met()).toBe('false');

    fireEvent.change(passwordField('Auth.NEW_PASSWORD_LABEL'), { target: { value: 'twelve-chars' } });
    expect(met()).toBe('true');

    // The refusal names the same minimum as the condition, not the fixed sentence about 8.
    fireEvent.change(passwordField('Auth.NEW_PASSWORD_LABEL'), { target: { value: 'eleven-char' } });
    fireEvent.click(button('Auth.PASSWORD_SET_BUTTON'));
    expect(screen.queryByText(en('Auth.PASSWORD_TOO_SHORT_LOCAL'))).toBeNull();
    expect(screen.getAllByText(lengthRule(12))).toHaveLength(2);
  });

  it('ticks off the conditions while typing and sends nothing that breaks them', async () => {
    renderAt('/reset/uid/token');
    await screen.findByRole('heading', { name: en('Auth.CHOOSE_PASSWORD_TITLE') });
    const lengthMet = () => condition(lengthRule()).getAttribute('data-met');
    const digitsMet = () => condition(en('MyAccount.PASSWORD_RULE_DIGITS')).getAttribute('data-met');

    fireEvent.change(passwordField('Auth.NEW_PASSWORD_LABEL'), { target: { value: '1234' } });
    expect(lengthMet()).toBe('false');
    expect(digitsMet()).toBe('false');
    fireEvent.click(button('Auth.SAVE_PASSWORD'));
    expect(passwordField('Auth.NEW_PASSWORD_LABEL').getAttribute('aria-invalid')).toBe('true');
    expect(authApi.setNewPassword).not.toHaveBeenCalled();

    fireEvent.change(passwordField('Auth.NEW_PASSWORD_LABEL'), { target: { value: 'long-enough' } });
    expect(lengthMet()).toBe('true');
    expect(digitsMet()).toBe('true');
  });

  it.each([
    ['/reset/uid/token', 'Auth.NEW_PASSWORD_LABEL', 'Auth.SAVE_PASSWORD', 'Auth.RESET_PASSWORD_SUCCESS_RESET'],
    ['/invite/uid/token', 'Auth.LOGIN_PASSWORD_LABEL', 'Auth.OPEN_ACCOUNT', 'Auth.RESET_PASSWORD_SUCCESS_INVITE'],
  ])('lands on the sign-in page from %s, saying that it is saved', async (route, label, submit, message) => {
    renderAt(route);
    await screen.findByRole('button', { name: en(submit) });

    fireEvent.change(passwordField(label), { target: { value: 'a-fine-password' } });
    fireEvent.click(button(submit));

    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(en(message)));
    expect(emailField().value).toBe('lina@example.org');
    expect(authApi.setNewPassword).toHaveBeenCalledWith('uid', 'token', 'a-fine-password');
  });
});
