// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';

vi.mock('../src/auth/authApi', () => ({
  activateTotp: vi.fn(),
  changePassword: vi.fn(),
  deactivateTotp: vi.fn(),
  deletePasskey: vi.fn(),
  disconnectAccount: vi.fn(),
  fetchAuthenticators: vi.fn(),
  fetchConnectedAccounts: vi.fn(),
  fetchPasskeys: vi.fn(),
  fetchRecoveryCodes: vi.fn(),
  generateRecoveryCodes: vi.fn(),
  requestTotpKey: vi.fn(),
  updateUserProfile: vi.fn(),
}));
vi.mock('../src/utils/authService', () => ({ registerPasskey: vi.fn(), startSocialLogin: vi.fn() }));

import { AccountConnectionSettings } from '../src/account/AccountConnectionSettings';
import { deviceName, formatAccountDate } from '../src/account/accountState';
import { MyAccountPage } from '../src/account/MyAccountPage';
import {
  activateTotp,
  changePassword,
  deactivateTotp,
  deletePasskey,
  disconnectAccount,
  fetchAuthenticators,
  fetchConnectedAccounts,
  fetchPasskeys,
  fetchRecoveryCodes,
  generateRecoveryCodes,
  requestTotpKey,
} from '../src/auth/authApi';
import apiClient from '../src/auth/apiClient';
import { ReauthModal } from '../src/auth/ReauthModal';
import { authTranslations } from '../src/i18n/authTranslations';
import { registerPasskey, startSocialLogin } from '../src/utils/authService';
import { AUTH_METHODS, USER, makeAccountI18n, renderAccount, row } from './myAccountTestUtils';
import { askToConfirm, closeDialog, PASSWORD_FLOW } from './reauthTestUtils';

const SECRET = 'JBSWY3DPEHPK3PXP';
const CODES = ['4f7a-91kd', 'm2xq-77pt', 'c8rn-30ve'];
const PASSKEY = { id: 1, name: 'iPhone', last_used_at: '2026-12-20T10:00:00Z' };
const GOOGLE = { uid: 'g1', display: USER.email, provider: { id: 'google', name: 'Google' } };
const TOTP = { type: 'totp' };
const WEBAUTHN = { type: 'webauthn' };
const RECOVERY = { type: 'recovery_codes', total_code_count: 10, unused_code_count: 10 };
const REQUIRED_USER = { ...USER, security_state: { required_auth_factor_count: 2 } };

let i18n;
let factors;

beforeAll(async () => {
  i18n = await makeAccountI18n('en');
});

beforeEach(() => {
  vi.resetAllMocks();
  factors = [];
  window.PublicKeyCredential = function PublicKeyCredential() {};
  // Connecting first asks the server whether confirming again is needed; here it is not.
  vi.spyOn(apiClient, 'get').mockResolvedValue({ status: 204, data: '' });
  fetchAuthenticators.mockImplementation(async () => factors);
  fetchPasskeys.mockResolvedValue([PASSKEY]);
  fetchConnectedAccounts.mockResolvedValue([GOOGLE]);
  requestTotpKey.mockResolvedValue({ exists: false, secret: SECRET, key_uri: `otpauth://totp/x?secret=${SECRET}` });
  activateTotp.mockImplementation(async () => { factors = [TOTP, RECOVERY]; });
  deactivateTotp.mockImplementation(async () => { factors = factors.filter((item) => item.type === 'webauthn'); });
  fetchRecoveryCodes.mockResolvedValue({ unused_codes: CODES });
});

afterEach(() => {
  closeDialog();
  cleanup();
  delete window.PublicKeyCredential;
  vi.restoreAllMocks();
});

const open = (key, options = {}) => renderAccount(<MyAccountPage />, { i18n, route: `/account?row=${key}`, ...options });
const dialog = () => screen.getByRole('dialog');
const dialogButton = (name) => within(dialog()).getByRole('button', { name });

describe('password', () => {
  const fill = (current, next) => {
    fireEvent.change(screen.getByLabelText('Current password'), { target: { value: current } });
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: next } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  };

  it('changes the password and empties the fields', async () => {
    changePassword.mockResolvedValue({});
    open('password');
    fill('old-secret-1', 'new-secret-2');

    expect(await screen.findByText('Password changed')).toBeTruthy();
    expect(changePassword).toHaveBeenCalledWith('old-secret-1', 'new-secret-2');
    expect(screen.getByLabelText('New password').value).toBe('');
  });

  it('marks a digits-only password as breaking the digit rule and leaves the judgement to the server', async () => {
    changePassword.mockResolvedValue({});
    open('password');
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: '12345678' } });
    const hint = (text) => screen.getByText(text).closest('li');
    expect(hint('Not only digits').getAttribute('data-met')).toBe('false');
    expect(hint('Not only digits').textContent).toBe('Not only digits: not met yet');
    expect(hint(authTranslations['MyAccount.PASSWORD_RULE_LENGTH'].en.replace('{{min}}', '8')).textContent).toContain(': met');

    fill('old-secret-1', '12345678');
    await waitFor(() => expect(changePassword).toHaveBeenCalledWith('old-secret-1', '12345678'));
  });

  it('asks for the current password before sending', () => {
    open('password');
    fill('', 'new-secret-2');
    expect(screen.getByRole('alert').textContent).toContain('Enter your current password.');
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('keeps the input when the server refuses', async () => {
    changePassword.mockRejectedValue(Object.assign(new Error('nope'), { code: 'Auth.PASSWORD_CHANGE_FAILED' }));
    open('password');
    fill('wrong', 'new-secret-2');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(authTranslations['MyAccount.PASSWORD_CHANGE_FAILED'].en);
    expect(screen.getByLabelText('New password').value).toBe('new-secret-2');
  });
});

describe('connected providers', () => {
  const item = (name) => screen.getByRole('listitem', { name });

  it('connects a provider and returns to the open row', async () => {
    open('connections');
    await screen.findByRole('listitem', { name: 'Microsoft' });
    const connect = within(item('Microsoft')).getByRole('button', { name: 'Connect: Microsoft' });
    expect(connect.textContent).toBe('Connect');
    fireEvent.click(connect);
    // A double click starts one flow only.
    expect(connect.disabled).toBe(true);
    fireEvent.click(connect);

    await waitFor(() => expect(startSocialLogin).toHaveBeenCalledTimes(1));
    const [provider, options] = startSocialLogin.mock.calls[0];
    expect(provider).toBe('microsoft');
    expect(options.process).toBe('connect');
    const callback = new URL(options.callbackUrl);
    expect(callback.origin).toBe(window.location.origin);
    expect(callback.searchParams.get('row')).toBe('connections');
  });

  it('disconnects only after the question and shows what the server says afterwards', async () => {
    disconnectAccount.mockImplementation(async () => {
      fetchConnectedAccounts.mockResolvedValue([]);
      return [];
    });
    open('connections');
    await screen.findByRole('listitem', { name: 'Google' });

    fireEvent.click(within(item('Google')).getByRole('button', { name: 'Disconnect: Google' }));
    expect(dialog().textContent).toContain('you can no longer sign in with Google');
    const consequence = document.getElementById(dialog().getAttribute('aria-describedby'));
    expect(consequence.textContent).toContain('you can no longer sign in with Google');
    fireEvent.click(dialogButton('Cancel'));
    expect(disconnectAccount).not.toHaveBeenCalled();

    fireEvent.click(within(item('Google')).getByRole('button', { name: 'Disconnect: Google' }));
    fireEvent.click(dialogButton('Disconnect'));
    await waitFor(() => expect(within(item('Google')).getByText('Not connected')).toBeTruthy());
    expect(disconnectAccount).toHaveBeenCalledWith('google', 'g1');
    expect(row('Google and Microsoft').textContent).toBe('Google and MicrosoftNot connected');
  });

  it.each(['no_password', 'no_verified_email', 'disconnect_last'])(
    'keeps the last way in and says so (%s)',
    async (code) => {
      disconnectAccount.mockRejectedValue(Object.assign(new Error('refused'), { code }));
      open('connections');
      await screen.findByRole('listitem', { name: 'Google' });

      fireEvent.click(within(item('Google')).getByRole('button', { name: 'Disconnect: Google' }));
      fireEvent.click(dialogButton('Disconnect'));

      expect(await screen.findByText(
        'Without Google you could no longer get into your account. The connection is kept.',
      )).toBeTruthy();
      expect(within(item('Google')).getByText('Connected')).toBeTruthy();
    },
  );

  it('does not claim the last way in when disconnecting failed for another reason', async () => {
    disconnectAccount.mockRejectedValue(
      Object.assign(new Error('Network Error'), { code: 'Auth.SOCIAL_DISCONNECT_FAILED' }),
    );
    open('connections');
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect: Google' }));
    fireEvent.click(dialogButton('Disconnect'));

    expect(await screen.findByText(authTranslations['MyAccount.DISCONNECT_FAILED'].en)).toBeTruthy();
    expect(screen.queryByText('you could no longer get into your account', { exact: false })).toBeNull();
  });

  it('tells two accounts of one provider apart and claims no end of signing in with it', async () => {
    fetchConnectedAccounts.mockResolvedValue([GOOGLE, { ...GOOGLE, uid: 'g2', display: 'second@example.org' }]);
    open('connections');

    expect(await screen.findByRole('button', { name: `Disconnect: Google (${USER.email})` })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect: Google (second@example.org)' }));
    expect(dialog().textContent).toContain('second@example.org');
    expect(dialog().textContent).toContain('You can still sign in with another connected Google account.');
    expect(dialog().textContent).not.toContain('you can no longer sign in');
  });

  it('says when connecting did not work', async () => {
    window.history.pushState({}, '', '/account?error=unknown&error_process=connect');
    try {
      renderAccount(<AccountConnectionSettings />, { i18n });
      expect(await screen.findByText('Connecting did not work. Try again.')).toBeTruthy();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });
});

describe('connecting asks to confirm first', () => {
  const ASKED = '/api/users/reauthentication/';
  const connectMicrosoft = async () => {
    renderAccount(<><MyAccountPage /><ReauthModal accountEmail={USER.email} /></>, { i18n, route: '/account?row=connections' });
    const button = await screen.findByRole('button', { name: 'Connect: Microsoft' });
    fireEvent.click(button);
    return button;
  };
  const answer = (status, data = {}) => apiClient.get.mockRejectedValue({ response: { status, data } });

  it('asks the server before the page leaves, and goes on at once on 204', async () => {
    await connectMicrosoft();
    await waitFor(() => expect(startSocialLogin).toHaveBeenCalledTimes(1));
    expect(apiClient.get.mock.calls.some(([url]) => url === ASKED)).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it.each([
    ['404 of an older server', () => answer(404)],
    ['a failed connection', () => apiClient.get.mockRejectedValue(new Error('Network Error'))],
    ['a 401 of a signed-out session', () => answer(401, { data: { flows: [{ id: 'login' }] } })],
    ['a 500', () => answer(500)],
  ])('lets the page go on as before after %s', async (_label, arrange) => {
    arrange();
    await connectMicrosoft();
    await waitFor(() => expect(startSocialLogin).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows the dialog first on a 401 with ways, and leaves after confirming', async () => {
    answer(401, askToConfirm(PASSWORD_FLOW).data);
    vi.spyOn(apiClient, 'post').mockResolvedValue({ status: 200, data: {} });
    await connectMicrosoft();

    const confirm = await screen.findByRole('dialog');
    expect(startSocialLogin).not.toHaveBeenCalled();
    fireEvent.change(within(confirm).getByLabelText('Password'), { target: { value: 'my-secret' } });
    fireEvent.click(within(confirm).getByRole('button', { name: authTranslations['Auth.REAUTH_CONTINUE'].en }));

    await waitFor(() => expect(startSocialLogin).toHaveBeenCalledTimes(1));
    expect(startSocialLogin.mock.calls[0][0]).toBe('microsoft');
  });

  it.each([
    ['with ways', askToConfirm(PASSWORD_FLOW).data, 'Cancel'],
    ['without any way', askToConfirm().data, authTranslations['Auth.REAUTH_CLOSE'].en],
  ])('stays on the page when the dialog is left (%s)', async (_label, data, leave) => {
    answer(401, data);
    const button = await connectMicrosoft();

    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: leave }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(startSocialLogin).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
    await waitFor(() => expect(button.disabled).toBe(false));
  });
});

describe('second factor', () => {
  const startSetup = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Set up' }));
    return screen.findByLabelText('Code from the app');
  };

  it('sets it up with QR code and key, then shows the recovery codes until they are kept', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    open('two-factor');
    const input = await startSetup();

    expect(screen.getByTitle('QR code')).toBeTruthy();
    expect(screen.queryByText('JBSW Y3DP EHPK 3PXP')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'I cannot scan' }));
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeTruthy();

    fireEvent.change(input, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Switch on' }));

    expect(await screen.findByText(CODES[0])).toBeTruthy();
    expect(activateTotp).toHaveBeenCalledWith('123456');
    expect(screen.getByText('Two-step confirmation is on.')).toBeTruthy();
    expect(screen.queryByText('JBSW Y3DP EHPK 3PXP')).toBeNull();
    expect(screen.getByRole('button', { name: 'Download' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Copy all' }));
    expect(await screen.findByText('Codes copied')).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(CODES.join('\n'));

    fireEvent.click(screen.getByRole('button', { name: 'I have saved the codes' }));
    expect(screen.queryByText(CODES[0])).toBeNull();
    expect(await screen.findByText('10 of 10 left')).toBeTruthy();
    expect(row('Two-step confirmation').textContent).toBe('Two-step confirmationOn');
  });

  it('drops the codes when the row is closed', async () => {
    open('two-factor');
    fireEvent.change(await startSetup(), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Switch on' }));
    await screen.findByText(CODES[0]);

    fireEvent.click(row('Two-step confirmation'));
    fireEvent.click(row('Two-step confirmation'));
    expect(screen.queryByText(CODES[0])).toBeNull();
    expect(await screen.findByText('10 of 10 left')).toBeTruthy();
  });

  it('changes nothing when the setup is left half-way', async () => {
    open('two-factor');
    await startSetup();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Set up' })).toBeTruthy();

    await startSetup();
    fireEvent.click(row('Two-step confirmation'));
    fireEvent.click(row('Two-step confirmation'));
    expect(await screen.findByRole('button', { name: 'Set up' })).toBeTruthy();
    expect(screen.queryByLabelText('Code from the app')).toBeNull();
    expect(activateTotp).not.toHaveBeenCalled();
    expect(row('Two-step confirmation').textContent).toBe('Two-step confirmationOff');
  });

  it('stays on the setup when the code is wrong', async () => {
    activateTotp.mockRejectedValue(Object.assign(new Error('wrong'), { code: 'Auth.TOTP_ACTIVATE_FAILED' }));
    open('two-factor');
    fireEvent.change(await startSetup(), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Switch on' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(authTranslations['MyAccount.FACTOR_ENABLE_FAILED'].en);
    expect(screen.getByLabelText('Code from the app')).toBeTruthy();
    expect(screen.queryByText(CODES[0])).toBeNull();
  });

  it('keeps the words of the server when it gave a reason', async () => {
    activateTotp.mockRejectedValue(
      // A code without a translation of its own, so only the server's sentence can say why.
      Object.assign(new Error('Incorrect code.'), { code: 'totp_code_used', backendMessage: 'Incorrect code.' }),
    );
    open('two-factor');
    fireEvent.change(await startSetup(), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Switch on' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Incorrect code.');
  });

  it('moves the focus to the code field and then to the recovery codes', async () => {
    open('two-factor');
    const input = await startSetup();
    expect(document.activeElement).toBe(input);

    fireEvent.change(input, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Switch on' }));
    const block = await screen.findByRole('group', { name: 'Recovery codes' });
    await waitFor(() => expect(document.activeElement).toBe(block));
  });

  it('reads the state again when the app turns out to be set up already', async () => {
    requestTotpKey.mockImplementation(async () => {
      factors = [TOTP, RECOVERY];
      return { exists: true };
    });
    open('two-factor');
    fireEvent.click(await screen.findByRole('button', { name: 'Set up' }));

    expect(await screen.findByRole('button', { name: 'Switch off' })).toBeTruthy();
    expect(screen.queryByLabelText('Code from the app')).toBeNull();
  });

  it('says when the setup got no secret', async () => {
    requestTotpKey.mockResolvedValue({ exists: false });
    open('two-factor');
    fireEvent.click(await screen.findByRole('button', { name: 'Set up' }));

    expect(await screen.findByText('The setup could not be started.')).toBeTruthy();
    expect(screen.queryByLabelText('Code from the app')).toBeNull();
  });

  it('offers a retry when the recovery codes cannot be loaded', async () => {
    fetchRecoveryCodes.mockRejectedValueOnce(
      Object.assign(new Error('offline'), { code: 'Auth.RECOVERY_CODES_FETCH_FAILED' }),
    );
    open('two-factor');
    fireEvent.change(await startSetup(), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Switch on' }));

    expect(await screen.findByText(authTranslations['MyAccount.CODES_LOAD_FAILED'].en)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(CODES[0])).toBeTruthy();
    expect(screen.queryByText(authTranslations['MyAccount.CODES_LOAD_FAILED'].en)).toBeNull();
  });

  it('downloads the codes and says when the clipboard refuses', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { createObjectURL, revokeObjectURL } = URL;
    let blob;
    URL.createObjectURL = vi.fn((value) => {
      blob = value;
      return 'blob:codes';
    });
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      open('two-factor');
      fireEvent.change(await startSetup(), { target: { value: '123456' } });
      fireEvent.click(screen.getByRole('button', { name: 'Switch on' }));
      await screen.findByText(CODES[0]);

      fireEvent.click(screen.getByRole('button', { name: 'Download' }));
      expect(click).toHaveBeenCalledTimes(1);
      const text = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsText(blob);
      });
      expect(text).toBe(`${CODES.join('\n')}\n`);
      await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:codes'));

      fireEvent.click(screen.getByRole('button', { name: 'Copy all' }));
      expect(await screen.findByText(authTranslations['MyAccount.CODES_COPY_FAILED'].en)).toBeTruthy();
    } finally {
      URL.createObjectURL = createObjectURL;
      URL.revokeObjectURL = revokeObjectURL;
    }
  });

  it('names no authenticator app where the app offers none', async () => {
    fetchPasskeys.mockResolvedValue([]);
    open('two-factor', {
      authMethods: { ...AUTH_METHODS, mfa_totp: false },
      route: '/account?row=two-factor&from=weak_login',
    });
    const region = await screen.findByRole('region', { name: 'Two-step confirmation' });

    expect(await within(region).findByText('You can add a passkey as your second step.')).toBeTruthy();
    expect(within(region).queryByRole('button', { name: 'Set up' })).toBeNull();
    expect(region.textContent).not.toMatch(/app/i);
    expect(screen.getByText(authTranslations['MyAccount.WEAK_LOGIN_WARNING_PASSKEY'].en)).toBeTruthy();
  });

  it('creates new recovery codes after the question', async () => {
    factors = [TOTP, { ...RECOVERY, unused_code_count: 2 }];
    generateRecoveryCodes.mockResolvedValue({ unused_codes: ['new1-code'] });
    open('two-factor');
    expect(await screen.findByText('2 of 10 left')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Create new ones' }));
    expect(generateRecoveryCodes).not.toHaveBeenCalled();
    fireEvent.click(dialogButton('Create'));
    expect(await screen.findByText('new1-code')).toBeTruthy();
  });

  it('switches an optional second factor off after the question', async () => {
    factors = [TOTP, RECOVERY];
    open('two-factor');
    fireEvent.click(await screen.findByRole('button', { name: 'Switch off' }));
    expect(dialog().textContent).toContain('your password is enough to sign in');
    fireEvent.click(dialogButton('Cancel'));
    expect(deactivateTotp).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Switch off' }));
    fireEvent.click(dialogButton('Switch off'));
    expect(await screen.findByRole('button', { name: 'Set up' })).toBeTruthy();
    expect(deactivateTotp).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['for this person', { user: REQUIRED_USER }],
    ['for everybody', { authMethods: { ...AUTH_METHODS, two_factor_required: true } }],
  ])('does not offer to switch off the only required second factor (%s)', async (_label, options) => {
    factors = [TOTP, RECOVERY];
    open('two-factor', options);
    expect(await screen.findByText('Your account requires a second step.', { exact: false })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Switch off' })).toBeNull();
  });

  it('looks again before switching off: a passkey removed elsewhere keeps the factor on', async () => {
    factors = [TOTP, WEBAUTHN, RECOVERY];
    open('two-factor', { user: REQUIRED_USER });
    fireEvent.click(await screen.findByRole('button', { name: 'Switch off' }));

    factors = [TOTP, RECOVERY];
    fireEvent.click(dialogButton('Switch off'));
    expect(await screen.findByText('Your account requires a second step.', { exact: false })).toBeTruthy();
    expect(deactivateTotp).not.toHaveBeenCalled();
  });
});

describe('passkeys', () => {
  const asIPhone = () => vi.spyOn(window.navigator, 'userAgent', 'get')
    .mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1');

  it('adds a passkey named after the device, without asking for a name', async () => {
    asIPhone();
    fetchPasskeys.mockResolvedValue([]);
    registerPasskey.mockImplementation(async (name) => {
      fetchPasskeys.mockResolvedValue([{ id: 7, name }]);
    });
    open('passkeys');
    const add = await screen.findByRole('button', { name: 'Add passkey' });
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(add);

    expect(await screen.findByText('Passkey added')).toBeTruthy();
    expect(registerPasskey).toHaveBeenCalledWith('iPhone');
    expect(await screen.findByRole('button', { name: 'Remove iPhone' })).toBeTruthy();
  });

  it('says when the person cancels', async () => {
    registerPasskey.mockRejectedValue(new Error('Auth.PASSKEY_CANCELLED'));
    open('passkeys');
    fireEvent.click(await screen.findByRole('button', { name: 'Add passkey' }));
    expect(await screen.findByText('You cancelled the operation.')).toBeTruthy();
  });

  it('removes a passkey only after saying what follows', async () => {
    deletePasskey.mockImplementation(async () => { fetchPasskeys.mockResolvedValue([]); });
    open('passkeys');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove iPhone' }));
    expect(dialog().textContent).toContain('You can no longer sign in with this passkey');
    fireEvent.click(dialogButton('Cancel'));
    expect(deletePasskey).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Remove iPhone' }));
    fireEvent.click(dialogButton('Remove'));
    expect(await screen.findByText('Passkey removed')).toBeTruthy();
    expect(deletePasskey).toHaveBeenCalledWith(1);
    await waitFor(() => expect(row('Passkeys').textContent).toBe('PasskeysNone'));
  });

  it('keeps the only passkey that is the required second factor', async () => {
    factors = [WEBAUTHN];
    open('passkeys', { user: REQUIRED_USER });
    expect(await screen.findByText('You can remove this passkey only after', { exact: false })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove iPhone' })).toBeNull();
  });

  it('lets it go when an authenticator app remains', async () => {
    factors = [TOTP, WEBAUTHN];
    open('passkeys', { user: REQUIRED_USER });
    expect(await screen.findByRole('button', { name: 'Remove iPhone' })).toBeTruthy();
  });

  it('says that removing the last second step switches the confirmation off', async () => {
    factors = [WEBAUTHN];
    open('passkeys');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove iPhone' }));
    expect(dialog().textContent).toContain('your password alone signs you in');
  });

  it('claims no such thing while an authenticator app remains', async () => {
    factors = [TOTP, WEBAUTHN];
    open('passkeys');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove iPhone' }));
    expect(dialog().textContent).not.toContain('your password alone signs you in');
  });

  it('looks again before removing: an app factor removed elsewhere keeps the passkey', async () => {
    factors = [TOTP, WEBAUTHN];
    open('passkeys', { user: REQUIRED_USER });
    fireEvent.click(await screen.findByRole('button', { name: 'Remove iPhone' }));

    factors = [WEBAUTHN];
    const reads = fetchAuthenticators.mock.calls.length;
    fireEvent.click(dialogButton('Remove'));
    expect(await screen.findByText('You can remove this passkey only after', { exact: false })).toBeTruthy();
    expect(fetchAuthenticators.mock.calls.length).toBeGreaterThan(reads);
    expect(deletePasskey).not.toHaveBeenCalled();
  });

  it('offers to remove one of two passkeys without an app when a second step is required', async () => {
    factors = [WEBAUTHN];
    fetchPasskeys.mockResolvedValue([PASSKEY, { id: 2, name: 'Mac' }]);
    open('passkeys', { user: REQUIRED_USER });
    expect(await screen.findByRole('button', { name: 'Remove iPhone' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove Mac' })).toBeTruthy();
  });

  it('claims nothing about the only passkey while the authenticators are loading', async () => {
    fetchAuthenticators.mockImplementation(() => new Promise(() => {}));
    open('passkeys', { user: REQUIRED_USER });
    expect(await screen.findByText('iPhone')).toBeTruthy();
    const region = screen.getByRole('region', { name: 'Passkeys' });

    expect(within(region).getByRole('progressbar')).toBeTruthy();
    expect(screen.queryByText('You can remove this passkey only after', { exact: false })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove iPhone' })).toBeNull();
  });

  it('offers a retry instead of a claim when the authenticators could not be loaded', async () => {
    fetchAuthenticators.mockRejectedValue(new Error('offline'));
    open('passkeys', { user: REQUIRED_USER });
    expect(await screen.findByText('iPhone')).toBeTruthy();
    const region = screen.getByRole('region', { name: 'Passkeys' });
    expect(await within(region).findByText('This could not be loaded.')).toBeTruthy();
    expect(screen.queryByText('You can remove this passkey only after', { exact: false })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove iPhone' })).toBeNull();

    fetchAuthenticators.mockResolvedValue([TOTP, WEBAUTHN]);
    fireEvent.click(within(region).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Remove iPhone' })).toBeTruthy();
  });

  it('lists passkeys but offers no new one in a browser without support', async () => {
    delete window.PublicKeyCredential;
    open('passkeys');
    expect(await screen.findByText('This browser does not support passkeys.')).toBeTruthy();
    expect(screen.getByText('iPhone')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add passkey' })).toBeNull();
  });
});

describe('device names and dates', () => {
  it.each([
    [{ userAgent: 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/130.0 Safari/537.36 Edg/130.0', platform: 'Win32' }, 'Windows (Edge)'],
    [{ userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36', platform: 'Linux armv8l' }, 'Android (Chrome)'],
    [{ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 0 }, 'Mac (Safari)'],
    [{ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 5 }, 'iPad'],
    [{}, 'Passkey'],
  ])('derives a name from %o', (nav, expected) => {
    expect(deviceName(nav)).toBe(expected);
  });

  it('formats Unix seconds and ISO strings as a date of the language', () => {
    const iso = '2026-12-20T10:00:00Z';
    expect(formatAccountDate(iso, 'de')).toBe('20.12.2026');
    expect(formatAccountDate(Date.parse(iso) / 1000, 'de')).toBe('20.12.2026');
    expect(formatAccountDate(null, 'de')).toBe('');
    expect(formatAccountDate('not a date', 'de')).toBe('');
  });
});
