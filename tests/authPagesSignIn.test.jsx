// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import { createInstance } from 'i18next';
import { MemoryRouter } from 'react-router-dom';

const authApi = vi.hoisted(() => ({
  authenticateWithMFA: vi.fn(),
  fetchCurrentUser: vi.fn(),
  fetchRecoverySessionToken: vi.fn(),
  loginWithPassword: vi.fn(),
  loginWithRecoveryPassword: vi.fn(),
  requestMfaSupportHelp: vi.fn(),
}));
const providerSignUpApi = vi.hoisted(() => ({
  fetchProviderSignUpEmail: vi.fn(),
  confirmProviderSignUp: vi.fn(),
}));

vi.mock('../src/auth/authApi', () => authApi);
vi.mock('../src/auth/providerSignUpApi', () => providerSignUpApi);
vi.mock('../src/utils/authService', () => ({ loginWithPasskey: vi.fn(), startSocialLogin: vi.fn() }));

import { AuthContext } from '../src/auth/AuthContext';
import { LoginContent } from '../src/components/LoginContent';
import { authTranslations } from '../src/i18n/authTranslations';
import { LoginPage } from '../src/pages/LoginPage';
import { startSocialLogin } from '../src/utils/authService';

const en = (key) => authTranslations[key].en;
const withProvider = (key, provider = 'Google') => en(key).replace('{{provider}}', provider);

const EVERYTHING = {
  password_login: true,
  password_reset: true,
  social_login: true,
  social_providers: ['google', 'microsoft'],
  passkey_login: true,
  signup: true,
  signup_modes: ['self_signup_open'],
};
const PASSWORD_ONLY = {
  password_login: true, social_login: false, passkey_login: false, signup: false, signup_modes: [],
};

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
  window.sessionStorage.clear();
  window.PublicKeyCredential = function PublicKeyCredential() {};
});

afterEach(() => {
  cleanup();
  delete window.PublicKeyCredential;
});

function renderSignIn({ authMethods = EVERYTHING, route = '/login', element = <LoginPage /> } = {}) {
  return render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[route]}>
        <AuthContext.Provider value={{ user: null, loading: false, login: vi.fn(), authMethods }}>
          {element}
        </AuthContext.Provider>
      </MemoryRouter>
    </I18nextProvider>,
  );
}

const button = (key) => screen.getByRole('button', { name: en(key) });
const queryButton = (key) => screen.queryByRole('button', { name: en(key) });
const emailField = () => screen.getByRole('textbox', { name: new RegExp(en('Auth.EMAIL_LABEL')) });
const passwordField = () => screen.getByLabelText(new RegExp(en('Auth.LOGIN_PASSWORD_LABEL')), { selector: 'input' });

function signIn() {
  fireEvent.change(emailField(), { target: { value: 'lina@example.org' } });
  fireEvent.change(passwordField(), { target: { value: 'a-password' } });
  fireEvent.click(button('Auth.PAGE_LOGIN_TITLE'));
}

describe('what the sign-in page offers', () => {
  it('shows every way the server offers, each under its full name', () => {
    renderSignIn();

    const ways = within(screen.getByRole('group', { name: en('Auth.SIGN_IN_OTHER_WAYS') }));
    expect(ways.getAllByRole('button').map((way) => way.getAttribute('aria-label'))).toEqual([
      en('Auth.SIGN_IN_WITH_GOOGLE'),
      en('Auth.SIGN_IN_WITH_MICROSOFT'),
      en('Auth.SIGN_IN_WITH_PASSKEY'),
    ]);
    expect(button('Auth.RESET_PASSWORD_ACTION_LABEL')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(en('Auth.PAGE_LOGIN_TITLE'));
  });

  it('shows no other way, and no forgotten password, where the server offers none', () => {
    renderSignIn({ authMethods: PASSWORD_ONLY });

    expect(screen.queryByRole('group', { name: en('Auth.SIGN_IN_OTHER_WAYS') })).toBeNull();
    expect(queryButton('Auth.RESET_PASSWORD_ACTION_LABEL')).toBeNull();
    expect(screen.queryByText(en('Auth.LOGIN_FORGOT_PASSWORD_BUTTON'))).toBeNull();
  });

  it.each([
    [['self_signup_open'], true],
    [['self_signup_access_code'], true],
    [['self_signup_qr'], false],
    [[], false],
  ])('offers to sign up under the card for the rules %j: %s', (signupModes, offered) => {
    renderSignIn({ authMethods: { ...PASSWORD_ONLY, signup_modes: signupModes } });

    expect(Boolean(queryButton('Auth.LOGIN_SIGNUP_BUTTON'))).toBe(offered);
    expect(Boolean(screen.queryByText(en('Auth.NO_ACCOUNT_YET')))).toBe(offered);
    expect(Boolean(screen.queryByText(en('Auth.NO_ACCOUNT_BY_INVITATION')))).toBe(!offered);
  });

  it('puts the forgotten password and signing up below the form, one line each, reached last with Tab', async () => {
    renderSignIn({ authMethods: { ...PASSWORD_ONLY, password_reset: true, signup_modes: ['self_signup_open'] } });

    const form = document.querySelector('form');
    const reset = button('Auth.RESET_PASSWORD_ACTION_LABEL');
    const signUp = button('Auth.LOGIN_SIGNUP_BUTTON');
    expect(reset.textContent).toBe(en('Auth.RESET_PASSWORD_ACTION'));
    expect(form.contains(reset)).toBe(false);
    expect(reset.parentElement.textContent).toContain(en('Auth.LOGIN_FORGOT_PASSWORD_BUTTON'));
    expect(signUp.parentElement.textContent).toContain(en('Auth.NO_ACCOUNT_YET'));
    expect(reset.parentElement).not.toBe(signUp.parentElement);

    await userEvent.click(document.body);
    const order = [];
    for (let step = 0; step < 6; step += 1) {
      await userEvent.tab();
      order.push(document.activeElement);
    }
    expect(order[0]).toBe(emailField());
    expect(order[1]).toBe(passwordField());
    expect(order[3]).toBe(button('Auth.PAGE_LOGIN_TITLE'));
    expect(order.slice(4)).toEqual([reset, signUp]);
  });

  it('shows the forgotten password to an embedding app only with a handler', () => {
    const forgot = vi.fn();
    const { unmount } = renderSignIn({ element: <LoginContent onForgotPassword={forgot} /> });
    fireEvent.click(button('Auth.RESET_PASSWORD_ACTION_LABEL'));
    expect(forgot).toHaveBeenCalledTimes(1);
    unmount();

    renderSignIn({ element: <LoginContent /> });
    expect(queryButton('Auth.RESET_PASSWORD_ACTION_LABEL')).toBeNull();
  });

  it('draws no title where an app embeds it', () => {
    renderSignIn({ element: <LoginContent /> });

    expect(screen.queryByRole('heading')).toBeNull();
    expect(button('Auth.PAGE_LOGIN_TITLE')).toBeTruthy();
  });
});

describe('the other ways one by one', () => {
  const ways = () => within(screen.getByRole('group', { name: en('Auth.SIGN_IN_OTHER_WAYS') }))
    .getAllByRole('button')
    .map((way) => way.getAttribute('aria-label'));

  it.each([
    ['Google alone', { social_login: true, social_providers: ['google'] }, 'Auth.SIGN_IN_WITH_GOOGLE'],
    ['Microsoft alone', { social_login: true, social_providers: ['microsoft'] }, 'Auth.SIGN_IN_WITH_MICROSOFT'],
    ['a passkey alone', { passkey_login: true }, 'Auth.SIGN_IN_WITH_PASSKEY'],
  ])('shows %s', (_name, offered, key) => {
    renderSignIn({ authMethods: { ...PASSWORD_ONLY, ...offered } });

    expect(ways()).toEqual([en(key)]);
  });

  it('shows no passkey where the browser cannot use one', () => {
    delete window.PublicKeyCredential;
    renderSignIn();

    expect(ways()).toEqual([en('Auth.SIGN_IN_WITH_GOOGLE'), en('Auth.SIGN_IN_WITH_MICROSOFT')]);
  });

  it('shows no provider button where the list of providers is empty', () => {
    renderSignIn({ authMethods: { ...EVERYTHING, social_providers: [] } });

    expect(ways()).toEqual([en('Auth.SIGN_IN_WITH_PASSKEY')]);
  });
});

describe('starting a provider', () => {
  it('blocks the buttons while it starts', () => {
    startSocialLogin.mockReturnValue(new Promise(() => {}));
    renderSignIn();

    fireEvent.click(button('Auth.SIGN_IN_WITH_GOOGLE'));

    expect(startSocialLogin).toHaveBeenCalledWith('google');
    ['Auth.SIGN_IN_WITH_GOOGLE', 'Auth.SIGN_IN_WITH_MICROSOFT', 'Auth.PAGE_LOGIN_TITLE']
      .forEach((key) => expect(button(key).disabled).toBe(true));
  });

  it('frees the buttons when the browser brings the page back as it was left', () => {
    startSocialLogin.mockReturnValue(new Promise(() => {}));
    renderSignIn();
    fireEvent.click(button('Auth.SIGN_IN_WITH_GOOGLE'));

    const restored = new Event('pageshow');
    Object.defineProperty(restored, 'persisted', { value: true });
    act(() => {
      window.dispatchEvent(restored);
    });

    expect(button('Auth.SIGN_IN_WITH_GOOGLE').disabled).toBe(false);
  });

  it('says why it could not start and lets the buttons be pressed again', async () => {
    startSocialLogin.mockRejectedValue({ code: 'Auth.SOCIAL_LOGIN_FAILED' });
    renderSignIn();

    fireEvent.click(button('Auth.SIGN_IN_WITH_GOOGLE'));

    expect((await screen.findByRole('alert')).textContent).toBe(en('Auth.SOCIAL_LOGIN_FAILED'));
    ['Auth.SIGN_IN_WITH_GOOGLE', 'Auth.SIGN_IN_WITH_MICROSOFT', 'Auth.PAGE_LOGIN_TITLE']
      .forEach((key) => expect(button(key).disabled).toBe(false));
  });

  it('asks nothing about a Google account where an app embeds the sign-in without providers', () => {
    renderSignIn({
      route: '/setup?error=signup_available',
      element: <LoginContent showProviders={false} />,
    });

    expect(button('Auth.PAGE_LOGIN_TITLE')).toBeTruthy();
    expect(queryButton('Auth.OPEN_ACCOUNT')).toBeNull();
    expect(providerSignUpApi.fetchProviderSignUpEmail).not.toHaveBeenCalled();
  });
});

describe('why something did not work', () => {
  it.each([
    ['no_account', 'Auth.PROVIDER_NO_ACCOUNT'],
    ['invitation_pending', 'Auth.PROVIDER_INVITATION_PENDING'],
    ['not_connected', 'Auth.PROVIDER_NOT_CONNECTED'],
    ['cancelled', 'Auth.SOCIAL_RETURN_FAILED'],
  ])('names the reason for the provider answer %s', (code, key) => {
    window.sessionStorage.setItem('ui-core:sign-in-provider', 'google');
    renderSignIn({ route: `/login?error=${code}&error_process=login` });

    expect(screen.getByRole('alert').textContent).toBe(withProvider(key));
    expect(emailField()).toBeTruthy();
  });

  it('keeps the general message where it cannot tell which provider it was', () => {
    renderSignIn({ route: '/login?error=unknown&error_process=login' });

    expect(screen.getByRole('alert').textContent).toBe(en('Auth.SOCIAL_LOGIN_FAILED'));
  });

  it('asks before opening an account when Google answers that one can be opened', async () => {
    providerSignUpApi.fetchProviderSignUpEmail.mockResolvedValue('lina@example.org');
    renderSignIn({ route: '/login?error=signup_available&error_process=login' });

    expect(await screen.findByRole('button', { name: en('Auth.OPEN_ACCOUNT') })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(providerSignUpApi.confirmProviderSignUp).not.toHaveBeenCalled();
  });

  it('keeps the address and marks both fields after a wrong password', async () => {
    authApi.loginWithPassword.mockRejectedValue(
      Object.assign(new Error('nope'), { status: 400, code: 'Auth.LOGIN_FAILED' }),
    );
    renderSignIn();

    signIn();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(en('Auth.LOGIN_FAILED'));
    expect(emailField().value).toBe('lina@example.org');
    [emailField(), passwordField()].forEach((field) => {
      expect(field.getAttribute('aria-invalid')).toBe('true');
      expect(field.getAttribute('aria-describedby')).toContain(alert.id);
    });
  });
});

describe('the second step', () => {
  beforeEach(() => {
    authApi.loginWithPassword.mockResolvedValue({
      needsMfa: true, availableTypes: ['totp', 'recovery_codes', 'webauthn'],
    });
  });

  const codeField = (key = 'Auth.MFA_CODE_LABEL') => screen.getByRole('textbox', { name: en(key) });

  async function secondStep() {
    renderSignIn();
    signIn();
    await screen.findByRole('heading', { name: en('Auth.MFA_CODE_TITLE') });
  }

  it('asks for one code and keeps the other ways one press away', async () => {
    await secondStep();

    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(button('Auth.LOGIN_USE_PASSKEY_BUTTON')).toBeTruthy();
    fireEvent.click(button('Auth.MFA_USE_RECOVERY_CODE'));
    expect(codeField('Auth.MFA_RECOVERY_CODE_LABEL')).toBeTruthy();
    fireEvent.click(button('Auth.BACK_TO_LOGIN'));
    expect(screen.getByRole('heading', { name: en('Auth.PAGE_LOGIN_TITLE') })).toBeTruthy();
  });

  it('sends the code', async () => {
    authApi.authenticateWithMFA.mockResolvedValue({});
    authApi.fetchCurrentUser.mockResolvedValue({ id: 1 });
    await secondStep();

    fireEvent.change(codeField(), { target: { value: '123456' } });
    fireEvent.click(button('Auth.MFA_VERIFY'));

    await waitFor(() => expect(authApi.authenticateWithMFA).toHaveBeenCalledWith({ code: '123456' }));
  });

  it('asks the support for help with the address of the sign-in', async () => {
    authApi.requestMfaSupportHelp.mockResolvedValue({});
    await secondStep();

    fireEvent.click(button('Auth.MFA_NEED_HELP'));
    fireEvent.click(button('Auth.MFA_HELP_SUBMIT'));

    expect(await screen.findByText(en('Auth.MFA_HELP_REQUESTED'))).toBeTruthy();
    expect(authApi.requestMfaSupportHelp).toHaveBeenCalledWith('lina@example.org', '');
  });
});
