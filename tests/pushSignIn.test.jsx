// @vitest-environment jsdom
import React, { useContext } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { fakeSubscription, installDevice, shownMessage } from './pushDeviceEnvironment';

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
  isSessionRefusal: vi.fn((err) => [401, 403].includes(err?.response?.status)),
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

import { AuthContext, AuthProvider } from '../src/auth/AuthContext';
import { clearPendingSignOut } from '../src/auth/pendingSignOut';
import { disablePushOnDevice, onPushDeviceChange } from '../src/notifications/pushDevice';
import { PUSH_RESUME_KEY } from '../src/notifications/pushResume';

const OLD = 'https://push.example/old';
const NEW = 'https://push.example/new';
let auth;

function Probe() {
  auth = useContext(AuthContext);
  return <span data-testid="user">{auth.user?.id ?? ''}</span>;
}

async function start(id = 1) {
  authApi.fetchCurrentUser.mockResolvedValue({ id });
  render(<AuthProvider><Probe /></AuthProvider>);
  await waitFor(() => expect(screen.getByTestId('user').textContent).toBe(String(id)));
}

// Every request of the sign-in is quiet: no dialog, no redirect, a time limit.
const QUIET = { skipReauth: true, skipAuthRedirect: true, timeout: expect.any(Number) };

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

const keptFor = (id) => localStorage.setItem(PUSH_RESUME_KEY, String(id));
const kept = () => localStorage.getItem(PUSH_RESUME_KEY);

// A browser without a subscription whose account had push on at the last sign-out.
function resumableDevice(options = {}) {
  const device = installDevice({ subscription: null, ...options });
  device.registration.pushManager.subscribe.mockResolvedValue(fakeSubscription(NEW));
  push.getNotificationPreferences.mockResolvedValue({ push_opt_in: true });
  push.getVapidPublicKey.mockResolvedValue('AQID');
  push.savePushSubscription.mockResolvedValue({});
  return device;
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  clearPendingSignOut();
  apiClient.ensureCsrfToken.mockResolvedValue(undefined);
  authApi.fetchAuthMethods.mockResolvedValue({});
  authApi.logoutSession.mockResolvedValue('confirmed');
  sessionHook.isSessionRefusal.mockImplementation((err) => [401, 403].includes(err?.response?.status));
  sessionHook.registerOfflineSessionProbe.mockImplementation(() => () => {});
  sessionHook.reportOfflineAccount.mockImplementation(() => Promise.resolve());
  sessionHook.reportOfflineAccountEnded.mockImplementation(() => Promise.resolve());
  push.urlBase64ToUint8Array.mockReturnValue(new Uint8Array([1]));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('push at sign-in, same account', () => {
  it('switches push on again without a question and without changing a choice', async () => {
    const device = resumableDevice();
    keptFor(1);
    const changed = vi.fn();
    const stop = onPushDeviceChange(changed);
    await start(1);

    await waitFor(() => expect(push.savePushSubscription).toHaveBeenCalledOnce());
    expect(push.savePushSubscription).toHaveBeenCalledWith({ endpoint: NEW }, 'Test Browser', QUIET);
    expect(push.getNotificationPreferences).toHaveBeenCalledWith(QUIET);
    expect(push.getVapidPublicKey).toHaveBeenCalledWith(QUIET);
    expect(device.requestPermission).not.toHaveBeenCalled();
    expect(push.patchNotificationPreferences).not.toHaveBeenCalled();
    await waitFor(() => expect(kept()).toBeNull());
    expect(changed).toHaveBeenCalled();
    stop();
  });

  it('stays off and forgets the number when the browser permission was withdrawn', async () => {
    const device = resumableDevice({ permission: 'denied' });
    keptFor(1);
    await start(1);

    await waitFor(() => expect(kept()).toBeNull());
    expect(device.registration.pushManager.subscribe).not.toHaveBeenCalled();
    expect(device.requestPermission).not.toHaveBeenCalled();
    expect(push.getNotificationPreferences).not.toHaveBeenCalled();
  });

  it('stays off when the browser refuses to subscribe without a click', async () => {
    const device = resumableDevice();
    device.registration.pushManager.subscribe.mockRejectedValue(Object.assign(new Error('x'), { name: 'NotAllowedError' }));
    keptFor(1);
    await start(1);

    await waitFor(() => expect(kept()).toBeNull());
    expect(push.savePushSubscription).not.toHaveBeenCalled();
  });

  it('stays off when push was switched off for the account meanwhile, and changes nothing', async () => {
    const device = resumableDevice();
    push.getNotificationPreferences.mockResolvedValue({ push_opt_in: false });
    keptFor(1);
    await start(1);

    await waitFor(() => expect(kept()).toBeNull());
    expect(device.registration.pushManager.subscribe).not.toHaveBeenCalled();
    expect(push.patchNotificationPreferences).not.toHaveBeenCalled();
  });

  it('tries again at the next start when the network failed', async () => {
    const device = resumableDevice();
    push.getNotificationPreferences.mockRejectedValueOnce(Object.assign(new Error('Network Error'), { request: {} }));
    keptFor(1);
    await start(1);

    await act(async () => {});
    expect(kept()).toBe('1');
    expect(device.registration.pushManager.subscribe).not.toHaveBeenCalled();

    cleanup();
    await start(1);
    await waitFor(() => expect(push.savePushSubscription).toHaveBeenCalledOnce());
    await waitFor(() => expect(kept()).toBeNull());
  });
});

describe('push at sign-in, another account', () => {
  it('drops the subscription of somebody else at once, closes messages and removes the number', async () => {
    const device = installDevice({ subscription: fakeSubscription(OLD), shown: [shownMessage()] });
    push.listPushSubscriptions.mockResolvedValue([{ endpoint: 'someone-elses-other-device' }]);
    keptFor(1);
    const changed = vi.fn();
    const stop = onPushDeviceChange(changed);
    await start(2);

    await waitFor(() => expect(device.subscription.unsubscribe).toHaveBeenCalledOnce());
    device.shown.forEach((message) => expect(message.close).toHaveBeenCalledOnce());
    expect(kept()).toBeNull();
    expect(changed).toHaveBeenCalled();
    expect(push.removePushSubscription).not.toHaveBeenCalled();
    expect(device.registration.pushManager.subscribe).not.toHaveBeenCalled();
    expect(push.savePushSubscription).not.toHaveBeenCalled();
    stop();
  });

  it('removes the number of another account without any request when the device holds no subscription', async () => {
    resumableDevice();
    keptFor(1);
    await start(2);

    await waitFor(() => expect(kept()).toBeNull());
    expect(push.listPushSubscriptions).not.toHaveBeenCalled();
    expect(push.getNotificationPreferences).not.toHaveBeenCalled();
    expect(push.savePushSubscription).not.toHaveBeenCalled();
  });

  it('leaves the subscription alone when the list fails', async () => {
    const device = installDevice({ subscription: fakeSubscription(OLD), shown: [shownMessage()] });
    push.listPushSubscriptions.mockRejectedValue({ response: { status: 500 } });
    await start(2);

    await waitFor(() => expect(push.listPushSubscriptions).toHaveBeenCalled());
    await act(async () => {});
    expect(device.subscription.unsubscribe).not.toHaveBeenCalled();
    device.shown.forEach((message) => expect(message.close).not.toHaveBeenCalled());
  });

  it('keeps the subscription the account lists for this device', async () => {
    const device = installDevice({ subscription: fakeSubscription(OLD) });
    push.listPushSubscriptions.mockResolvedValue([{ endpoint: OLD }]);
    await start(2);

    await waitFor(() => expect(push.listPushSubscriptions).toHaveBeenCalled());
    await act(async () => {});
    expect(device.subscription.unsubscribe).not.toHaveBeenCalled();
    expect(push.listPushSubscriptions).toHaveBeenCalledWith(QUIET);
  });
});

describe('push at sign-in, edge cases of the same account', () => {
  it('makes no request and keeps the number when there is no service worker', async () => {
    installDevice({ serviceWorker: false });
    keptFor(1);
    await start(1);
    await act(async () => {});

    expect(push.getNotificationPreferences).not.toHaveBeenCalled();
    expect(push.getVapidPublicKey).not.toHaveBeenCalled();
    expect(push.listPushSubscriptions).not.toHaveBeenCalled();
    expect(push.savePushSubscription).not.toHaveBeenCalled();
    expect(kept()).toBe('1');
  });

  it('forgets the number when push is switched off on a device without a subscription', async () => {
    vi.stubGlobal('navigator', {
      serviceWorker: { ready: Promise.resolve({ pushManager: { getSubscription: vi.fn().mockResolvedValue(null) } }) },
    });
    keptFor(1);
    await disablePushOnDevice();

    expect(kept()).toBeNull();
    expect(push.removePushSubscription).not.toHaveBeenCalled();
  });

  it('closes the messages of the old subscription after a 409 and saves quietly both times', async () => {
    const device = resumableDevice({ shown: [shownMessage(), shownMessage()] });
    const old = fakeSubscription(OLD);
    device.registration.pushManager.subscribe
      .mockResolvedValueOnce(old)
      .mockResolvedValueOnce(fakeSubscription(NEW));
    push.savePushSubscription.mockRejectedValueOnce({ response: { status: 409 } }).mockResolvedValueOnce({});
    keptFor(1);
    await start(1);

    await waitFor(() => expect(push.savePushSubscription).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(kept()).toBeNull());
    expect(old.unsubscribe).toHaveBeenCalledOnce();
    device.shown.forEach((message) => expect(message.close).toHaveBeenCalledOnce());
    expect(push.savePushSubscription).toHaveBeenNthCalledWith(1, { endpoint: OLD }, 'Test Browser', QUIET);
    expect(push.savePushSubscription).toHaveBeenNthCalledWith(2, { endpoint: NEW }, 'Test Browser', QUIET);
  });

  it('keeps the number and does not unsubscribe or retry when the save fails with a 500', async () => {
    const device = resumableDevice();
    const created = fakeSubscription(NEW);
    device.registration.pushManager.subscribe.mockResolvedValue(created);
    push.savePushSubscription.mockRejectedValue({ response: { status: 500 } });
    keptFor(1);
    await start(1);

    await waitFor(() => expect(push.savePushSubscription).toHaveBeenCalledOnce());
    await act(async () => {});
    expect(created.unsubscribe).not.toHaveBeenCalled();
    expect(device.registration.pushManager.subscribe).toHaveBeenCalledOnce();
    expect(kept()).toBe('1');
  });
});

describe('a resume that is overtaken while the browser subscribes', () => {
  async function overtaken(overtake) {
    const device = resumableDevice();
    const subscribing = deferred();
    device.registration.pushManager.subscribe.mockReturnValue(subscribing.promise);
    keptFor(1);
    const changed = vi.fn();
    const stop = onPushDeviceChange(changed);
    await start(1);
    await waitFor(() => expect(device.registration.pushManager.subscribe).toHaveBeenCalledOnce());

    await act(async () => { overtake(); });
    await act(async () => { subscribing.resolve(fakeSubscription(NEW)); });
    await act(async () => {});
    stop();
    return changed;
  }

  it('saves nothing for the next person who signs in, and touches neither number nor event', async () => {
    const changed = await overtaken(() => auth.login({ id: 2 }));

    expect(push.savePushSubscription).not.toHaveBeenCalled();
    expect(changed).not.toHaveBeenCalled();
    expect(kept()).toBeNull();
  });

  it('does not subscribe again after a 409 once the run is overtaken', async () => {
    const device = resumableDevice();
    const old = fakeSubscription(OLD);
    const dropping = deferred();
    old.unsubscribe.mockReturnValue(dropping.promise);
    device.registration.pushManager.subscribe.mockResolvedValue(old);
    push.savePushSubscription.mockRejectedValueOnce({ response: { status: 409 } });
    keptFor(1);
    await start(1);
    await waitFor(() => expect(old.unsubscribe).toHaveBeenCalledOnce());

    await act(async () => { localStorage.removeItem(PUSH_RESUME_KEY); });
    await act(async () => { dropping.resolve(true); });
    await act(async () => {});

    expect(device.registration.pushManager.subscribe).toHaveBeenCalledOnce();
    expect(push.savePushSubscription).toHaveBeenCalledOnce();
  });

  it('saves nothing when another window removed the number', async () => {
    const changed = await overtaken(() => localStorage.removeItem(PUSH_RESUME_KEY));

    expect(push.savePushSubscription).not.toHaveBeenCalled();
    expect(changed).not.toHaveBeenCalled();
  });

});

describe('push and a session that only expired', () => {
  it('changes nothing at the start with no session, and nothing without a sign-out', async () => {
    const device = installDevice({ subscription: fakeSubscription(OLD), shown: [shownMessage()] });
    keptFor(1);
    authApi.fetchCurrentUser.mockRejectedValue({ response: { status: 401, data: { code: 'not_authenticated' } } });
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(auth.loading).toBe(false));
    await act(async () => {});

    expect(screen.getByTestId('user').textContent).toBe('');
    expect(device.subscription.unsubscribe).not.toHaveBeenCalled();
    expect(push.listPushSubscriptions).not.toHaveBeenCalled();
    expect(push.removePushSubscription).not.toHaveBeenCalled();
    device.shown.forEach((message) => expect(message.close).not.toHaveBeenCalled());
    expect(kept()).toBe('1');
  });
});

describe('signing out and in again at once', () => {
  // The sign-out is still looking for the registration when the next sign-in happens; all its steps are late.
  async function outAndIn(nextUser, listForNextUser) {
    const device = installDevice({ subscription: fakeSubscription(OLD), shown: [shownMessage()] });
    push.listPushSubscriptions.mockResolvedValue([{ endpoint: OLD }]);
    await start(1);
    await act(async () => {});
    let release;
    device.getRegistration.mockReturnValueOnce(new Promise((resolve) => { release = resolve; }));
    if (listForNextUser) push.listPushSubscriptions.mockResolvedValueOnce(listForNextUser);

    let loggingOut;
    await act(async () => { loggingOut = auth.logout(); });
    await act(async () => { auth.login(nextUser); });
    await act(async () => { release(device.registration); await loggingOut; });
    return device;
  }

  it('does not let a late step of the sign-out end the push of the same person signing in again', async () => {
    const device = await outAndIn({ id: 1 });

    expect(device.subscription.unsubscribe).not.toHaveBeenCalled();
    expect(push.removePushSubscription).not.toHaveBeenCalled();
    expect(kept()).toBeNull();
  });

  it('does not let a late step of the sign-out keep a number or remove a device when another person signs in', async () => {
    const device = await outAndIn({ id: 2 }, []);

    expect(push.removePushSubscription).not.toHaveBeenCalled();
    expect(kept()).toBeNull();
    // The new sign-in itself drops the subscription of the earlier person, exactly once.
    await waitFor(() => expect(device.subscription.unsubscribe).toHaveBeenCalledOnce());
  });
});
