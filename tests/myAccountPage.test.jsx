// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';

vi.mock('../src/auth/authApi', () => ({
  activateTotp: vi.fn(),
  changePassword: vi.fn(),
  deactivateTotp: vi.fn(),
  deletePasskey: vi.fn(),
  disconnectAccount: vi.fn(),
  fetchAuthenticators: vi.fn(),
  fetchAuthPolicy: vi.fn(),
  fetchConnectedAccounts: vi.fn(),
  fetchCookieStatement: vi.fn(),
  fetchPasskeys: vi.fn(),
  fetchPrivacyStatement: vi.fn(),
  fetchRecoveryCodes: vi.fn(),
  generateRecoveryCodes: vi.fn(),
  requestTotpKey: vi.fn(),
  updateUserProfile: vi.fn(),
}));
vi.mock('../src/utils/authService', () => ({ registerPasskey: vi.fn(), startSocialLogin: vi.fn() }));
// Only the old account page renders these.
vi.mock('../src/components/ProfileComponent', () => ({ ProfileComponent: () => <div>Old profile content</div> }));
vi.mock('../src/components/SecurityComponent', () => ({ SecurityComponent: () => <div>Old security content</div> }));

import { AccountPasskeySettings } from '../src/account/AccountPasskeySettings';
import { AccountPasswordSettings } from '../src/account/AccountPasswordSettings';
import { MyAccountPage } from '../src/account/MyAccountPage';
import {
  fetchAuthenticators,
  fetchConnectedAccounts,
  fetchCookieStatement,
  fetchPasskeys,
  fetchPrivacyStatement,
  updateUserProfile,
} from '../src/auth/authApi';
import { AccountPage } from '../src/pages/AccountPage';
import {
  AUTH_METHODS,
  USER,
  isOpen,
  makeAccountI18n,
  makePrivacyApi,
  queryRow,
  renderAccount,
  row,
} from './myAccountTestUtils';

const REFUSED = { display: 'refused', visits: 'refused' };
const APP_ROWS = [
  { key: 'newsletter', label: 'Newsletter', state: ({ user }) => user.first_name, content: <div>Newsletter content</div> },
  { key: 'departments', label: 'My departments', state: 'Two', to: '/departments' },
  { key: 'hidden', label: 'Hidden row', visible: () => false, content: <div>Hidden content</div> },
];

const PASSKEY = { id: 1, name: 'iPhone', last_used_at: '2026-12-20T10:00:00Z' };
const GOOGLE = { uid: 'g1', display: USER.email, provider: { id: 'google', name: 'Google' } };

let i18n;

beforeAll(async () => {
  i18n = await makeAccountI18n('en');
});

beforeEach(() => {
  vi.resetAllMocks();
  window.PublicKeyCredential = function PublicKeyCredential() {};
  fetchAuthenticators.mockResolvedValue([]);
  fetchPasskeys.mockResolvedValue([PASSKEY]);
  fetchConnectedAccounts.mockResolvedValue([GOOGLE]);
});

afterEach(() => {
  cleanup();
  delete window.PublicKeyCredential;
});

const rowText = (label, text) => waitFor(() => expect(row(label).textContent).toBe(text));
const search = () => screen.getByTestId('location-search').textContent;

describe('MyAccountPage boxes and rows', () => {
  it('shows the four boxes and the present state of every row', async () => {
    renderAccount(
      <MyAccountPage appName="JG" appRows={APP_ROWS} notifications={{ state: 'By email', content: <div /> }} />,
      { i18n, privacyApi: makePrivacyApi(REFUSED) },
    );

    expect(screen.getByRole('heading', { level: 1, name: 'My account' })).toBeTruthy();
    for (const name of ['Profile', 'Sign-in', 'Settings', 'JG']) {
      expect(screen.getByRole('region', { name })).toBeTruthy();
    }
    await rowText('Password', 'Password');
    await rowText('Two-step confirmation', 'Two-step confirmationOff');
    await rowText('Passkeys', 'Passkeys1 device');
    await rowText('Google and Microsoft', 'Google and MicrosoftGoogle');
    await rowText('Notifications', 'NotificationsBy email');
    await waitFor(() => expect(row('Privacy').textContent).toBe('PrivacyOnly necessary'));
    expect(screen.getByRole('link', { name: /^My departments/ }).getAttribute('href')).toBe('/departments');
    expect(row('Newsletter').textContent).toBe('NewsletterLina');
    expect(queryRow('Hidden row')).toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('shows the states of an account with two-step on and nothing else set up', async () => {
    fetchAuthenticators.mockResolvedValue([{ type: 'totp' }]);
    fetchPasskeys.mockResolvedValue([]);
    fetchConnectedAccounts.mockResolvedValue([]);
    renderAccount(<MyAccountPage />, { i18n });

    await rowText('Two-step confirmation', 'Two-step confirmationOn');
    await rowText('Passkeys', 'PasskeysNone');
    await rowText('Google and Microsoft', 'Google and MicrosoftNot connected');
    expect(queryRow('Privacy')).toBeNull();
    expect(queryRow('Notifications')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Settings' })).toBeNull();
  });

  it.each([1, 2])('counts a passkey as the second step (required factors: %i)', async (count) => {
    fetchAuthenticators.mockResolvedValue([{ type: 'webauthn' }]);
    renderAccount(<MyAccountPage />, {
      i18n,
      user: { ...USER, security_state: { required_auth_factor_count: count } },
    });
    await rowText('Two-step confirmation', 'Two-step confirmationPasskey');
    fireEvent.click(row('Two-step confirmation'));
    expect(await screen.findByText(/confirm the sign-in with your passkey/)).toBeTruthy();
  });

  it('offers only what the app offers', () => {
    renderAccount(<MyAccountPage />, {
      i18n,
      authMethods: { ...AUTH_METHODS, password_change: false, social_login: false, mfa_enabled: false, passkeys_manage: false },
    });

    expect(screen.getByRole('region', { name: 'Profile' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Sign-in' })).toBeNull();
    expect(fetchAuthenticators).not.toHaveBeenCalled();
    expect(fetchPasskeys).not.toHaveBeenCalled();
    expect(fetchConnectedAccounts).not.toHaveBeenCalled();
  });

  it('has no provider row without configured providers', async () => {
    renderAccount(<MyAccountPage />, { i18n, authMethods: { ...AUTH_METHODS, social_providers: [] } });
    await rowText('Passkeys', 'Passkeys1 device');
    expect(queryRow('Google')).toBeNull();
    expect(row('Password')).toBeTruthy();
  });
});

describe('MyAccountPage rows', () => {
  it('keeps one row open at a time and writes it to the address', async () => {
    renderAccount(<MyAccountPage appRows={APP_ROWS} />, { i18n });
    await rowText('Passkeys', 'Passkeys1 device');

    fireEvent.click(row('Password'));
    expect(isOpen('Password')).toBe(true);
    expect(search()).toBe('?row=password');

    fireEvent.click(row('Passkeys'));
    expect(isOpen('Passkeys')).toBe(true);
    expect(isOpen('Password')).toBe(false);
    expect(screen.queryByLabelText('Current password')).toBeNull();

    fireEvent.click(row('Passkeys'));
    expect(isOpen('Passkeys')).toBe(false);
    expect(search()).toBe('');
  });

  it.each([
    ['/account?row=passkeys', 'Passkeys'],
    ['/account?tab=security', 'Password'],
    ['/account?tab=security&from=recovery', 'Two-step confirmation'],
    ['/account?tab=security&from=weak_login', 'Two-step confirmation'],
    ['/account?error=unknown&error_process=connect', 'Google and Microsoft'],
    ['/account?row=newsletter', 'Newsletter'],
  ])('opens the row of %s', (route, label) => {
    renderAccount(<MyAccountPage appRows={APP_ROWS} />, { i18n, route });
    expect(isOpen(label)).toBe(true);
  });

  it.each([
    ['recovery', 'You signed in with a recovery code.'],
    ['weak_login', 'Your account is missing a second step.'],
  ])('says why the person was sent here (%s)', (from, text) => {
    renderAccount(<MyAccountPage />, { i18n, route: `/account?from=${from}` });
    expect(screen.getByText(text, { exact: false })).toBeTruthy();

    // Closing the row stays closed although the address still says why the person came.
    fireEvent.click(row('Two-step confirmation'));
    expect(isOpen('Two-step confirmation')).toBe(false);
  });

  it('shows an app row with its content in place and leaves a page row as a link', () => {
    renderAccount(<MyAccountPage appRows={APP_ROWS} />, { i18n });
    expect(screen.queryByText('Newsletter content')).toBeNull();
    fireEvent.click(row('Newsletter'));
    expect(screen.getByText('Newsletter content')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^My departments/ })).toBeNull();
  });

  it('shows app content with the name in the profile row and saves the name', async () => {
    updateUserProfile.mockResolvedValue({ ...USER, first_name: 'Lena' });
    renderAccount(<MyAccountPage profileContent={<div>Picture content</div>} />, { i18n });
    expect(screen.queryByText('Picture content')).toBeNull();

    fireEvent.click(row('Lina Exempel'));
    expect(screen.getByText('Picture content')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Lena' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(updateUserProfile).toHaveBeenCalledWith({ first_name: 'Lena', last_name: 'Exempel' });
    expect(row('Lena Exempel')).toBeTruthy();
  });

  it('opens an app row named by its former tab address and closes it again', () => {
    renderAccount(<MyAccountPage appRows={APP_ROWS} />, { i18n, route: '/account?tab=newsletter' });
    expect(isOpen('Newsletter')).toBe(true);
    fireEvent.click(row('Newsletter'));
    expect(isOpen('Newsletter')).toBe(false);
    expect(search()).toBe('');
  });

  it('closes the row opened by a return from connecting', () => {
    renderAccount(<MyAccountPage />, { i18n, route: '/account?error=unknown&error_process=connect' });
    fireEvent.click(row('Google and Microsoft'));
    expect(isOpen('Google and Microsoft')).toBe(false);
    expect(search()).toBe('');
  });

  it.each(['row', 'tab'])('leads an address naming a page row to that page (?%s=)', async (name) => {
    renderAccount(<MyAccountPage appRows={APP_ROWS} />, { i18n, route: `/account?${name}=departments` });
    await waitFor(() => expect(screen.getByTestId('location-path').textContent).toBe('/departments'));
  });

  it('scrolls to the row an address asked for, and not on a click', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    try {
      renderAccount(<MyAccountPage />, { i18n, route: '/account?row=passkeys' });
      await rowText('Passkeys', 'Passkeys1 device');
      expect(scroll).toHaveBeenCalledTimes(1);

      fireEvent.click(row('Password'));
      fireEvent.click(row('Passkeys'));
      expect(scroll).toHaveBeenCalledTimes(1);
    } finally {
      delete Element.prototype.scrollIntoView;
    }
  });

  it.each([
    ['an authenticator app', [{ type: 'totp' }], []],
    ['a passkey', [], [PASSKEY]],
  ])('drops the missing-second-step warning once there is %s', async (_name, factors, passkeys) => {
    fetchAuthenticators.mockResolvedValue(factors);
    fetchPasskeys.mockResolvedValue(passkeys);
    renderAccount(<MyAccountPage />, { i18n, route: '/account?from=weak_login' });
    await waitFor(() => expect(screen.queryByText('Your account is missing a second step.', { exact: false })).toBeNull());
  });

  it('keeps the recovery warning with a second step set up', async () => {
    fetchAuthenticators.mockResolvedValue([{ type: 'totp' }]);
    renderAccount(<MyAccountPage />, { i18n, route: '/account?from=recovery' });
    await rowText('Two-step confirmation', 'Two-step confirmationOn');
    expect(screen.getByText('You signed in with a recovery code.', { exact: false })).toBeTruthy();
  });

  it('reads name and address again on return, once, and keeps a name being typed', async () => {
    let answer;
    const onRefresh = vi.fn(() => new Promise((resolve) => { answer = resolve; }));
    renderAccount(<MyAccountPage />, { i18n, route: '/account?row=profile', onRefresh });
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Draft' } });

    fireEvent.focus(window);
    fireEvent(document, new Event('visibilitychange'));
    expect(onRefresh).toHaveBeenCalledTimes(1);

    await act(async () => { answer({ ...USER, last_name: 'Muster', email: 'new@example.org' }); });
    expect(screen.getByLabelText('First name').value).toBe('Draft');
    expect(screen.getByLabelText('Last name').value).toBe('Muster');
    expect(screen.getByText('new@example.org')).toBeTruthy();
  });

  it('ignores a failed re-read of the profile', async () => {
    const onRefresh = vi.fn(async () => { throw new Error('offline'); });
    renderAccount(<MyAccountPage />, { i18n, onRefresh });
    await act(async () => { fireEvent.focus(window); });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(row('Lina Exempel')).toBeTruthy();
  });

  it('keeps the typed name and says when saving it failed', async () => {
    updateUserProfile.mockRejectedValue(
      Object.assign(new Error('offline'), { code: 'Auth.PROFILE_UPDATE_FAILED' }),
    );
    renderAccount(<MyAccountPage />, { i18n, route: '/account?row=profile' });
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Lena' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Your name could not be saved.');
    expect(screen.getByLabelText('First name').value).toBe('Lena');
    expect(screen.queryByText('Saved')).toBeNull();
  });

  it('opens the notifications row with its content', () => {
    renderAccount(
      <MyAccountPage notifications={{ state: 'By email', content: <div>Notification content</div> }} />,
      { i18n },
    );
    expect(screen.queryByText('Notification content')).toBeNull();
    fireEvent.click(row('Notifications'));
    expect(screen.getByText('Notification content')).toBeTruthy();
  });

  it('claims nothing for a visitor or while the account loads', () => {
    renderAccount(<MyAccountPage />, { i18n, user: null });
    expect(screen.getByRole('alert').textContent).toContain('You are not signed in.');
    cleanup();
    renderAccount(<MyAccountPage />, { i18n, user: null, loading: true });
    expect(screen.getByRole('progressbar')).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-label')).toBeTruthy();
    expect(fetchPasskeys).not.toHaveBeenCalled();
  });
});

describe('MyAccountPage security notice without authenticator apps', () => {
  it.each(['weak_login', 'recovery'])('opens the passkeys, where the action is (%s)', (from) => {
    renderAccount(<MyAccountPage />, {
      i18n,
      authMethods: { ...AUTH_METHODS, mfa_totp: false },
      route: `/account?from=${from}`,
    });
    expect(isOpen('Passkeys')).toBe(true);
    expect(isOpen('Two-step confirmation')).toBe(false);
  });
});

describe('MyAccountPage statement texts', () => {
  const PROFILE = '/account?row=profile';
  const statement = (name) => screen.queryByRole('button', { name });

  it('shows both statements, collapsed, in the opened profile of an app without the privacy layer', async () => {
    fetchPrivacyStatement.mockResolvedValue('Privacy line one\nPrivacy line two');
    fetchCookieStatement.mockResolvedValue('Cookie text');
    renderAccount(<MyAccountPage />, { i18n });
    expect(fetchPrivacyStatement).not.toHaveBeenCalled();
    expect(fetchCookieStatement).not.toHaveBeenCalled();

    fireEvent.click(row('Lina Exempel'));
    const privacyText = await screen.findByText('Privacy line one Privacy line two');
    expect(privacyText.textContent).toBe('Privacy line one\nPrivacy line two');
    expect(await screen.findByText('Cookie text')).toBeTruthy();
    expect(statement('Privacy statement').getAttribute('aria-expanded')).toBe('false');
    expect(statement('Cookie statement').getAttribute('aria-expanded')).toBe('false');
  });

  it('says that a statement is unavailable when it fails or is empty', async () => {
    fetchPrivacyStatement.mockRejectedValue(new Error('offline'));
    fetchCookieStatement.mockResolvedValue('');
    renderAccount(<MyAccountPage />, { i18n, route: PROFILE });

    expect(await screen.findByText('The privacy statement is currently unavailable.')).toBeTruthy();
    expect(await screen.findByText('The cookie statement is currently unavailable.')).toBeTruthy();
  });

  it.each([
    ['with the privacy layer', () => ({ privacyApi: makePrivacyApi(REFUSED) }), {}],
    ['when the app turns them off', () => ({}), { showProfileStatements: false }],
  ])('neither shows nor requests them %s', (_name, options, props) => {
    renderAccount(<MyAccountPage {...props} />, { i18n, route: PROFILE, ...options() });

    expect(screen.getByLabelText('First name')).toBeTruthy();
    expect(statement('Privacy statement')).toBeNull();
    expect(statement('Cookie statement')).toBeNull();
    expect(fetchPrivacyStatement).not.toHaveBeenCalled();
    expect(fetchCookieStatement).not.toHaveBeenCalled();
  });
});

describe('MyAccountPage state that could not be read', () => {
  it('does not show it as off or none, and reads it again on retry', async () => {
    const failure = new Error('offline');
    fetchAuthenticators.mockRejectedValue(failure);
    fetchPasskeys.mockRejectedValue(failure);
    fetchConnectedAccounts.mockRejectedValue(failure);
    renderAccount(<MyAccountPage />, { i18n });

    await rowText('Two-step confirmation', 'Two-step confirmationNot loaded');
    await rowText('Passkeys', 'PasskeysNot loaded');
    await rowText('Google and Microsoft', 'Google and MicrosoftNot loaded');

    fireEvent.click(row('Passkeys'));
    const region = screen.getByRole('region', { name: 'Passkeys' });
    expect(await within(region).findByText('This could not be loaded.')).toBeTruthy();

    fetchPasskeys.mockResolvedValue([PASSKEY]);
    fireEvent.click(within(region).getByRole('button', { name: 'Try again' }));
    expect(await within(region).findByText('iPhone')).toBeTruthy();
    await rowText('Passkeys', 'Passkeys1 device');
  });

  it('shows a privacy state that could not be loaded with a retry', async () => {
    const api = makePrivacyApi(REFUSED);
    api.getManifest.mockRejectedValueOnce(new Error('offline'));
    renderAccount(<MyAccountPage />, { i18n, privacyApi: api });

    await waitFor(() => expect(row('Privacy').textContent).toBe('PrivacyNot loaded'));
    fireEvent.click(row('Privacy'));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(row('Privacy').textContent).toBe('PrivacyOnly necessary'));
  });

  it('reads the state again when the window gets focus, as after a change in a second tab', async () => {
    renderAccount(<MyAccountPage />, { i18n });
    await rowText('Passkeys', 'Passkeys1 device');

    fetchPasskeys.mockResolvedValue([PASSKEY, { id: 2, name: 'Mac' }]);
    fireEvent.focus(window);
    await rowText('Passkeys', 'Passkeys2 devices');
  });

  it('shows a state as not loaded when reading it again fails', async () => {
    renderAccount(<MyAccountPage />, { i18n });
    await rowText('Passkeys', 'Passkeys1 device');

    fetchPasskeys.mockRejectedValue(new Error('offline'));
    fireEvent.focus(window);
    await rowText('Passkeys', 'PasskeysNot loaded');
  });

  it('does not let an older answer that arrives late win', async () => {
    renderAccount(<MyAccountPage />, { i18n });
    await rowText('Passkeys', 'Passkeys1 device');

    let late;
    const calls = fetchPasskeys.mock.calls.length;
    fetchPasskeys.mockImplementationOnce(() => new Promise((resolve) => { late = resolve; }));
    fireEvent.focus(window);
    // The second event of the same return starts nothing.
    fireEvent(document, new Event('visibilitychange'));
    expect(fetchPasskeys.mock.calls.length).toBe(calls + 1);

    // A reload for another reason still reads fresh.
    fetchPasskeys.mockResolvedValue([PASSKEY, { id: 2, name: 'Mac' }]);
    fireEvent.click(row('Passkeys'));
    await rowText('Passkeys', 'Passkeys2 devices');

    await act(async () => { late([]); });
    expect(row('Passkeys').textContent).toBe('Passkeys2 devices');
  });
});

describe('topics on their own and the old account page', () => {
  it('renders a topic without the frame of the page', async () => {
    renderAccount(<AccountPasskeySettings />, { i18n });
    expect(await screen.findByText('iPhone')).toBeTruthy();
    expect(screen.getByText('Last used on 20/12/2026')).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('renders nothing for a topic the app does not offer', () => {
    renderAccount(<AccountPasswordSettings />, { i18n, authMethods: { ...AUTH_METHODS, password_change: false } });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('leaves the old account page as it is beside the new one', async () => {
    renderAccount(<AccountPage />, { i18n, user: { ...USER, ui_permissions: {}, available_roles: [] } });
    expect(await screen.findByText('Old profile content')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'My account', level: 1 })).toBeNull();
    expect(fetchPasskeys).not.toHaveBeenCalled();
  });
});

describe('MyAccountPage profile row', () => {
  it('names the opened row differently from the section around it', () => {
    renderAccount(<MyAccountPage />, { i18n, route: '/account?row=profile' });

    const section = screen.getByRole('region', { name: 'Profile' });
    const opened = screen.getByRole('region', { name: 'Your profile' });
    expect(opened).not.toBe(section);
    expect(section.contains(opened)).toBe(true);
  });

  // jsdom has no layout: what would cut the text off on a narrow screen is checked instead.
  it('wraps a long name and address so that they can be read in full', () => {
    const email = 'maximiliane.beispiel-mustermann.von.und.zu@sehr-lange-beispiel-adresse.example.org';
    const first = 'Maximiliane-Konstanze';
    renderAccount(<MyAccountPage />, { i18n, user: { ...USER, email, first_name: first, last_name: 'Beispiel-Mustermann' } });

    for (const element of [screen.getByText(`${first} Beispiel-Mustermann`), screen.getByText(email)]) {
      const style = window.getComputedStyle(element);
      expect(style.whiteSpace).not.toBe('nowrap');
      expect(style.textOverflow).not.toBe('ellipsis');
      expect(style.overflowWrap).toBe('anywhere');
    }
  });
});
