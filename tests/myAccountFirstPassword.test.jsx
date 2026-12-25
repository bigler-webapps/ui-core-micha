// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

vi.mock('../src/auth/authApi', () => ({
  changePassword: vi.fn(),
  fetchAuthenticators: vi.fn(),
  fetchConnectedAccounts: vi.fn(),
  fetchPasskeys: vi.fn(),
  updateUserProfile: vi.fn(),
}));
vi.mock('../src/utils/authService', () => ({ registerPasskey: vi.fn(), startSocialLogin: vi.fn() }));

import { MyAccountPage } from '../src/account/MyAccountPage';
import { changePassword, fetchAuthenticators, fetchConnectedAccounts, fetchPasskeys } from '../src/auth/authApi';
import { authTranslations } from '../src/i18n/authTranslations';
import { USER, makeAccountI18n, renderAccount, row } from './myAccountTestUtils';

const en = (key) => authTranslations[key].en;
const WITHOUT_PASSWORD = { ...USER, has_password: false };

let i18n;

beforeAll(async () => {
  i18n = await makeAccountI18n('en');
});

beforeEach(() => {
  vi.resetAllMocks();
  fetchAuthenticators.mockResolvedValue([]);
  fetchPasskeys.mockResolvedValue([]);
  fetchConnectedAccounts.mockResolvedValue([]);
});

afterEach(cleanup);

const open = (options) => renderAccount(<MyAccountPage />, { i18n, route: '/account?row=password', ...options });
const rowText = () => row(en('MyAccount.ROW_PASSWORD')).textContent;

function save(password) {
  fireEvent.change(screen.getByLabelText(en('MyAccount.PASSWORD_NEW')), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: en('MyAccount.SAVE') }));
}

describe('a first password for an account opened with Google', () => {
  it('says that there is none and sets one without asking for a current one', async () => {
    changePassword.mockResolvedValue({});
    open({ user: WITHOUT_PASSWORD, onRefresh: async () => ({ has_password: true }) });

    expect(rowText()).toBe(`${en('MyAccount.ROW_PASSWORD')}${en('MyAccount.PASSWORD_NONE')}`);
    expect(screen.getByText(en('MyAccount.PASSWORD_GOOGLE_ONLY'))).toBeTruthy();
    expect(screen.queryByLabelText(en('MyAccount.PASSWORD_CURRENT'))).toBeNull();

    save('a-first-password');

    expect(await screen.findByText(en('MyAccount.PASSWORD_SAVED'))).toBeTruthy();
    expect(changePassword).toHaveBeenCalledWith(undefined, 'a-first-password');
    // Read again, the account has a password: the form is the one for changing it.
    await waitFor(() => expect(screen.getByLabelText(en('MyAccount.PASSWORD_CURRENT'))).toBeTruthy());
    expect(rowText()).toBe(en('MyAccount.ROW_PASSWORD'));
  });

  it('turns into the change form also where the account cannot be read again', async () => {
    changePassword.mockResolvedValue({});
    const onRefresh = vi.fn().mockRejectedValue(new Error('offline'));
    open({ user: WITHOUT_PASSWORD, onRefresh });

    save('a-first-password');

    expect(await screen.findByText(en('MyAccount.PASSWORD_SAVED'))).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('button', { name: en('MyAccount.SAVE') }).disabled).toBe(false));
    expect(onRefresh).toHaveBeenCalled();
    expect(screen.getByLabelText(en('MyAccount.PASSWORD_CURRENT'))).toBeTruthy();
    expect(screen.queryByText(en('MyAccount.PASSWORD_GOOGLE_ONLY'))).toBeNull();
  });

  it('keeps the input and gives the reason when the server refuses', async () => {
    changePassword.mockRejectedValue(Object.assign(new Error('nope'), { code: 'Auth.PASSWORD_CHANGE_FAILED' }));
    open({ user: WITHOUT_PASSWORD });

    save('a-first-password');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(en('MyAccount.PASSWORD_CHANGE_FAILED'));
    expect(screen.getByLabelText(en('MyAccount.PASSWORD_NEW')).value).toBe('a-first-password');
    expect(rowText()).toContain(en('MyAccount.PASSWORD_NONE'));
  });

  it.each([true, undefined])('asks for the current password when has_password is %s', (hasPassword) => {
    open({ user: { ...USER, has_password: hasPassword } });

    expect(rowText()).toBe(en('MyAccount.ROW_PASSWORD'));
    expect(screen.getByLabelText(en('MyAccount.PASSWORD_CURRENT'))).toBeTruthy();
    expect(screen.queryByText(en('MyAccount.PASSWORD_GOOGLE_ONLY'))).toBeNull();
  });
});
