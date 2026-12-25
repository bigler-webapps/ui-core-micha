// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import { createInstance } from 'i18next';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import userEvent from '@testing-library/user-event';

vi.mock('../src/auth/authApi', () => ({
  authenticateWithMFA: vi.fn(),
  changePassword: vi.fn(),
  fetchAuthenticators: vi.fn(),
  fetchConnectedAccounts: vi.fn(),
  fetchCurrentUser: vi.fn(),
  fetchPasskeys: vi.fn(),
  requestMfaSupportHelp: vi.fn(),
  submitRegistrationRequest: vi.fn(),
  updateUserProfile: vi.fn(),
}));
vi.mock('../src/utils/authService', () => ({
  loginWithPasskey: vi.fn(), registerPasskey: vi.fn(), startSocialLogin: vi.fn(),
}));

import { AuthContext } from '../src/auth/AuthContext';
import { LoginForm } from '../src/components/LoginForm';
import { MfaLoginComponent } from '../src/components/MfaLoginComponent';
import { PasswordChangeForm } from '../src/components/PasswordChangeForm';
import { PasswordResetRequestForm } from '../src/components/PasswordResetRequestForm';
import { PasswordSetForm } from '../src/components/PasswordSetForm';
import { SignUpContent } from '../src/components/SignUpContent';
import { AboveLabelField } from '../src/components/AboveLabelField';
import { ProfileStepContent } from '../src/components/ProfileStepContent';
import { MyAccountPage } from '../src/account/MyAccountPage';
import { fetchAuthenticators, fetchConnectedAccounts, fetchPasskeys } from '../src/auth/authApi';
import { authTranslations } from '../src/i18n/authTranslations';
import { createAppTheme } from '../src/theme/createAppTheme';
import { USER, makeAccountI18n, renderAccount } from './myAccountTestUtils';

const en = (key) => authTranslations[key].en;

let i18n;
let accountI18n;

beforeAll(async () => {
  accountI18n = await makeAccountI18n('en');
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

afterEach(cleanup);

const renderIn = (element, authMethods = {}, user = null) => render(
  <I18nextProvider i18n={i18n}>
    <MemoryRouter>
      <AuthContext.Provider value={{ user, loading: false, login: vi.fn(), authMethods }}>
        {element}
      </AuthContext.Provider>
    </MemoryRouter>
  </I18nextProvider>,
);

const inputNamed = (name) => document.querySelector(`input[name="${name}"], textarea[name="${name}"]`);

// The label of the field: a real <label for> above the field, without an asterisk.
async function expectLabelAbove(input, text) {
  const label = document.querySelector(`label[for="${input.id}"]`);
  expect(label, `label of ${text}`).toBeTruthy();
  expect(label.textContent).toBe(text);
  expect(label.textContent).not.toContain('*');
  // A click on the label puts the cursor into the field.
  expect(label.control).toBe(input);
  input.blur();
  expect(document.activeElement).not.toBe(input);
  await userEvent.click(label);
  expect(document.activeElement).toBe(input);
  // The label comes before the field in the page and is not inside the field's outline.
  expect(label.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(label.closest('.MuiInputBase-root')).toBeNull();
  expect(document.querySelector('.MuiInputLabel-root')).toBeNull();
  expect(document.querySelector('.MuiFormLabel-asterisk')).toBeNull();
  const field = screen.getByLabelText(text, { selector: 'input,textarea' });
  expect(field).toBe(input);
}

describe('labels above the fields of the sign-in pages', () => {
  it('keeps name, type, autocomplete and required of the sign-in fields', async () => {
    renderIn(<LoginForm onSubmit={vi.fn()} onForgotPassword={vi.fn()} onSocialLogin={vi.fn()} />);

    const email = inputNamed('email');
    const password = inputNamed('password');
    await expectLabelAbove(email, en('Auth.EMAIL_LABEL'));
    expect(email.type).toBe('email');
    expect(email.getAttribute('autocomplete')).toBe('username');
    expect(email.required).toBe(true);
    expect(screen.getByRole('textbox', { name: en('Auth.EMAIL_LABEL') })).toBe(email);

    await expectLabelAbove(password, en('Auth.LOGIN_PASSWORD_LABEL'));
    expect(password.type).toBe('password');
    expect(password.getAttribute('autocomplete')).toBe('current-password');
    expect(password.required).toBe(true);
  });

  it('puts "Passwort vergessen?" on the label line of the password, after the field in the page', () => {
    const forgot = vi.fn();
    renderIn(<LoginForm onSubmit={vi.fn()} onForgotPassword={forgot} />);

    const password = inputNamed('password');
    const label = document.querySelector(`label[for="${password.id}"]`);
    const button = screen.getByRole('button', { name: en('Auth.LOGIN_FORGOT_PASSWORD_BUTTON') });
    const block = label.parentElement.parentElement;
    expect(block.contains(button)).toBe(true);
    expect(block.contains(password)).toBe(true);
    expect(label.parentElement.contains(button)).toBe(false);
    expect(password.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    fireEvent.click(button);
    expect(forgot).toHaveBeenCalledTimes(1);
  });

  it('reaches the password before "Passwort vergessen?" with Tab', async () => {
    renderIn(<LoginForm onSubmit={vi.fn()} onForgotPassword={vi.fn()} onSocialLogin={vi.fn()} />);

    await userEvent.click(document.body);
    const order = [];
    for (let step = 0; step < 4; step += 1) {
      await userEvent.tab();
      order.push(document.activeElement);
    }

    expect(order[0]).toBe(inputNamed('email'));
    expect(order[1]).toBe(inputNamed('password'));
    expect(order[2]).toBe(screen.getByRole('button', { name: new RegExp(en('Auth.LOGIN_PASSWORD_LABEL')) }));
    expect(order[3]).toBe(screen.getByRole('button', { name: en('Auth.LOGIN_FORGOT_PASSWORD_BUTTON') }));
  });

  it('marks both fields and names the error for a refused sign-in', () => {
    renderIn(
      <>
        <p id="login-error">{en('Auth.INVALID_CREDENTIALS')}</p>
        <LoginForm onSubmit={vi.fn()} invalid errorId="login-error" />
      </>,
    );

    for (const name of ['email', 'password']) {
      const input = inputNamed(name);
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(input.getAttribute('aria-describedby')).toBe('login-error');
      expect(document.getElementById(input.getAttribute('aria-describedby')).textContent)
        .toBe(en('Auth.INVALID_CREDENTIALS'));
    }
  });

  it('shows only the forgot button and the providers without onSubmit', () => {
    const forgot = vi.fn();
    const social = vi.fn();
    renderIn(<LoginForm onForgotPassword={forgot} onSocialLogin={social} />);

    expect(document.querySelector('form')).toBeNull();
    expect(inputNamed('email')).toBeNull();
    expect(inputNamed('password')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: en('Auth.LOGIN_FORGOT_PASSWORD_BUTTON') }));
    expect(forgot).toHaveBeenCalledTimes(1);
    const group = screen.getByRole('group', { name: en('Auth.SIGN_IN_OTHER_WAYS') });
    fireEvent.click(within(group).getByRole('button', { name: en('Auth.SIGN_IN_WITH_GOOGLE') }));
    expect(social).toHaveBeenCalledTimes(1);
  });

  it('keeps the password field showable under the label, named after it', () => {
    renderIn(<LoginForm onSubmit={vi.fn()} />);

    const toggle = screen.getByRole('button', { name: new RegExp(en('Auth.LOGIN_PASSWORD_LABEL')) });
    fireEvent.click(toggle);
    expect(inputNamed('password').type).toBe('text');
  });

  it('shows the address field of the password reset request', async () => {
    renderIn(<PasswordResetRequestForm onSubmit={vi.fn()} />);

    const email = inputNamed('email');
    await expectLabelAbove(email, en('Auth.EMAIL_LABEL'));
    expect(email.type).toBe('email');
    expect(email.getAttribute('autocomplete')).toBe('username');
    expect(email.required).toBe(true);
  });

  it('shows the fields of the password change', async () => {
    renderIn(<PasswordChangeForm onSubmit={vi.fn()} />);

    const [current, next] = document.querySelectorAll('input[type="password"]');
    await expectLabelAbove(current, en('Auth.CURRENT_PASSWORD_LABEL'));
    await expectLabelAbove(next, en('Auth.NEW_PASSWORD_LABEL'));
    expect(current.required).toBe(true);
    expect(next.required).toBe(true);
    // The component sets neither a name nor an autocomplete value.
    for (const input of [current, next]) {
      expect(input.type).toBe('password');
      expect(input.getAttribute('name')).toBeNull();
      expect(input.getAttribute('autocomplete')).toBeNull();
    }
    expect(document.getElementById(next.getAttribute('aria-describedby')).textContent)
      .toBe(en('Auth.PASSWORD_RULES_HINT'));
  });

  it('shows the new password with its local error', async () => {
    renderIn(<PasswordSetForm onSubmit={vi.fn()} />);

    const password = inputNamed('new_password');
    await expectLabelAbove(password, en('Auth.NEW_PASSWORD_LABEL'));
    expect(password.getAttribute('autocomplete')).toBe('new-password');
    expect(password.type).toBe('password');
    // The form is `noValidate` and the server validates: the component does not set `required`.
    expect(password.required).toBe(false);

    fireEvent.submit(password.closest('form'));
    expect(password.getAttribute('aria-invalid')).toBe('true');
    const message = document.getElementById(password.getAttribute('aria-describedby'));
    expect(message.textContent.length).toBeGreaterThan(0);
  });

  it('shows the code field of the second step', async () => {
    renderIn(<MfaLoginComponent availableTypes={['totp']} onSuccess={vi.fn()} onCancel={vi.fn()} />);

    const code = inputNamed('code');
    await expectLabelAbove(code, en('Auth.MFA_CODE_LABEL'));
    expect(code.type).toBe('text');
    expect(code.required).toBe(false);
    expect(code.getAttribute('autocomplete')).toBe('one-time-code');
    expect(code.getAttribute('inputmode')).toBe('numeric');
  });

  it('shows the recovery code field of the second step', async () => {
    renderIn(<MfaLoginComponent availableTypes={['recovery_codes']} onSuccess={vi.fn()} onCancel={vi.fn()} />);

    const code = inputNamed('code');
    await expectLabelAbove(code, en('Auth.MFA_RECOVERY_CODE_LABEL'));
    expect(code.type).toBe('text');
    expect(code.required).toBe(false);
    expect(code.getAttribute('autocomplete')).toBe('one-time-code');
    expect(code.getAttribute('inputmode')).toBe('text');
  });

  it('shows the address field and the access code of the registration', async () => {
    renderIn(<SignUpContent />, { signup_modes: ['self_signup_access_code'] });

    const email = inputNamed('email');
    await expectLabelAbove(email, en('Auth.EMAIL_LABEL'));
    expect(email.type).toBe('email');
    expect(email.getAttribute('autocomplete')).toBe('email');
    expect(email.required).toBe(true);

    const accessCode = inputNamed('access_code');
    await expectLabelAbove(accessCode, en('Auth.ACCESS_CODE_LABEL'));
    expect(accessCode.getAttribute('autocomplete')).toBe('off');
    expect(accessCode.required).toBe(true);
  });

  it('shows the password rows of "Mein Konto" with their labels above', async () => {
    fetchAuthenticators.mockResolvedValue([]);
    fetchPasskeys.mockResolvedValue([]);
    fetchConnectedAccounts.mockResolvedValue([]);
    renderAccount(<MyAccountPage />, { i18n: accountI18n, route: '/account?row=password', user: USER });

    await screen.findByLabelText(authTranslations['MyAccount.PASSWORD_CURRENT'].en);
    const fields = document.querySelectorAll('input[type="password"]');
    expect(fields.length).toBe(2);
    const [current, next] = fields;
    await expectLabelAbove(current, authTranslations['MyAccount.PASSWORD_CURRENT'].en);
    await expectLabelAbove(next, authTranslations['MyAccount.PASSWORD_NEW'].en);
    for (const input of [current, next]) {
      expect(input.type).toBe('password');
      // The rows set no `required`; the server validates.
      expect(input.required).toBe(false);
    }
    expect(current.getAttribute('autocomplete')).toBe('current-password');
    expect(next.getAttribute('autocomplete')).toBe('new-password');
    expect(screen.getByLabelText(authTranslations['MyAccount.PASSWORD_CURRENT'].en, { selector: 'input' })).toBe(current);
    expect(screen.getByLabelText(authTranslations['MyAccount.PASSWORD_NEW'].en, { selector: 'input' })).toBe(next);
  });

  it('shows the first and last name of the profile step, with the error for missing names', async () => {
    renderIn(
      <ProfileStepContent />,
      {},
      { id: 7, email: 'a@example.org', first_name: '', last_name: '' },
    );

    const first = screen.getByLabelText(en('Profile.FIRST_NAME_LABEL'), { selector: 'input' });
    const last = screen.getByLabelText(en('Profile.LAST_NAME_LABEL'), { selector: 'input' });
    await expectLabelAbove(first, en('Profile.FIRST_NAME_LABEL'));
    await expectLabelAbove(last, en('Profile.LAST_NAME_LABEL'));
    expect(first.getAttribute('autocomplete')).toBe('given-name');
    expect(last.getAttribute('autocomplete')).toBe('family-name');
    expect(first.type).toBe('text');
    expect(last.type).toBe('text');
    expect(first.required).toBe(true);
    expect(last.required).toBe(true);
    expect(screen.getByRole('textbox', { name: en('Profile.FIRST_NAME_LABEL') })).toBe(first);
    expect(screen.getByRole('textbox', { name: en('Profile.LAST_NAME_LABEL') })).toBe(last);

    fireEvent.submit(first.closest('form'));
    expect(screen.getByRole('alert').textContent).toBe(en('Auth.PROFILE_NAME_REQUIRED'));
  });

  it('shows the message field of the help request of the second step', async () => {
    renderIn(<MfaLoginComponent availableTypes={['totp']} onSuccess={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: en('Auth.MFA_NEED_HELP') }));

    const message = inputNamed('message');
    expect(message.tagName).toBe('TEXTAREA');
    await expectLabelAbove(message, en('Auth.MFA_HELP_MESSAGE_LABEL'));
    expect(message.required).toBe(false);
    expect(message.getAttribute('placeholder')).toBe(en('Auth.MFA_HELP_MESSAGE_PLACEHOLDER'));
    expect(screen.getByRole('textbox', { name: en('Auth.MFA_HELP_MESSAGE_LABEL') })).toBe(message);
  });
});

describe('the label line of a field', () => {
  it('puts the field above the action on the label line, so the whole input stays clickable', () => {
    renderIn(<LoginForm onSubmit={vi.fn()} onForgotPassword={vi.fn()} />);

    const password = inputNamed('password');
    const button = screen.getByRole('button', { name: en('Auth.LOGIN_FORGOT_PASSWORD_BUTTON') });
    const fieldBox = password.closest('.MuiTextField-root').parentElement;
    const actionBox = button.parentElement;

    expect(getComputedStyle(actionBox).position).toBe('absolute');
    expect(getComputedStyle(fieldBox).position).toBe('relative');
    expect(getComputedStyle(fieldBox).zIndex).toBe('1');
    expect(getComputedStyle(actionBox).zIndex).toBe('auto');
    // The eye button belongs to the field, below the action in the stacking order.
    expect(fieldBox.contains(password.closest('.MuiInputBase-root').querySelector('button'))).toBe(true);
    expect(fieldBox.contains(button)).toBe(false);
    // The action comes after the field in the page, so the field's higher z-index is what keeps it clickable.
    expect(password.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('colours the label of a disabled field like the library did', () => {
    const appTheme = createAppTheme({ palette: { primary: { main: '#3D5A99' } } });
    render(
      <ThemeProvider theme={appTheme}>
        <AboveLabelField label="Enabled" name="a" />
        <AboveLabelField label="Disabled" name="b" disabled />
      </ThemeProvider>,
    );

    // The same colour string as the browser (here jsdom) reads it back from an element.
    const asComputed = (colour) => {
      const probe = document.createElement('div');
      probe.style.color = colour;
      return probe.style.color;
    };
    expect(getComputedStyle(screen.getByText('Enabled')).color).toBe(asComputed(appTheme.palette.text.primary));
    expect(getComputedStyle(screen.getByText('Disabled')).color).toBe(asComputed(appTheme.palette.text.disabled));
    expect(asComputed(appTheme.palette.text.disabled)).not.toBe(asComputed(appTheme.palette.text.primary));
  });
});
