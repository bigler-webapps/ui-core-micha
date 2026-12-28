// @vitest-environment jsdom
import React, { useContext } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { fakeSubscription, installDevice, never, shownMessage } from './pushDeviceEnvironment';
import { USER, makeAccountI18n } from './myAccountTestUtils';

const apiClient = vi.hoisted(() => ({
  ensureCsrfToken: vi.fn().mockResolvedValue(undefined),
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));
const authApi = vi.hoisted(() => ({
  fetchAuthMethods: vi.fn().mockResolvedValue({}),
  fetchCurrentUser: vi.fn(),
  fetchBootstrap: vi.fn(),
  logoutSession: vi.fn(),
}));
const sessionHook = vi.hoisted(() => ({
  isSessionRefusal: vi.fn(() => false),
  registerOfflineSessionProbe: vi.fn(() => () => {}),
  reportOfflineAccount: vi.fn(() => Promise.resolve()),
  reportOfflineAccountEnded: vi.fn(() => Promise.resolve()),
}));
const push = vi.hoisted(() => ({
  getNotificationPreferences: vi.fn(),
  getVapidPublicKey: vi.fn(),
  listPushSubscriptions: vi.fn(),
  patchNotificationPreferences: vi.fn(),
  removePushSubscription: vi.fn(),
  savePushSubscription: vi.fn(),
  urlBase64ToUint8Array: vi.fn(() => new Uint8Array([1])),
}));

vi.mock('../src/auth/apiClient', () => apiClient);
vi.mock('../src/auth/authApi', () => authApi);
vi.mock('../src/offline/data/sessionHook', () => sessionHook);
vi.mock('../src/auth/ReauthModal', () => ({ ReauthModal: () => null }));
vi.mock('../src/notifications/api', () => push);

import { AccountDeletionSettings } from '../src/account/AccountDeletionSettings';
import { AuthContext, AuthProvider } from '../src/auth/AuthContext';
import { hasPendingSignOut, clearPendingSignOut } from '../src/auth/pendingSignOut';
import { PUSH_RESUME_KEY } from '../src/notifications/pushResume';
import { PUSH_SIGN_OUT_LIMIT_MS } from '../src/notifications/pushSession';

const ENDPOINT = 'https://push.example/e1';
let auth;
let order;

function Probe() {
  auth = useContext(AuthContext);
  return <span data-testid="user">{auth.user?.id ?? ''}</span>;
}

async function signedInAs(id = 1, assertStart = () => {}) {
  authApi.fetchCurrentUser.mockResolvedValue({ id });
  render(<AuthProvider><Probe /></AuthProvider>);
  await waitFor(() => expect(screen.getByTestId('user').textContent).toBe(String(id)));
  await act(async () => {});
  // What the start did is asserted by the caller; count from the sign-out on.
  assertStart();
  vi.clearAllMocks();
  order.length = 0;
}

function deviceWithPush(options = {}) {
  const device = installDevice({
    subscription: fakeSubscription(ENDPOINT),
    shown: [shownMessage(), shownMessage()],
    ...options,
  });
  push.listPushSubscriptions.mockResolvedValue([{ endpoint: ENDPOINT }]);
  push.removePushSubscription.mockImplementation(async () => { order.push('remove'); });
  return device;
}

const signOut = (options) => act(async () => { await auth.logout(options); });
const signedOut = () => expect(screen.getByTestId('user').textContent).toBe('');

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  clearPendingSignOut();
  order = [];
  authApi.logoutSession.mockImplementation(async () => { order.push('logout'); return 'confirmed'; });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('push at sign-out', () => {
  it('removes the device on the server before the session ends, drops the browser subscription and closes messages', async () => {
    const device = deviceWithPush();
    await signedInAs(1);
    await signOut();

    expect(order).toEqual(['remove', 'logout']);
    const quiet = { skipReauth: true, skipAuthRedirect: true, timeout: PUSH_SIGN_OUT_LIMIT_MS };
    expect(push.removePushSubscription).toHaveBeenCalledWith({ endpoint: ENDPOINT }, quiet);
    expect(push.listPushSubscriptions).toHaveBeenCalledWith(quiet);
    expect(device.subscription.unsubscribe).toHaveBeenCalledOnce();
    device.shown.forEach((message) => expect(message.close).toHaveBeenCalledOnce());
    expect(localStorage.getItem(PUSH_RESUME_KEY)).toBe('1');
    signedOut();
  });

  it.each([
    ['the list fails', (d) => push.listPushSubscriptions.mockRejectedValue(new Error('x')), 'browser'],
    ['the removal fails', () => push.removePushSubscription.mockRejectedValue(new Error('x')), 'browser'],
    ['the removal is refused with 401', () => push.removePushSubscription.mockRejectedValue({ response: { status: 401 } }), 'browser'],
    ['the unsubscribe fails', (d) => d.subscription.unsubscribe.mockRejectedValue(new Error('x')), 'server'],
    ['the shown messages cannot be read', (d) => d.registration.getNotifications.mockRejectedValue(new Error('x')), 'server'],
    ['the subscription cannot be read', (d) => d.registration.pushManager.getSubscription.mockRejectedValue(new Error('x')), 'none'],
    ['the registration cannot be read', (d) => d.getRegistration.mockRejectedValue(new Error('x')), 'none'],
  ])('still signs out when %s, and the other side is still ended', async (_name, fail, other) => {
    const device = deviceWithPush();
    fail(device);
    await signedInAs(1);
    await signOut();

    expect(authApi.logoutSession).toHaveBeenCalledOnce();
    signedOut();
    if (other === 'browser') {
      expect(device.subscription.unsubscribe).toHaveBeenCalledOnce();
      device.shown.forEach((message) => expect(message.close).toHaveBeenCalled());
    }
    if (other === 'server') expect(push.removePushSubscription).toHaveBeenCalledOnce();
  });

  it.each([
    ['the list', (d) => push.listPushSubscriptions.mockReturnValue(never())],
    ['the removal', () => push.removePushSubscription.mockReturnValue(never())],
    ['the unsubscribe', (d) => d.subscription.unsubscribe.mockReturnValue(never())],
    ['the shown messages', (d) => d.registration.getNotifications.mockReturnValue(never())],
    ['the subscription lookup', (d) => d.registration.pushManager.getSubscription.mockReturnValue(never())],
    ['the registration lookup', (d) => d.getRegistration.mockReturnValue(never())],
  ])('ends the session within two seconds when %s never answers', async (_name, hang) => {
    const device = deviceWithPush();
    hang(device);
    await signedInAs(1);

    vi.useFakeTimers();
    let done;
    await act(async () => {
      done = auth.logout();
      await vi.advanceTimersByTimeAsync(1999);
    });
    expect(authApi.logoutSession).toHaveBeenCalledOnce();
    await act(async () => { await done; });
    signedOut();
  });

  it('drops the subscription and closes messages without a network, keeping nothing', async () => {
    const device = deviceWithPush();
    const offline = Object.assign(new Error('Network Error'), { request: {} });
    push.listPushSubscriptions.mockRejectedValue(offline);
    push.removePushSubscription.mockRejectedValue(offline);
    authApi.logoutSession.mockResolvedValue('not_reached');
    await signedInAs(1);
    await signOut();

    expect(device.subscription.unsubscribe).toHaveBeenCalledOnce();
    device.shown.forEach((message) => expect(message.close).toHaveBeenCalledOnce());
    expect(localStorage.getItem(PUSH_RESUME_KEY)).toBeNull();
    signedOut();
  });

  it('signs out in an app without a service worker and asks the server nothing about push', async () => {
    installDevice({ serviceWorker: false });
    await signedInAs(1);
    await signOut();

    expect(push.listPushSubscriptions).not.toHaveBeenCalled();
    expect(push.removePushSubscription).not.toHaveBeenCalled();
    expect(authApi.logoutSession).toHaveBeenCalledOnce();
    signedOut();
  });

  it('makes no additional request on a device without a push subscription, at the start or at the sign-out', async () => {
    installDevice({ subscription: null });
    const noPushRequest = () => {
      expect(push.listPushSubscriptions).not.toHaveBeenCalled();
      expect(push.removePushSubscription).not.toHaveBeenCalled();
      expect(push.getNotificationPreferences).not.toHaveBeenCalled();
      expect(push.getVapidPublicKey).not.toHaveBeenCalled();
      expect(push.savePushSubscription).not.toHaveBeenCalled();
    };
    await signedInAs(1, noPushRequest);
    await signOut();

    noPushRequest();
  });

  it('removes nothing on the server and keeps no number for a subscription the account does not list', async () => {
    const device = deviceWithPush();
    push.listPushSubscriptions.mockResolvedValue([{ endpoint: 'another-device' }]);
    await signedInAs(1);
    await signOut();

    expect(push.removePushSubscription).not.toHaveBeenCalled();
    expect(localStorage.getItem(PUSH_RESUME_KEY)).toBeNull();
    expect(device.subscription.unsubscribe).toHaveBeenCalledOnce();
    expect(authApi.logoutSession).toHaveBeenCalledOnce();
  });

  it('still tries to remove the device and keeps no number when the list fails', async () => {
    deviceWithPush();
    push.listPushSubscriptions.mockRejectedValue(new Error('x'));
    await signedInAs(1);
    await signOut();

    expect(push.removePushSubscription).toHaveBeenCalledOnce();
    expect(localStorage.getItem(PUSH_RESUME_KEY)).toBeNull();
  });

  it('runs the push steps once when the sign-out is only sent later', async () => {
    const device = deviceWithPush();
    authApi.logoutSession.mockResolvedValue('not_reached');
    await signedInAs(1);
    await signOut();

    expect(hasPendingSignOut()).toBe(true);
    expect(push.removePushSubscription).toHaveBeenCalledOnce();

    authApi.logoutSession.mockImplementation(async () => 'confirmed');
    await act(async () => { window.dispatchEvent(new Event('online')); });
    await waitFor(() => expect(hasPendingSignOut()).toBe(false));

    expect(authApi.logoutSession).toHaveBeenCalledTimes(2);
    expect(push.removePushSubscription).toHaveBeenCalledOnce();
    expect(push.listPushSubscriptions).toHaveBeenCalledOnce();
    expect(device.subscription.unsubscribe).toHaveBeenCalledOnce();
  });

  it('keeps no number when the account is deleted, and removes one kept before', async () => {
    const device = deviceWithPush();
    await signedInAs(1);
    localStorage.setItem(PUSH_RESUME_KEY, '1');
    await signOut({ accountDeleted: true });

    expect(localStorage.getItem(PUSH_RESUME_KEY)).toBeNull();
    expect(push.listPushSubscriptions).not.toHaveBeenCalled();
    expect(push.removePushSubscription).not.toHaveBeenCalled();
    expect(device.subscription.unsubscribe).toHaveBeenCalledOnce();
    device.shown.forEach((message) => expect(message.close).toHaveBeenCalledOnce());
    signedOut();
  });
});

describe('a sign-out that is overtaken', () => {
  // The sign-out is still looking for the registration while the rest happens; all its steps are late.
  async function heldSignOut(device) {
    let release;
    device.getRegistration.mockReturnValueOnce(new Promise((resolve) => { release = resolve; }));
    let loggingOut;
    await act(async () => { loggingOut = auth.logout(); });
    return () => act(async () => { release(device.registration); await loggingOut; });
  }

  it('stops the push steps and sends no request when a sign-in in another window removed the mark', async () => {
    const device = deviceWithPush();
    await signedInAs(1);
    const finish = await heldSignOut(device);
    clearPendingSignOut();
    await finish();

    expect(push.removePushSubscription).not.toHaveBeenCalled();
    expect(device.subscription.unsubscribe).not.toHaveBeenCalled();
    expect(authApi.logoutSession).not.toHaveBeenCalled();
    expect(localStorage.getItem(PUSH_RESUME_KEY)).toBeNull();
    signedOut();
  });

  it('keeps the person who signed in in this window and sends no request that would end that session', async () => {
    const device = deviceWithPush();
    await signedInAs(1);
    const finish = await heldSignOut(device);
    await act(async () => { auth.login({ id: 2 }); });
    await finish();

    expect(authApi.logoutSession).not.toHaveBeenCalled();
    expect(push.removePushSubscription).not.toHaveBeenCalled();
    expect(screen.getByTestId('user').textContent).toBe('2');
    expect(hasPendingSignOut()).toBe(false);
  });

  it('sends the request once when the sign-out is started twice', async () => {
    const device = deviceWithPush();
    await signedInAs(1);
    const finish = await heldSignOut(device);
    await signOut();
    await finish();

    expect(authApi.logoutSession).toHaveBeenCalledOnce();
    expect(push.removePushSubscription).toHaveBeenCalledOnce();
    signedOut();
  });
});

describe('the deletion of an account', () => {
  const DELETION = '/api/users/current/account-deletion/';
  const offered = {
    offered: true, can_delete: true, available_from: null, open_matters: [], deleted: [], kept: [],
    confirmation: { method: 'password' },
  };

  it('signs out as deleted, so the device keeps no number for the account', async () => {
    apiClient.default.get.mockImplementation(async (url) => ({ data: url === DELETION ? offered : {} }));
    apiClient.default.post.mockImplementation(async (url) => ({
      data: url === DELETION
        ? { code: 'Auth.ACCOUNT_DELETED' }
        : { code: 'Auth.ACCOUNT_DELETION_CODE_SENT', expires_in: 600 },
    }));
    vi.stubGlobal('location', {
      href: 'http://localhost/account', origin: 'http://localhost', pathname: '/account', search: '', hash: '',
      replace: vi.fn(), assign: vi.fn(), reload: vi.fn(),
    });
    const i18n = await makeAccountI18n('en');
    const logout = vi.fn().mockResolvedValue(undefined);
    render(
      <ThemeProvider theme={createTheme()}>
        <I18nextProvider i18n={i18n}>
          <AuthContext.Provider value={{ user: USER, authMethods: {}, logout }}>
            <MemoryRouter><AccountDeletionSettings /></MemoryRouter>
          </AuthContext.Provider>
        </I18nextProvider>
      </ThemeProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Send code' }));
    fireEvent.change(await screen.findByLabelText('Password'), { target: { value: 'secret-words' } });
    fireEvent.change(screen.getByLabelText('Code from the email'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));

    await waitFor(() => expect(logout).toHaveBeenCalledWith({ accountDeleted: true }));
  });
});
