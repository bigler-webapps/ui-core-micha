// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import { createInstance } from 'i18next';
import { MemoryRouter } from 'react-router-dom';

const authApi = vi.hoisted(() => ({
  confirmRegistration: vi.fn(),
  fetchCurrentUser: vi.fn(),
  fetchRecoverySessionToken: vi.fn(),
  submitRegistrationRequest: vi.fn(),
}));
const providerSignUpApi = vi.hoisted(() => ({
  fetchProviderSignUpEmail: vi.fn(),
  confirmProviderSignUp: vi.fn(),
}));

vi.mock('../src/auth/authApi', () => authApi);
vi.mock('../src/auth/providerSignUpApi', () => providerSignUpApi);
vi.mock('../src/utils/authService', () => ({ loginWithPasskey: vi.fn(), startSocialLogin: vi.fn() }));

import { AuthContext } from '../src/auth/AuthContext';
import { authTranslations } from '../src/i18n/authTranslations';
import { SignUpContent } from '../src/components/SignUpContent';
import { LoginPage } from '../src/pages/LoginPage';
import { SignUpPage } from '../src/pages/SignUpPage';
import { SignupConfirmPage } from '../src/pages/SignupConfirmPage';

const en = (key, values = {}) => Object.entries(values).reduce(
  (text, [name, value]) => text.replace(`{{${name}}}`, value),
  authTranslations[key].en,
);

const GOOGLE = { social_login: true, social_providers: ['google'] };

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
  authApi.submitRegistrationRequest.mockResolvedValue({ code: 'Auth.INVITE_SENT' });
});

afterEach(cleanup);

function renderAt(route, element, authMethods, login = vi.fn()) {
  return render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[route]}>
        <AuthContext.Provider value={{ user: null, loading: false, login, authMethods }}>
          {element}
        </AuthContext.Provider>
      </MemoryRouter>
    </I18nextProvider>,
  );
}

const signUp = (signupModes, { route = '/signup', ...authMethods } = {}) => (
  renderAt(route, <SignUpPage />, { signup_modes: signupModes, ...authMethods })
);

const button = (key) => screen.getByRole('button', { name: en(key) });
const queryButton = (key) => screen.queryByRole('button', { name: en(key) });
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;
const emailField = () => screen.getByRole('textbox', { name: new RegExp(en('Auth.EMAIL_LABEL')) });
const codeField = () => screen.queryByRole('textbox', { name: new RegExp(en('Auth.ACCESS_CODE_LABEL')) });

function send(address = 'lina@example.org') {
  fireEvent.change(emailField(), { target: { value: address } });
  fireEvent.click(button('Auth.SIGNUP_SUBMIT'));
}

const sentData = () => authApi.submitRegistrationRequest.mock.calls[0][0];

describe('opening an account with Google', () => {
  it.each([
    [['self_signup_open'], true],
    [['self_signup_email_domain', 'self_signup_access_code'], false],
  ])('has its button for the rules %j: %s', (signupModes, offered) => {
    signUp(signupModes, GOOGLE);

    expect(Boolean(queryButton('Auth.SIGNUP_WITH_GOOGLE'))).toBe(offered);
  });

  const returnFromGoogle = (login) => renderAt(
    '/login?error=signup_available&error_process=login',
    <LoginPage />,
    { password_login: true, signup_modes: ['self_signup_open'], ...GOOGLE },
    login,
  );

  it('sends nothing before the person asks for the account', async () => {
    providerSignUpApi.fetchProviderSignUpEmail.mockResolvedValue('lina@example.org');
    providerSignUpApi.confirmProviderSignUp.mockResolvedValue();
    authApi.fetchCurrentUser.mockResolvedValue({ id: 7 });
    const login = vi.fn();
    returnFromGoogle(login);

    const confirm = await screen.findByRole('button', { name: en('Auth.OPEN_ACCOUNT') });
    expect(document.body.textContent).toContain('lina@example.org');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(providerSignUpApi.confirmProviderSignUp).not.toHaveBeenCalled();

    fireEvent.click(confirm);

    await waitFor(() => expect(login).toHaveBeenCalledWith({ id: 7 }));
    expect(providerSignUpApi.confirmProviderSignUp).toHaveBeenCalledTimes(1);
  });

  it.each(['reading', 'confirming'])('leads back to the sign-in when the session has ended while %s', async (moment) => {
    const ended = Object.assign(new Error('gone'), { status: 409 });
    if (moment === 'reading') {
      providerSignUpApi.fetchProviderSignUpEmail.mockRejectedValue(ended);
    } else {
      providerSignUpApi.fetchProviderSignUpEmail.mockResolvedValue('lina@example.org');
      providerSignUpApi.confirmProviderSignUp.mockRejectedValue(ended);
    }
    returnFromGoogle();
    if (moment === 'confirming') {
      fireEvent.click(await screen.findByRole('button', { name: en('Auth.OPEN_ACCOUNT') }));
    }

    expect(await screen.findByText(en('Auth.PROVIDER_SIGNUP_ENDED'))).toBeTruthy();
    expect(emailField()).toBeTruthy();
  });

  it('takes the button away once an access code is typed', () => {
    signUp(['self_signup_open', 'self_signup_access_code'], GOOGLE);

    fireEvent.click(button('Auth.SIGNUP_HAVE_ACCESS_CODE'));
    expect(button('Auth.SIGNUP_WITH_GOOGLE')).toBeTruthy();
    fireEvent.change(codeField(), { target: { value: 'sesame' } });

    expect(queryButton('Auth.SIGNUP_WITH_GOOGLE')).toBeNull();
  });

  const confirmButton = () => screen.findByRole('button', { name: en('Auth.OPEN_ACCOUNT') });

  it('uses up the answer in the address of a host that embeds the registration', async () => {
    providerSignUpApi.fetchProviderSignUpEmail.mockResolvedValue('lina@example.org');
    window.history.replaceState(null, '', '/event?error=signup_available&slot=3');
    renderAt('/event', <SignUpContent showProviders />, { signup_modes: ['self_signup_open'], ...GOOGLE });
    await confirmButton();

    fireEvent.click(button('Auth.SIGN_IN_DIFFERENTLY'));

    expect(window.location.search).toBe('?slot=3');
    expect(emailField()).toBeTruthy();
    window.history.replaceState(null, '', '/');
  });

  it('leads back to the sign-in when the server no longer allows the account', async () => {
    providerSignUpApi.fetchProviderSignUpEmail.mockRejectedValue({ status: 403 });
    returnFromGoogle();

    expect(await screen.findByText(en('Auth.PROVIDER_SIGNUP_ENDED'))).toBeTruthy();
    expect(emailField()).toBeTruthy();
  });

  it('stays and says so after another error, ready to be tried again', async () => {
    providerSignUpApi.fetchProviderSignUpEmail.mockResolvedValue('lina@example.org');
    providerSignUpApi.confirmProviderSignUp.mockRejectedValue({ status: 500 });
    returnFromGoogle();

    fireEvent.click(await confirmButton());

    expect((await screen.findByRole('alert')).textContent).toBe(en('Auth.PROVIDER_SIGNUP_FAILED'));
    expect(button('Auth.OPEN_ACCOUNT').disabled).toBe(false);
    expect(screen.queryByText(en('Auth.PROVIDER_SIGNUP_ENDED'))).toBeNull();
  });

  it('goes back to the sign-in on request without creating anything', async () => {
    providerSignUpApi.fetchProviderSignUpEmail.mockResolvedValue('lina@example.org');
    returnFromGoogle();
    await confirmButton();

    fireEvent.click(button('Auth.SIGN_IN_DIFFERENTLY'));

    expect(emailField()).toBeTruthy();
    expect(providerSignUpApi.confirmProviderSignUp).not.toHaveBeenCalled();
  });

  it('offers no account for an empty address', async () => {
    providerSignUpApi.fetchProviderSignUpEmail.mockResolvedValue('');
    returnFromGoogle();

    expect((await screen.findByRole('alert')).textContent).toBe(en('Auth.PROVIDER_SIGNUP_FAILED'));
    expect(queryButton('Auth.OPEN_ACCOUNT')).toBeNull();
    expect(button('Auth.SIGN_IN_DIFFERENTLY')).toBeTruthy();
  });

  it('only reads the user again where the account was already created', async () => {
    providerSignUpApi.fetchProviderSignUpEmail.mockResolvedValue('lina@example.org');
    providerSignUpApi.confirmProviderSignUp.mockResolvedValue();
    authApi.fetchCurrentUser
      .mockRejectedValueOnce({ status: 500 })
      .mockResolvedValueOnce({ id: 7 });
    const login = vi.fn();
    returnFromGoogle(login);

    fireEvent.click(await confirmButton());
    await screen.findByRole('alert');
    fireEvent.click(button('Auth.OPEN_ACCOUNT'));

    await waitFor(() => expect(login).toHaveBeenCalledWith({ id: 7 }));
    expect(providerSignUpApi.confirmProviderSignUp).toHaveBeenCalledTimes(1);
    expect(authApi.fetchCurrentUser).toHaveBeenCalledTimes(2);
  });
});

describe('registering by the rules of the app', () => {
  it.each([
    [['self_signup_open'], 'Auth.SIGNUP_LINK_LEAD', 'none'],
    [['self_signup_open', 'self_signup_email_domain'], 'Auth.SIGNUP_LINK_LEAD', 'none'],
    [['self_signup_open', 'self_signup_access_code'], 'Auth.SIGNUP_LINK_LEAD', 'offered'],
    [['self_signup_email_domain'], 'Auth.SIGNUP_ORGANISATION_LEAD', 'none'],
    [['self_signup_email_domain', 'self_signup_access_code'], 'Auth.SIGNUP_ORGANISATION_LEAD', 'offered'],
    [['self_signup_access_code'], 'Auth.SIGNUP_LINK_LEAD', 'required'],
    [['self_signup_access_code', 'self_signup_qr'], 'Auth.SIGNUP_LINK_LEAD', 'required'],
  ])('asks what the rules %j need', (signupModes, lead, code) => {
    signUp(signupModes);

    expect(heading()).toBe(en('Auth.OPEN_ACCOUNT'));
    expect(screen.getByText(en(lead))).toBeTruthy();
    expect(Boolean(codeField())).toBe(code === 'required');
    expect(Boolean(queryButton('Auth.SIGNUP_HAVE_ACCESS_CODE'))).toBe(code === 'offered');
  });

  it.each([[['self_signup_qr']], [[]]])('says what is needed where the rules %j leave no way', (signupModes) => {
    signUp(signupModes);

    expect(screen.getByText(en('Auth.SIGNUP_NEEDS_INVITATION'))).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it.each([
    [['self_signup_open'], 'self_signup_open'],
    [['self_signup_email_domain'], 'self_signup_email_domain'],
  ])('sends the address alone for the rules %j', async (signupModes, mode) => {
    signUp(signupModes);

    send();

    await waitFor(() => expect(authApi.submitRegistrationRequest).toHaveBeenCalled());
    expect(sentData()).toMatchObject({ email: 'lina@example.org', mode, accessCode: '', registrationContextToken: null });
  });

  it('sends the access code with the address', async () => {
    signUp(['self_signup_open', 'self_signup_access_code']);

    fireEvent.click(button('Auth.SIGNUP_HAVE_ACCESS_CODE'));
    fireEvent.change(codeField(), { target: { value: 'sesame' } });
    send();

    await waitFor(() => expect(authApi.submitRegistrationRequest).toHaveBeenCalled());
    expect(sentData()).toMatchObject({ mode: 'self_signup_access_code', accessCode: 'sesame' });
  });

  it.each([
    ['uni.example', '@uni.example'],
    ['uni.example, @lab.example, care.example', '@uni.example, @lab.example or @care.example'],
    ['a.example,b.example,c.example,d.example', null],
  ])('names the endings of %j before anything is typed', (hint, endings) => {
    signUp(['self_signup_email_domain'], { email_domain_hint: hint });

    expect(screen.getByText(endings
      ? en('Auth.SIGNUP_ENDINGS_LEAD', { endings })
      : en('Auth.SIGNUP_ORGANISATION_LEAD'))).toBeTruthy();
  });

  it('keeps an address with another ending in the field and says so', async () => {
    authApi.submitRegistrationRequest.mockRejectedValue({ code: 'Auth.EMAIL_DOMAIN_NOT_ALLOWED' });
    signUp(['self_signup_email_domain'], { email_domain_hint: 'uni.example' });

    send('lina@elsewhere.example');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(en('Auth.EMAIL_DOMAIN_NOT_ALLOWED'));
    expect(emailField().value).toBe('lina@elsewhere.example');
    expect(emailField().getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(en('Auth.SIGNUP_ENDINGS_LEAD', { endings: '@uni.example' }))).toBeTruthy();
  });
});

describe('a registration link', () => {
  const byLink = { route: '/signup?rt=link-token', ...GOOGLE };

  it('welcomes to the app and asks for the address only', async () => {
    signUp(['self_signup_open', 'self_signup_access_code', 'self_signup_qr'], byLink);

    expect(heading()).toBe(en('Auth.WELCOME_TO_APP', { app: 'App.NAME' }));
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(queryButton('Auth.SIGNUP_WITH_GOOGLE')).toBeNull();
    expect(queryButton('Auth.SIGNUP_HAVE_ACCESS_CODE')).toBeNull();

    send();

    await waitFor(() => expect(authApi.submitRegistrationRequest).toHaveBeenCalled());
    expect(sentData()).toMatchObject({ mode: 'self_signup_qr', registrationContextToken: 'link-token', accessCode: '' });
  });

  it.each(['Auth.SIGNUP_QR_EXPIRED', 'Auth.SIGNUP_QR_INVALID', 'Auth.SELF_SIGNUP_DISABLED'])(
    'says that it is no longer valid after %s and leads on where registration is open',
    async (code) => {
      authApi.submitRegistrationRequest.mockRejectedValueOnce({ code });
      signUp(['self_signup_open', 'self_signup_qr'], byLink);

      send();

      await screen.findByRole('heading', { name: en('Auth.LINK_EXPIRED_TITLE') });
      expect(screen.getByText(en('Auth.REGISTRATION_LINK_EXPIRED_LEAD'))).toBeTruthy();

      fireEvent.click(button('Auth.OPEN_ACCOUNT_WITHOUT_LINK'));
      send();

      await waitFor(() => expect(authApi.submitRegistrationRequest).toHaveBeenCalledTimes(2));
      expect(authApi.submitRegistrationRequest.mock.calls[1][0])
        .toMatchObject({ mode: 'self_signup_open', registrationContextToken: null });
    },
  );

  it('offers no way on where registration is not open', async () => {
    authApi.submitRegistrationRequest.mockRejectedValue({ code: 'Auth.SIGNUP_QR_EXPIRED' });
    signUp(['self_signup_qr'], { route: '/signup?rt=link-token' });
    // By link the form is there although no other way exists.
    send();

    await screen.findByRole('heading', { name: en('Auth.LINK_EXPIRED_TITLE') });
    expect(queryButton('Auth.OPEN_ACCOUNT_WITHOUT_LINK')).toBeNull();
    expect(button('Auth.BACK_TO_LOGIN')).toBeTruthy();
  });

  it.each(['Auth.QR_TOKEN_EXHAUSTED', 'Auth.SELF_SIGNUP_DISABLED'])('says the same after %s at the confirmation', async (code) => {
    authApi.confirmRegistration.mockRejectedValue({ code });
    renderAt('/signup/confirm/?token=pending', <SignupConfirmPage />, { signup_modes: ['self_signup_qr'] });

    fireEvent.change(
      screen.getByLabelText(new RegExp(en('Auth.LOGIN_PASSWORD_LABEL')), { selector: 'input' }),
      { target: { value: 'a-fine-password' } },
    );
    fireEvent.click(button('Auth.SIGNUP_CONFIRM_SUBMIT'));

    await screen.findByRole('heading', { name: en('Auth.LINK_EXPIRED_TITLE') });
    expect(screen.getByText(en('Auth.REGISTRATION_LINK_EXPIRED_LEAD'))).toBeTruthy();
    expect(queryButton('Auth.OPEN_ACCOUNT_WITHOUT_LINK')).toBeNull();
  });
});
