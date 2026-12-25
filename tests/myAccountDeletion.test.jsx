// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';

// The server is played at the transport, so that the calls of the page and the reading of refusals run as shipped.
const server = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('../src/auth/apiClient', () => ({ default: server, ensureCsrfToken: vi.fn() }));
vi.mock('../src/utils/authService', () => ({ loginWithPasskey: vi.fn(), registerPasskey: vi.fn(), startSocialLogin: vi.fn() }));
vi.mock('../src/offline/data/sessionHook', async (importOriginal) => ({
  ...(await importOriginal()),
  reportOfflineAccount: vi.fn(),
  reportOfflineAccountEnded: vi.fn(),
}));

import { MyAccountPage } from '../src/account/MyAccountPage';
import { authTranslations } from '../src/i18n/authTranslations';
import { readComposerDraft, resetComposerDrafts, updateComposerDraft } from '../src/messaging/composerDrafts';
import { reportOfflineAccountEnded } from '../src/offline/data/sessionHook';
import { LoginPage } from '../src/pages/LoginPage';
import { startSocialLogin } from '../src/utils/authService';
import { resolveErrorText } from '../src/utils/resolveErrorText';
import { USER, makeAccountI18n, renderAccount } from './myAccountTestUtils';

const DELETION = '/api/users/current/account-deletion/';
const CODE = `${DELETION}code/`;
const PREPARE = `${DELETION}prepare/`;
const PASSKEY = '/api/auth/browser/v1/auth/webauthn/reauthenticate';
const NOTICE_KEY = 'ui-core:account-deleted';
const CONFIRMATION_KEY = 'ui-core:account-deletion-confirm';
const ROUTE = '/account?row=delete-account';

const PERSON = { ...USER, account_deletion_offered: true };
const METHODS = { password_change: true, social_login: false, mfa_enabled: false, passkeys_manage: false };
const MATTERS = [
  { code: 'event', title: 'Ski weekend', summary: 'You are signed up. Sign out first.', path: '/events/7', action_label: 'Open' },
  { code: 'expense', title: 'Expense', summary: '42.50 CHF are not paid out yet.', path: '/expenses', action_label: 'View' },
];
const OPEN_STATUS = {
  offered: true,
  can_delete: true,
  available_from: null,
  open_matters: [],
  deleted: ['Your profile and your settings are deleted.'],
  kept: ['Your messages stay without your name.'],
  confirmation: { method: 'password' },
};
const REAUTH = { method: 'reauthentication', providers: ['google', 'microsoft'], passkey: true, window_seconds: 300 };

let i18n;
let answer;
let failures;
let location;

const refusal = (status, code, data = {}) => () => Promise.reject({ response: { status, data: { code, ...data } } });
const noAnswer = () => Promise.reject(new Error('Network Error'));

beforeAll(async () => {
  i18n = await makeAccountI18n('en');
});

beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
  resetComposerDrafts();
  answer = OPEN_STATUS;
  failures = {};
  server.get.mockImplementation(async (url) => {
    if (failures[`get ${url}`]) return failures[`get ${url}`]();
    if (url === DELETION) return { data: answer };
    if (url === PASSKEY) return { data: { status: 200, data: { request_options: { publicKey: { challenge: 'c' } } } } };
    return { data: {} };
  });
  server.post.mockImplementation(async (url) => {
    if (failures[url]) return failures[url]();
    if (url === CODE) return { data: { code: 'Auth.ACCOUNT_DELETION_CODE_SENT', expires_in: 600 } };
    if (url === PREPARE) return { data: { method: 'reauthentication', window_seconds: 300 } };
    if (url === DELETION) return { data: { code: 'Auth.ACCOUNT_DELETED' } };
    return { data: {} };
  });
  location = {
    href: 'http://localhost/account', origin: 'http://localhost', pathname: '/account', search: '', hash: '',
    replace: vi.fn(), assign: vi.fn(), reload: vi.fn(),
  };
  vi.stubGlobal('location', location);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const show = ({ user = PERSON, route = ROUTE, props = {}, ...options } = {}) => renderAccount(
  <MyAccountPage showProfileStatements={false} {...props} />,
  { i18n, user, authMethods: METHODS, route, ...options },
);
const region = () => screen.getByRole('region', { name: 'Delete account' });
const inRow = () => within(region());
const passwordField = () => inRow().getByLabelText('Password');
const codeField = () => inRow().getByLabelText('Code from the email');
const deleteButton = () => inRow().getByRole('button', { name: 'Delete account' });
const rowButton = () => screen.queryAllByRole('button', { name: /^Delete account/ })[0] ?? null;
const posts = (url) => server.post.mock.calls.filter(([called]) => called === url);
const reads = () => server.get.mock.calls.filter(([called]) => called === DELETION);
const search = () => screen.getByTestId('location-search').textContent;
/** Waits until the one message of the row with this role says `text`. */
const says = (role, text) => waitFor(() => expect(inRow().getByRole(role).textContent).toContain(text));
const codeOnItsWay = () => says('status', 'is on its way');

/** Opens the row of a password account and asks for the code. */
async function toCodeStep(options) {
  const view = show(options);
  fireEvent.click(await screen.findByRole('button', { name: 'Send code' }));
  await screen.findByLabelText('Code from the email');
  return view;
}

function fillAndDelete(password = 'secret-words', code = '123456') {
  if (password !== null) fireEvent.change(passwordField(), { target: { value: password } });
  fireEvent.change(codeField(), { target: { value: code } });
  fireEvent.click(deleteButton());
}

describe('the row "Delete account"', () => {
  const notifications = { state: 'By email', content: <div /> };

  it('is the last row of Settings, and asks nothing while it is closed', () => {
    show({ route: '/account', props: { notifications } });
    const rows = within(screen.getByRole('region', { name: 'Settings' })).getAllByRole('button');
    expect(rows.map((button) => button.textContent)).toEqual(['NotificationsBy email', 'Delete account']);
    expect(reads()).toHaveLength(0);
  });

  it.each([
    ['the server does not offer it', { user: USER }],
    ['the app leaves it out', { props: { showAccountDeletion: false } }],
  ])('does not appear when %s', (_name, options) => {
    show(options);
    expect(rowButton()).toBeNull();
    expect(reads()).toHaveLength(0);
  });
});

describe('nothing open', () => {
  it('says what goes and stays and offers one button, and sends no code by itself', async () => {
    show();
    expect(await screen.findByText('Your profile and your settings are deleted. This cannot be undone.')).toBeTruthy();
    expect(inRow().getByText('Your messages stay without your name.')).toBeTruthy();
    expect(region().textContent).toContain('For this you need your password and a code that we send to lina.exempel@example.org.');
    expect(inRow().getByRole('button', { name: 'Send code' })).toBeTruthy();
    expect(inRow().queryByRole('button', { name: 'Delete account' })).toBeNull();
    expect(inRow().queryByLabelText('Password')).toBeNull();
    expect(inRow().queryByLabelText('Code from the email')).toBeNull();

    await act(async () => { fireEvent.focus(window); });
    expect(posts(CODE)).toHaveLength(0);
  });

  it('shows both fields after sending, announces it and moves the focus to the password', async () => {
    await toCodeStep();
    expect(posts(CODE)).toHaveLength(1);
    expect(inRow().getByRole('status').textContent)
      .toBe('The code to lina.exempel@example.org is on its way. It is valid for 10 minutes.');
    expect(passwordField().getAttribute('autocomplete')).toBe('current-password');
    expect(codeField().getAttribute('autocomplete')).toBe('one-time-code');
    await waitFor(() => expect(document.activeElement).toBe(passwordField()));
    // Enter in a field does what the one submit button does.
    expect(region().querySelectorAll('[type="submit"]')).toHaveLength(1);
    expect(region().querySelector('[type="submit"]')).toBe(deleteButton());
  });

  it('deletes by submitting the form, signs out, removes what the device keeps and leads to sign-in', async () => {
    const onLogout = vi.fn();
    updateComposerDraft(3, { body: 'private words' });
    await toCodeStep({ onLogout });
    fireEvent.change(passwordField(), { target: { value: 'secret-words' } });
    fireEvent.change(codeField(), { target: { value: '12 34 56' } });
    fireEvent.submit(region().querySelector('form'));

    await waitFor(() => expect(location.replace).toHaveBeenCalledWith('/login'));
    expect(posts(DELETION)).toEqual([[DELETION, { password: 'secret-words', code: '123456' }]]);
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(reportOfflineAccountEnded).toHaveBeenCalled();
    expect(readComposerDraft(3).body).toBe('');
    expect(window.sessionStorage.getItem(NOTICE_KEY)).not.toBeNull();
    expect(screen.queryByRole('region', { name: 'Delete account' })).toBeNull();
  });

  it('counts an account already deleted on another device as deleted', async () => {
    failures[DELETION] = refusal(409, 'Auth.ACCOUNT_ALREADY_DELETED');
    await toCodeStep();
    fillAndDelete();
    await waitFor(() => expect(location.replace).toHaveBeenCalledWith('/login'));
  });
});

describe('a refused attempt', () => {
  it('empties and marks a wrong password, keeps the code and puts the focus there', async () => {
    failures[DELETION] = refusal(400, 'Auth.ACCOUNT_DELETION_PASSWORD_INVALID');
    await toCodeStep();
    fillAndDelete('wrong');

    expect((await inRow().findByRole('alert')).textContent).toBe('The password is wrong.');
    expect(passwordField().value).toBe('');
    expect(passwordField().getAttribute('aria-invalid')).toBe('true');
    expect(codeField().value).toBe('123456');
    expect(codeField().getAttribute('aria-invalid')).toBe('false');
    await waitFor(() => expect(document.activeElement).toBe(passwordField()));
    expect(location.replace).not.toHaveBeenCalled();
  });

  it('marks a wrong code and keeps both fields', async () => {
    failures[DELETION] = refusal(400, 'Auth.ACCOUNT_DELETION_CODE_INVALID');
    await toCodeStep();
    fillAndDelete();

    expect((await inRow().findByRole('alert')).textContent).toBe('The code is wrong.');
    expect(codeField().value).toBe('123456');
    expect(codeField().getAttribute('aria-invalid')).toBe('true');
    expect(passwordField().value).toBe('secret-words');
    await waitFor(() => expect(document.activeElement).toBe(codeField()));
  });

  it.each([
    ['Auth.ACCOUNT_DELETION_CODE_EXPIRED', 400],
    ['Auth.ACCOUNT_DELETION_CODE_TOO_MANY_TRIES', 429],
  ])('empties the code field and names the way on (%s)', async (code, status) => {
    failures[DELETION] = refusal(status, code);
    await toCodeStep();
    fillAndDelete();

    expect((await inRow().findByRole('alert')).textContent).toContain('“Send a new code”');
    expect(codeField().value).toBe('');
    expect(passwordField().value).toBe('secret-words');
  });

  it.each([
    ['Auth.ACCOUNT_DELETION_RATE_LIMITED', 429, 'Too many attempts. Try again later.'],
    ['Auth.ACCOUNT_DELETION_BLOCKED', 409, 'Nothing was deleted. Try again later.'],
    ['Auth.ACCOUNT_DELETION_CHECK_FAILED', 503, 'Nothing was deleted. Try again later.'],
  ])('keeps what was typed and says what to do (%s)', async (code, status, text) => {
    failures[DELETION] = refusal(status, code);
    await toCodeStep();
    fillAndDelete();

    expect((await inRow().findByRole('alert')).textContent).toBe(text);
    expect(passwordField().value).toBe('secret-words');
    expect(codeField().value).toBe('123456');
  });

  it('says that too many codes were asked for and loses nothing', async () => {
    await toCodeStep();
    fireEvent.change(passwordField(), { target: { value: 'secret-words' } });
    failures[CODE] = refusal(429, 'Auth.ACCOUNT_DELETION_CODE_RATE_LIMITED');
    fireEvent.click(inRow().getByRole('button', { name: 'Send a new code' }));

    expect((await inRow().findByRole('alert')).textContent).toBe('You asked for too many codes. Try again later.');
    expect(passwordField().value).toBe('secret-words');
    expect(deleteButton()).toBeTruthy();
  });

  it('says that a code could not be sent and stays where it was', async () => {
    failures[CODE] = refusal(503, 'Auth.ACCOUNT_DELETION_CODE_NOT_SENT');
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Send code' }));

    expect((await inRow().findByRole('alert')).textContent).toBe('The code could not be sent. Try again later.');
    expect(inRow().getByRole('button', { name: 'Send code' })).toBeTruthy();
    expect(inRow().queryByLabelText('Code from the email')).toBeNull();
  });

  it('has a sentence for every code of the contract', () => {
    const codes = [
      'ACCOUNT_DELETED', 'ACCOUNT_ALREADY_DELETED',
      ...[
        'NOT_OFFERED', 'NOT_ALLOWED', 'CHECK_FAILED', 'NEW_ADDRESS', 'OPEN_MATTERS', 'PASSWORD_REQUIRED',
        'PASSWORD_INVALID', 'RATE_LIMITED', 'CONFIRMATION_REQUIRED', 'CODE_REQUIRED', 'CODE_INVALID', 'CODE_EXPIRED',
        'CODE_TOO_MANY_TRIES', 'BLOCKED', 'CONFIRM_WITH_PASSWORD', 'NO_CONFIRMATION_METHOD', 'CODE_SENT',
        'CODE_RATE_LIMITED', 'CODE_NOT_SENT', 'USE_OWN_ROUTE', 'BY_OTHER_ADMIN',
      ].map((name) => `ACCOUNT_DELETION_${name}`),
    ].map((name) => `Auth.${name}`);

    for (const code of codes) {
      for (const language of ['de', 'en', 'fr', 'sw']) expect(authTranslations[code]?.[language], `${code}.${language}`).toBeTruthy();
      expect(i18n.exists(code), `${code} is a key of the translations`).toBe(true);
      // Its own sentence, not the fallback of the failed call and not the bare code.
      const text = resolveErrorText(i18n, { code }, 'MyAccount.DELETE_FAILED');
      expect(text, code).toBe(authTranslations[code].en);
      expect(text, code).not.toBe(authTranslations['MyAccount.DELETE_FAILED'].en);
    }
  });

  it('says why a session may not delete, without offering anything', async () => {
    failures[`get ${DELETION}`] = refusal(403, 'Auth.ACCOUNT_DELETION_NOT_ALLOWED', { reason: 'support_session' });
    show();
    expect((await inRow().findByRole('alert')).textContent).toContain('The account cannot be deleted in this session.');
    expect(inRow().queryByRole('button')).toBeNull();
  });
});

describe('something open, or a new address', () => {
  it('lists what has to be settled with a way there, and asks again on return', async () => {
    answer = { ...OPEN_STATUS, can_delete: false, open_matters: MATTERS };
    show();
    expect(await inRow().findByText('Ski weekend')).toBeTruthy();
    expect(inRow().getByText('42.50 CHF are not paid out yet.')).toBeTruthy();
    expect(inRow().getByRole('link', { name: 'Open' }).getAttribute('href')).toBe('/events/7');
    expect(inRow().getByRole('link', { name: 'View' }).getAttribute('href')).toBe('/expenses');
    expect(inRow().queryByRole('button')).toBeNull();
    expect(inRow().queryByLabelText('Password')).toBeNull();

    answer = OPEN_STATUS;
    fireEvent.focus(window);
    expect(await inRow().findByRole('button', { name: 'Send code' })).toBeTruthy();
    expect(reads()).toHaveLength(2);
    expect(posts(CODE)).toHaveLength(0);
  });

  it('replaces the fields by the list when something became open at the last moment', async () => {
    failures[DELETION] = refusal(409, 'Auth.ACCOUNT_DELETION_OPEN_MATTERS', { open_matters: MATTERS });
    await toCodeStep();
    fillAndDelete();

    expect(await inRow().findByText('Ski weekend')).toBeTruthy();
    expect(inRow().queryByLabelText('Password')).toBeNull();
    expect(inRow().queryByRole('button', { name: 'Delete account' })).toBeNull();
    await waitFor(() => expect(document.activeElement.getAttribute('tabindex')).toBe('-1'));
    expect(document.activeElement.textContent).toContain('something is still open');
  });

  it('says from which day and time deleting works, and shows open matters beside it', async () => {
    answer = { ...OPEN_STATUS, can_delete: false, available_from: '2026-12-30T12:00:00Z', open_matters: MATTERS };
    show();
    expect((await inRow().findByRole('alert')).textContent)
      .toMatch(/you can only delete your account from 30 December 2026, \d{2}:\d{2}\./);
    expect(inRow().getByText('Ski weekend')).toBeTruthy();
    expect(inRow().queryByRole('button')).toBeNull();
    expect(inRow().queryByLabelText('Code from the email')).toBeNull();
  });

  it('replaces the fields by the day and time when a new address blocks at the last moment', async () => {
    failures[DELETION] = refusal(409, 'Auth.ACCOUNT_DELETION_NEW_ADDRESS', { available_from: '2026-12-30T12:00:00Z' });
    await toCodeStep();
    fillAndDelete();

    expect((await inRow().findByRole('alert')).textContent)
      .toMatch(/you can only delete your account from 30 December 2026, \d{2}:\d{2}\./);
    expect(inRow().queryByLabelText('Code from the email')).toBeNull();
    await waitFor(() => expect(document.activeElement.getAttribute('tabindex')).toBe('-1'));
  });

  it.each([
    ['Auth.ACCOUNT_DELETION_NEW_ADDRESS', 'Your email address is new. For your protection you can only delete your account in a few days.'],
    ['Auth.ACCOUNT_DELETION_OPEN_MATTERS', 'Before you can delete your account, something is still open.'],
  ])('keeps the form and gives the sentence of the code when %s comes without its data', async (code, text) => {
    failures[DELETION] = refusal(409, code);
    await toCodeStep();
    fillAndDelete();

    const alert = await inRow().findByRole('alert');
    expect(alert.textContent).toBe(text);
    expect(codeField().value).toBe('123456');
    expect(passwordField().value).toBe('secret-words');
    expect(deleteButton()).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(alert));
  });

  it.each([
    ['deleting is not offered', { offered: false }, 'You cannot delete your account yourself in this app.'],
    ['deleting is not possible', { can_delete: false }, 'Nothing was deleted. Try again later.'],
  ])('offers nothing when %s', async (_name, state, text) => {
    answer = { ...OPEN_STATUS, ...state };
    show();
    expect((await inRow().findByRole('alert')).textContent).toBe(text);
    expect(inRow().queryByRole('button')).toBeNull();
    expect(inRow().queryByLabelText('Code from the email')).toBeNull();
  });

  it('does not take an answer without the way to confirm for "nothing is open"', async () => {
    answer = { offered: true, can_delete: true, open_matters: [], available_from: null };
    show();
    expect((await inRow().findByRole('alert')).textContent).toContain('This could not be loaded.');
    expect(inRow().queryByRole('button', { name: 'Send code' })).toBeNull();

    answer = OPEN_STATUS;
    fireEvent.click(inRow().getByRole('button', { name: 'Try again' }));
    expect(await inRow().findByRole('button', { name: 'Send code' })).toBeTruthy();
  });

  it('offers to try again after a failure that may pass, and not after 403 or 404', async () => {
    failures[`get ${DELETION}`] = noAnswer;
    show();
    expect((await inRow().findByRole('alert')).textContent).toContain('This could not be loaded.');
    expect(inRow().getByRole('button', { name: 'Try again' })).toBeTruthy();
    cleanup();

    for (const status of [403, 404]) {
      failures[`get ${DELETION}`] = refusal(status, undefined);
      show();
      expect((await inRow().findByRole('alert')).textContent, String(status)).toBe('This could not be loaded.');
      expect(inRow().queryByRole('button'), String(status)).toBeNull();
      cleanup();
    }
  });

  it('tells an account without an address who deletes it, and asks the server nothing', () => {
    show({ user: { ...PERSON, email: '' } });
    expect(inRow().getByRole('alert').textContent).toContain('Ask the administration of the app to delete your account.');
    expect(inRow().queryByRole('button')).toBeNull();
    expect(reads()).toHaveLength(0);
  });
});

describe('an account without a password', () => {
  beforeEach(() => {
    answer = { ...OPEN_STATUS, confirmation: REAUTH };
  });

  it.each([
    ['google', 'Confirm with Google'],
    ['microsoft', 'Confirm with Microsoft'],
  ])('confirms with %s first: the window is started, then the sign-in, and no code yet', async (provider, label) => {
    // The browser leaves the page inside this call: the marker of the round trip has to be there by then.
    let markerAtDeparture = null;
    startSocialLogin.mockImplementation(async () => {
      markerAtDeparture = window.sessionStorage.getItem(CONFIRMATION_KEY);
    });
    show();
    fireEvent.click(await screen.findByRole('button', { name: label }));

    await waitFor(() => expect(startSocialLogin).toHaveBeenCalledTimes(1));
    expect(JSON.parse(markerAtDeparture)).toEqual({ provider, identity: PERSON.id });
    expect(posts(PREPARE)).toHaveLength(1);
    const [called, options] = startSocialLogin.mock.calls[0];
    expect(called).toBe(provider);
    expect(options.process).toBe('login');
    const callback = new URL(options.callbackUrl);
    expect(callback.searchParams.get('row')).toBe('delete-account');
    expect(callback.searchParams.get('confirm')).toBe(provider);
    expect(posts(CODE)).toHaveLength(0);
  });

  it('confirms with a passkey on the page and sends the code by itself, once', async () => {
    const bytes = new Uint8Array([1, 2]).buffer;
    window.PublicKeyCredential = { parseRequestOptionsFromJSON: vi.fn((options) => options) };
    Object.defineProperty(navigator, 'credentials', {
      configurable: true,
      value: {
        get: vi.fn(async () => ({
          id: 'k', rawId: bytes, type: 'public-key', response: { clientDataJSON: bytes, authenticatorData: bytes, signature: bytes },
        })),
      },
    });
    try {
      show();
      fireEvent.click(await screen.findByRole('button', { name: 'Confirm with passkey' }));

      await codeOnItsWay();
      expect(inRow().getByRole('status').textContent).toBe(
        'Confirmed with Passkey. The code to lina.exempel@example.org is on its way. Enter it within 5 minutes.',
      );
      expect(posts(PASSKEY)).toHaveLength(1);
      expect(posts(CODE)).toHaveLength(1);
      expect(inRow().queryByLabelText('Password')).toBeNull();
      await waitFor(() => expect(document.activeElement).toBe(codeField()));
    } finally {
      delete window.PublicKeyCredential;
      delete navigator.credentials;
    }
  });

  async function withPasskey(get, work) {
    window.PublicKeyCredential = { parseRequestOptionsFromJSON: vi.fn((options) => options) };
    Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get } });
    try {
      await work();
    } finally {
      delete window.PublicKeyCredential;
      delete navigator.credentials;
    }
  }

  it('says so when the passkey is cancelled, and sends no code', async () => {
    const cancelled = vi.fn(async () => { throw Object.assign(new Error('cancelled'), { name: 'NotAllowedError' }); });
    await withPasskey(cancelled, async () => {
      show();
      fireEvent.click(await screen.findByRole('button', { name: 'Confirm with passkey' }));
      await says('alert', 'The passkey operation was cancelled.');
      expect(cancelled).toHaveBeenCalledTimes(1);
      expect(posts(CODE)).toHaveLength(0);
      expect(inRow().getByRole('button', { name: 'Confirm with passkey' })).toBeTruthy();
    });
  });

  it('says so when the confirmation cannot be started, and sends no code', async () => {
    failures[PREPARE] = refusal(500, undefined);
    const get = vi.fn();
    await withPasskey(get, async () => {
      show();
      fireEvent.click(await screen.findByRole('button', { name: 'Confirm with passkey' }));
      await says('alert', 'The confirmation could not be started. Try again.');
      expect(get).not.toHaveBeenCalled();
      expect(posts(CODE)).toHaveLength(0);
    });
  });

  const back = (query = '', identity = PERSON.id) => {
    window.sessionStorage.setItem(CONFIRMATION_KEY, JSON.stringify({ provider: 'google', identity }));
    return show({ route: `${ROUTE}&confirm=google${query}` });
  };

  it('back from Google the row is open, says so and sends the code once; a reload sends none', async () => {
    back();
    await codeOnItsWay();
    expect(inRow().getByRole('status').textContent).toContain('Confirmed with Google.');
    expect(codeField()).toBeTruthy();
    expect(inRow().queryByLabelText('Password')).toBeNull();
    expect(posts(CODE)).toHaveLength(1);
    expect(posts(DELETION)).toHaveLength(0);
    expect(search()).toBe('?row=delete-account');

    cleanup();
    show({ route: `${ROUTE}&confirm=google` });
    expect(await screen.findByRole('button', { name: 'Confirm with Google' })).toBeTruthy();
    expect(posts(CODE)).toHaveLength(1);
  });

  it('deletes with the code alone', async () => {
    back();
    await codeOnItsWay();
    fillAndDelete(null);
    await waitFor(() => expect(location.replace).toHaveBeenCalledWith('/login'));
    expect(posts(DELETION)).toEqual([[DELETION, { code: '123456' }]]);
  });

  it.each([
    ['cancelled', '&error=cancelled&error_process=login', 'You cancelled confirming with Google. Nothing was deleted.'],
    ['another account', '&error=no_account&error_process=login', 'That was another Google account than the connected one. Nothing was deleted.'],
    ['another failure', '&error=unknown&error_process=login', 'Confirming with Google did not work. Nothing was deleted.'],
  ])('says so after a return that confirmed nothing (%s)', async (_name, query, text) => {
    back(query);
    expect((await screen.findByRole('alert')).textContent).toBe(text);
    expect(posts(CODE)).toHaveLength(0);
    expect(posts(DELETION)).toHaveLength(0);
    expect(inRow().getByRole('button', { name: 'Confirm with Google' })).toBeTruthy();
  });

  it('sends no code when the return signed in another account of the app', async () => {
    back('', 999);
    expect((await screen.findByRole('alert')).textContent).toBe('You are now signed in with another account. Nothing was deleted.');
    expect(posts(CODE)).toHaveLength(0);
  });

  it('goes back to confirming and says why when the confirmation is too old', async () => {
    failures[DELETION] = refusal(403, 'Auth.ACCOUNT_DELETION_CONFIRMATION_REQUIRED');
    back();
    await codeOnItsWay();
    fillAndDelete(null);

    await says('alert', 'it lasts only 5 minutes');
    expect(inRow().getByRole('button', { name: 'Confirm with Google' })).toBeTruthy();
    expect(inRow().queryByLabelText('Code from the email')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(inRow().getByRole('alert')));
  });

  it.each([
    ['something became open', { can_delete: false, open_matters: MATTERS }, () => inRow().findByText('Ski weekend')],
    ['a new address blocks', { can_delete: false, available_from: '2026-12-30T12:00:00Z' }, () => inRow().findByRole('alert')],
    ['deleting is not offered', { offered: false }, () => inRow().findByText('You cannot delete your account yourself in this app.')],
  ])('sends no code after a return that confirmed, when %s meanwhile', async (_name, state, shown) => {
    answer = { ...OPEN_STATUS, confirmation: REAUTH, ...state };
    back();
    expect(await shown()).toBeTruthy();
    await act(async () => { await Promise.resolve(); });
    expect(posts(CODE)).toHaveLength(0);
    expect(inRow().queryByLabelText('Code from the email')).toBeNull();
  });

  it('offers no password row to an account that cannot confirm when the app has none', async () => {
    answer = { ...OPEN_STATUS, confirmation: { ...REAUTH, providers: [], passkey: false } };
    show({ authMethods: { ...METHODS, password_change: false } });
    expect(await inRow().findByText(
      'Your account has nothing to confirm that it is you. Ask the administration of the app to delete your account.',
    )).toBeTruthy();
    expect(inRow().queryByRole('button')).toBeNull();
  });

  it('sends an account that has no way to confirm to the password row first', async () => {
    answer = { ...OPEN_STATUS, confirmation: { ...REAUTH, providers: [], passkey: false } };
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Set a password' }));
    expect(search()).toBe('?row=password');
    expect(posts(CODE)).toHaveLength(0);
  });
});

describe('a connection that fails while deleting', () => {
  async function loseTheAnswer(recheck) {
    await toCodeStep();
    failures[DELETION] = noAnswer;
    if (recheck) failures[`get ${DELETION}`] = recheck;
    fillAndDelete();
  }

  it('asks the server again and says that nothing was deleted when the account is there', async () => {
    await loseTheAnswer();
    await says('alert', 'Your account was not deleted. Try again.');
    expect(reads()).toHaveLength(2);
    expect(location.replace).not.toHaveBeenCalled();
  });

  it('offers nothing else while it cannot tell, and asks again on the button', async () => {
    await loseTheAnswer(noAnswer);
    await says('alert', 'The connection was lost. We do not know yet whether your account was deleted.');
    expect(inRow().getAllByRole('button')).toHaveLength(1);
    expect(inRow().queryByLabelText('Code from the email')).toBeNull();

    failures[`get ${DELETION}`] = refusal(403, 'not_authenticated');
    fireEvent.click(inRow().getByRole('button', { name: 'Check again' }));
    await waitFor(() => expect(location.replace).toHaveBeenCalledWith('/login'));
  });

  it.each([
    ['a 401', refusal(401, undefined)],
    ['a 403 of the framework without a code', refusal(403, undefined, { detail: 'Authentication credentials were not provided.' })],
  ])('counts %s on the second look as deleted', async (_name, recheck) => {
    await loseTheAnswer(recheck);
    await waitFor(() => expect(location.replace).toHaveBeenCalledWith('/login'));
    expect(reads()).toHaveLength(2);
  });

  it('does not count a 403 that is no answer of the app, such as a page of a proxy, as deleted', async () => {
    await loseTheAnswer(() => Promise.reject({ response: { status: 403, data: '<html><body>Forbidden</body></html>' } }));
    await waitFor(() => expect(reads()).toHaveLength(2));
    await act(async () => { await new Promise((resolve) => { setTimeout(resolve, 0); }); });

    expect(location.replace).not.toHaveBeenCalled();
    expect(inRow().getByRole('alert').textContent)
      .toBe('The connection was lost. We do not know yet whether your account was deleted.');
    expect(inRow().getByRole('button', { name: 'Check again' })).toBeTruthy();
  });

  it('loads a page that the browser restores from its cache anew once the account is deleted', async () => {
    await toCodeStep();
    fillAndDelete();
    await waitFor(() => expect(location.replace).toHaveBeenCalledWith('/login'));

    const pageshow = (persisted) => {
      const event = new Event('pageshow');
      Object.defineProperty(event, 'persisted', { value: persisted });
      act(() => { window.dispatchEvent(event); });
    };
    pageshow(false);
    expect(location.reload).not.toHaveBeenCalled();
    pageshow(true);
    expect(location.reload).toHaveBeenCalled();
  });
});

describe('the sign-in page after deleting', () => {
  const signIn = () => renderAccount(<LoginPage />, { i18n, user: null, authMethods: { password_login: true }, route: '/login' });
  const MESSAGE = 'Your account is deleted. We are sending you the confirmation by email.';

  it('says that the account is deleted and that a confirmation comes by mail', () => {
    window.sessionStorage.setItem(NOTICE_KEY, 'an-earlier-document');
    signIn();
    // The location probes of the harness are `output` elements and have the role too.
    expect(screen.getByText(MESSAGE).closest('[role="status"]')).not.toBeNull();
  });

  it('says nothing to the document that deleted, and nothing without a deletion', () => {
    window.sessionStorage.setItem(NOTICE_KEY, String(performance.timeOrigin));
    signIn();
    expect(screen.queryByText(MESSAGE)).toBeNull();
    cleanup();
    window.sessionStorage.clear();
    signIn();
    expect(screen.queryByText(MESSAGE)).toBeNull();
  });

  it('is gone for good once the person starts to sign in', () => {
    window.sessionStorage.setItem(NOTICE_KEY, 'an-earlier-document');
    renderAccount(<LoginPage />, {
      i18n, user: null, authMethods: { password_login: true, social_login: true, social_providers: ['google'] }, route: '/login',
    });
    expect(screen.getByText(MESSAGE)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /google/i }));
    expect(screen.queryByText(MESSAGE)).toBeNull();
    expect(window.sessionStorage.getItem(NOTICE_KEY)).toBeNull();

    cleanup();
    signIn();
    expect(screen.queryByText(MESSAGE)).toBeNull();
  });
});
