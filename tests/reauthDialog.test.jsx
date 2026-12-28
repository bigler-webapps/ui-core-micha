// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';

vi.mock('../src/account/accountDeletionApi', () => ({ confirmAccountDeletionWithPasskey: vi.fn() }));

import { confirmAccountDeletionWithPasskey } from '../src/account/accountDeletionApi';
import { ReauthModal } from '../src/auth/ReauthModal';
import { authTranslations } from '../src/i18n/authTranslations';
import { USER, makeAccountI18n, renderAccount } from './myAccountTestUtils';
import { closeDialog, installServer, openDialog, refusal, removeServer } from './reauthTestUtils';

const text = (key) => authTranslations[key].en;
const PASSWORD_URL = '/api/auth/browser/v1/auth/reauthenticate';
const REQUEST_URL = `${PASSWORD_URL}/code/request`;
const CONFIRM_URL = `${PASSWORD_URL}/code/confirm`;
const APP_URL = '/api/auth/browser/v1/auth/2fa/reauthenticate';
const OTHER = 'second@example.org';

let i18n;
let server;

beforeAll(async () => {
  i18n = await makeAccountI18n('en');
});

beforeEach(() => {
  vi.resetAllMocks();
  server = installServer();
});

afterEach(() => {
  closeDialog();
  cleanup();
  removeServer();
});

const show = (ways, accountEmail = USER.email) => {
  renderAccount(<ReauthModal accountEmail={accountEmail} />, { i18n });
  return openDialog(ways);
};
const dialog = () => screen.getByRole('dialog');
const press = (name) => fireEvent.click(within(dialog()).getByRole('button', { name }));
const type = (label, value) => fireEvent.change(within(dialog()).getByLabelText(label), { target: { value } });
const sentTo = (url) => server.calls.filter((call) => call.url === url);

describe('which ways appear', () => {
  it('puts the password first and offers a passkey as a further way, nothing else', async () => {
    show({ password: true, passkey: true });

    expect(await screen.findByRole('dialog', { name: text('Auth.REAUTH_TITLE') })).toBeTruthy();
    expect(within(dialog()).getByLabelText('Password')).toBeTruthy();
    expect(within(dialog()).getByRole('button', { name: text('Auth.REAUTH_WITH_PASSKEY') })).toBeTruthy();
    expect(within(dialog()).queryByRole('button', { name: text('Auth.REAUTH_WITH_MAIL') })).toBeNull();
    expect(within(dialog()).queryByRole('button', { name: text('Auth.REAUTH_WITH_APP') })).toBeNull();
    expect(within(dialog()).getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(within(dialog()).getByRole('button', { name: text('Auth.REAUTH_CONTINUE') })).toBeTruthy();
  });

  it('shows a code by mail first without a password, and the app and passkey as further ways', async () => {
    show({ recipients: [USER.email], app: true, passkey: true });

    await screen.findByRole('dialog');
    expect(within(dialog()).getByRole('button', { name: text('Auth.REAUTH_SEND_CODE') })).toBeTruthy();
    expect(within(dialog()).queryByLabelText('Password')).toBeNull();
    expect(within(dialog()).getByRole('button', { name: text('Auth.REAUTH_WITH_APP') })).toBeTruthy();
    expect(within(dialog()).getByRole('button', { name: text('Auth.REAUTH_WITH_PASSKEY') })).toBeTruthy();
  });

  it('shows a passkey as the first way when there is nothing else', async () => {
    show({ passkey: true });
    await screen.findByRole('dialog');
    expect(within(dialog()).getAllByRole('button', { name: text('Auth.REAUTH_WITH_PASSKEY') })).toHaveLength(1);
    expect(within(dialog()).queryByLabelText('Password')).toBeNull();
  });

  it('tells an account with no way to confirm, and only offers to close', async () => {
    const outcome = show({});

    expect(await screen.findByRole('dialog', { name: text('Auth.REAUTH_NONE_TITLE') })).toBeTruthy();
    expect(dialog().textContent).toContain(text('Auth.REAUTH_NONE_TEXT'));
    expect(within(dialog()).getAllByRole('button').map((button) => button.textContent)).toEqual([text('Auth.REAUTH_CLOSE')]);
    press(text('Auth.REAUTH_CLOSE'));
    await waitFor(() => expect(outcome.state).toBe('rejected'));
    expect(server.calls).toEqual([]);
  });
});

describe('password', () => {
  it('confirms with the right password and closes', async () => {
    const outcome = show({ password: true });
    await screen.findByRole('dialog');
    type('Password', 'my-secret');
    press(text('Auth.REAUTH_CONTINUE'));

    await waitFor(() => expect(outcome.state).toBe('resolved'));
    expect(sentTo(PASSWORD_URL)[0].body).toEqual({ password: 'my-secret' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('marks a wrong password, empties the field and stays open', async () => {
    server.handler = () => refusal(400, 'incorrect_password');
    const outcome = show({ password: true });
    await screen.findByRole('dialog');
    type('Password', 'nope');
    press(text('Auth.REAUTH_CONTINUE'));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(text('Auth.REAUTH_FAILED'));
    const field = within(dialog()).getByLabelText('Password');
    expect(field.value).toBe('');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(field.getAttribute('aria-describedby')).toBe(alert.id);
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect(outcome.state).toBe('pending');
  });

  it('confirms with Enter', async () => {
    const outcome = show({ password: true });
    await screen.findByRole('dialog');
    type('Password', 'my-secret');
    fireEvent.submit(within(dialog()).getByLabelText('Password').closest('form'));
    await waitFor(() => expect(outcome.state).toBe('resolved'));
  });

  it('uses the password field for a password manager and puts the focus into it', async () => {
    show({ password: true });
    await screen.findByRole('dialog');
    const field = within(dialog()).getByLabelText('Password');
    expect(field.getAttribute('autocomplete')).toBe('current-password');
    await waitFor(() => expect(document.activeElement).toBe(field));
  });
});

describe('code by mail', () => {
  const sendCode = async () => {
    await screen.findByRole('dialog');
    press(text('Auth.REAUTH_SEND_CODE'));
    return within(dialog()).findByLabelText('Code from the email');
  };

  it('names the address and sends no code before the button is pressed', async () => {
    show({ recipients: [USER.email] });
    await screen.findByRole('dialog');

    expect(dialog().textContent).toContain(USER.email);
    expect(within(dialog()).queryByLabelText('Code from the email')).toBeNull();
    expect(server.calls).toEqual([]);

    await sendCode();
    expect(sentTo(REQUEST_URL).map((call) => call.body)).toEqual([{ email: USER.email }]);
    expect(within(dialog()).getByRole('status').textContent).toContain(USER.email);
  });

  it('uses the address of the account when it is among several, otherwise the first', async () => {
    show({ recipients: [OTHER, USER.email] });
    await sendCode();
    expect(sentTo(REQUEST_URL)[0].body).toEqual({ email: USER.email });

    closeDialog();
    cleanup();
    server.calls.length = 0;
    show({ recipients: [OTHER, 'third@example.org'] });
    await sendCode();
    expect(sentTo(REQUEST_URL)[0].body).toEqual({ email: OTHER });
  });

  it('takes letters, ignores spaces around the code and confirms', async () => {
    const outcome = show({ recipients: [USER.email] });
    const field = await sendCode();
    expect(field.getAttribute('autocomplete')).toBe('one-time-code');
    fireEvent.change(field, { target: { value: '  ab12CD  ' } });
    press(text('Auth.REAUTH_CONTINUE'));

    await waitFor(() => expect(outcome.state).toBe('resolved'));
    expect(sentTo(CONFIRM_URL)[0].body).toEqual({ code: 'ab12CD' });
  });

  it('marks a wrong code, keeps it for correcting and still offers a new one', async () => {
    const outcome = show({ recipients: [USER.email] });
    const field = await sendCode();
    server.handler = (call) => (call.url === CONFIRM_URL ? refusal(400, 'incorrect_code') : {});
    fireEvent.change(field, { target: { value: '000000' } });
    press(text('Auth.REAUTH_CONTINUE'));

    expect((await screen.findByRole('alert')).textContent).toBe(text('Auth.REAUTH_CODE_WRONG'));
    expect(field.value).toBe('000000');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(within(dialog()).getByRole('button', { name: text('Auth.REAUTH_NEW_CODE') })).toBeTruthy();
    expect(outcome.state).toBe('pending');
  });

  it.each([
    ['409', refusal(409, 'code_expired')],
    ['too many wrong tries', refusal(400, 'too_many_attempts')],
  ])('empties a code that is no longer valid and names a new code (%s)', async (_label, answer) => {
    show({ recipients: [USER.email] });
    const field = await sendCode();
    server.handler = (call) => (call.url === CONFIRM_URL ? answer : {});
    fireEvent.change(field, { target: { value: '123456' } });
    press(text('Auth.REAUTH_CONTINUE'));

    expect((await screen.findByRole('alert')).textContent).toBe(text('Auth.REAUTH_CODE_EXPIRED'));
    expect(text('Auth.REAUTH_CODE_EXPIRED')).toContain(text('Auth.REAUTH_NEW_CODE'));
    expect(field.value).toBe('');
  });

  it('says to try again later when there are too many attempts', async () => {
    show({ recipients: [USER.email] });
    const field = await sendCode();
    server.handler = (call) => (call.url === CONFIRM_URL ? refusal(429, 'rate_limited') : {});
    fireEvent.change(field, { target: { value: '123456' } });
    press(text('Auth.REAUTH_CONTINUE'));
    expect((await screen.findByRole('alert')).textContent).toBe(text('Auth.REAUTH_TOO_MANY'));
  });

  it('says so when the code cannot be sent and stays where it was', async () => {
    server.handler = () => refusal(503, 'mail_failed');
    show({ recipients: [USER.email] });
    await screen.findByRole('dialog');
    press(text('Auth.REAUTH_SEND_CODE'));

    expect((await screen.findByRole('alert')).textContent).toBe(text('Auth.REAUTH_SEND_FAILED'));
    expect(within(dialog()).queryByLabelText('Code from the email')).toBeNull();
    expect(within(dialog()).getByRole('button', { name: text('Auth.REAUTH_SEND_CODE') })).toBeTruthy();
  });

  it('asks for a new code with the button, only once per press', async () => {
    show({ recipients: [USER.email] });
    await sendCode();
    press(text('Auth.REAUTH_NEW_CODE'));
    await waitFor(() => expect(sentTo(REQUEST_URL)).toHaveLength(2));
    expect(sentTo(CONFIRM_URL)).toHaveLength(0);
  });
});

describe('authenticator app and passkey', () => {
  it('takes a code of the app and also a recovery code', async () => {
    const outcome = show({ app: true });
    await screen.findByRole('dialog');
    const field = within(dialog()).getByLabelText(text('Auth.REAUTH_APP_CODE_LABEL'));
    fireEvent.change(field, { target: { value: ' 4f7a-91kd ' } });
    press(text('Auth.REAUTH_CONTINUE'));

    await waitFor(() => expect(outcome.state).toBe('resolved'));
    expect(sentTo(APP_URL)[0].body).toEqual({ code: '4f7a-91kd' });
  });

  it('switches between the ways the server named', async () => {
    show({ password: true, app: true });
    await screen.findByRole('dialog');
    press(text('Auth.REAUTH_WITH_APP'));
    expect(within(dialog()).getByLabelText(text('Auth.REAUTH_APP_CODE_LABEL'))).toBeTruthy();
    press(text('Auth.REAUTH_WITH_PASSWORD'));
    expect(within(dialog()).getByLabelText('Password')).toBeTruthy();
  });

  it('confirms with a passkey', async () => {
    confirmAccountDeletionWithPasskey.mockResolvedValue(undefined);
    const outcome = show({ password: true, passkey: true });
    await screen.findByRole('dialog');
    press(text('Auth.REAUTH_WITH_PASSKEY'));
    await waitFor(() => expect(outcome.state).toBe('resolved'));
    expect(confirmAccountDeletionWithPasskey).toHaveBeenCalledTimes(1);
  });

  it('stays open and says so when the passkey is cancelled', async () => {
    confirmAccountDeletionWithPasskey.mockRejectedValue(Object.assign(new Error('x'), { code: 'Auth.PASSKEY_CANCELLED' }));
    const outcome = show({ password: true, passkey: true });
    await screen.findByRole('dialog');
    press(text('Auth.REAUTH_WITH_PASSKEY'));

    expect((await screen.findByRole('alert')).textContent).toBe(text('Auth.PASSKEY_CANCELLED'));
    expect(outcome.state).toBe('pending');
    expect(within(dialog()).getByLabelText('Password')).toBeTruthy();
  });

  it.each([
    ['the text of account deletion', 'MyAccount.DELETE_PASSKEY_FAILED', 'Auth.REAUTH_ERROR'],
    ['an unknown failure', 'something_else', 'Auth.REAUTH_ERROR'],
    ['an unsupported browser', 'Auth.PASSKEY_NOT_SUPPORTED', 'Auth.PASSKEY_NOT_SUPPORTED'],
  ])('shows its own text and not %s when the passkey fails', async (_label, code, shown) => {
    confirmAccountDeletionWithPasskey.mockRejectedValue(Object.assign(new Error('x'), { code }));
    show({ password: true, passkey: true });
    await screen.findByRole('dialog');
    press(text('Auth.REAUTH_WITH_PASSKEY'));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(text(shown));
    expect(alert.textContent).not.toContain(text('MyAccount.DELETE_PASSKEY_FAILED'));
  });
});

describe('too many attempts', () => {
  it.each([
    ['429 on the password', { password: true }, 'Password', '/reauthenticate', refusal(429, 'rate_limited')],
    ['too_many code on the password', { password: true }, 'Password', '/reauthenticate', refusal(400, 'too_many_attempts')],
    ['too_many code on the app code', { app: true }, text('Auth.REAUTH_APP_CODE_LABEL'), '/2fa/reauthenticate', refusal(400, 'too_many_attempts')],
  ])('says to try again later for %s', async (_label, ways, label, urlEnd, answer) => {
    server.handler = (call) => (call.url.endsWith(urlEnd) ? answer : {});
    show(ways);
    await screen.findByRole('dialog');
    type(label, 'abc123');
    press(text('Auth.REAUTH_CONTINUE'));

    expect((await screen.findByRole('alert')).textContent).toBe(text('Auth.REAUTH_TOO_MANY'));
  });

  it('says to try again later when requesting a code hits the limit', async () => {
    server.handler = () => refusal(400, 'too_many_requests');
    show({ recipients: [USER.email] });
    await screen.findByRole('dialog');
    press(text('Auth.REAUTH_SEND_CODE'));

    expect((await screen.findByRole('alert')).textContent).toBe(text('Auth.REAUTH_TOO_MANY'));
  });
});

describe('cancelling', () => {
  it('ends the wait by the button without a request', async () => {
    const outcome = show({ password: true });
    await screen.findByRole('dialog');
    type('Password', 'typed');
    press('Cancel');

    await waitFor(() => expect(outcome.state).toBe('rejected'));
    expect(server.calls).toEqual([]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('ends the wait with Escape', async () => {
    const outcome = show({ password: true });
    await screen.findByRole('dialog');
    fireEvent.keyDown(dialog(), { key: 'Escape' });
    await waitFor(() => expect(outcome.state).toBe('rejected'));
  });
});
