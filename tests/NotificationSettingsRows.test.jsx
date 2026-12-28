// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({
  getNotificationPreferences: vi.fn(),
  getNotificationChannelMatrix: vi.fn(),
  patchNotificationChannelChoice: vi.fn(),
  getVapidPublicKey: vi.fn(),
  listPushSubscriptions: vi.fn(),
  patchNotificationPreferences: vi.fn(),
  removePushSubscription: vi.fn(),
  savePushSubscription: vi.fn(),
  setNotificationCategorySubscription: vi.fn(),
  urlBase64ToUint8Array: vi.fn(),
}));
vi.mock('../src/notifications/api', () => api);
const stableT = (key) => key;
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: stableT }) }));

import { NotificationSettings } from '../src/notifications/NotificationSettings';
import { notifyPushDeviceChange } from '../src/notifications/pushDevice';

const groups = [
  { rows: [
    { type: 'switch', category: 'important', channel: 'email', label: 'Important by email', help: 'Help text' },
    { type: 'push', label: 'Push here' },
  ] },
  { title: 'Chat', rows: [{ type: 'select', category: 'messaging', label: 'Chat' }] },
];
const pair = (category, channel, on = false) => ({
  category, channel, label: `${category} ${channel}`, choice: 'inherit', effective_enabled: on,
});
let server;

function environment({ subscription = null, permission = 'default', answer = 'granted' } = {}) {
  const registration = { pushManager: {
    getSubscription: vi.fn().mockResolvedValue(subscription),
    subscribe: vi.fn().mockResolvedValue({ toJSON: () => ({ endpoint: 'e' }) }),
  } };
  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve(registration) }, userAgent: 'Test' });
  Object.defineProperty(window, 'PushManager', { value: class {}, configurable: true });
  vi.stubGlobal('Notification', { permission, requestPermission: vi.fn().mockResolvedValue(answer) });
  return registration;
}

const pushGroups = [{ rows: [
  { type: 'switch', category: 'messaging', channel: 'push', label: 'Chat push' },
  { type: 'push', label: 'Push here' },
] }];

async function open(shown = groups) {
  render(<NotificationSettings groups={shown} />);
  await screen.findAllByRole('switch');
  await act(async () => {});
}
const control = (name) => screen.getByRole('switch', { name });
const chat = () => screen.getByRole('combobox', { name: 'Chat' });
// The hint appears only once the device check has answered that push is off here.
const pushOffSettled = () => screen.findByText('NotificationSettings.PUSH_OFF_HINT');
const pushOn = () => waitFor(() => expect(control('Push here').checked).toBe(true));
function subscribedEnvironment(subscription = { endpoint: 'e' }) {
  api.getNotificationPreferences.mockResolvedValue({ push_opt_in: true });
  return environment({ subscription, permission: 'granted' });
}

beforeEach(() => {
  vi.resetAllMocks();
  api.urlBase64ToUint8Array.mockReturnValue(new Uint8Array([1]));
  api.listPushSubscriptions.mockResolvedValue([{ endpoint: 'e' }]);
  server = [pair('important', 'email'), pair('messaging', 'push'), pair('messaging', 'email')];
  api.getNotificationChannelMatrix.mockImplementation(async () => ({ results: server.map((row) => ({ ...row })) }));
  api.patchNotificationChannelChoice.mockImplementation(async (category, channel, choice) => {
    const updated = { ...pair(category, channel, choice === 'enabled'), choice };
    server = server.map((row) => (row.category === category && row.channel === channel ? updated : row));
    return updated;
  });
  api.getNotificationPreferences.mockResolvedValue({ push_opt_in: false });
  api.patchNotificationPreferences.mockImplementation(async (patch) => ({ push_opt_in: true, ...patch }));
  api.getVapidPublicKey.mockResolvedValue('AQ');
  environment();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('short notification settings', () => {
  it('reads the device again on a change without a click, and an older slow read does not win', async () => {
    let answerFirst;
    api.getNotificationPreferences.mockResolvedValue({ push_opt_in: true });
    const registration = environment({ subscription: { endpoint: 'e' }, permission: 'granted' });
    registration.pushManager.getSubscription.mockImplementationOnce(() => new Promise((resolve) => { answerFirst = resolve; }));

    await open(pushGroups);
    await act(async () => { notifyPushDeviceChange(); });
    await pushOn();
    await act(async () => { answerFirst(null); });

    expect(control('Push here').checked).toBe(true);
  });

  it('shows only the named rows, with the effective state, and stores an own choice', async () => {
    server[0].effective_enabled = true;
    await open();
    expect(screen.queryByText('NotificationSettings.TITLE')).toBeNull();
    expect(screen.queryByText('important email')).toBeNull();
    const toggle = control('Important by email');
    expect(toggle.checked).toBe(true);
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle.checked).toBe(false));
    expect(api.patchNotificationChannelChoice).toHaveBeenCalledWith('important', 'email', 'disabled');
    expect(screen.getByText('NotificationSettings.SAVED')).toBeTruthy();
  });

  it('is unusable while storing and returns to the former state on failure', async () => {
    let reject;
    api.patchNotificationChannelChoice.mockReturnValue(new Promise((resolve, fail) => { reject = fail; }));
    await open();
    const toggle = control('Important by email');
    toggle.focus();
    fireEvent.click(toggle);
    fireEvent.click(toggle);
    expect(api.patchNotificationChannelChoice).toHaveBeenCalledOnce();
    expect(toggle.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(toggle);
    expect(toggle.checked).toBe(false);
    await act(async () => { reject(new Error()); });
    expect(toggle.checked).toBe(false);
    expect(screen.getByText('NotificationSettings.SAVE_ERROR')).toBeTruthy();
  });

  it('keeps a newer change when an older reload answers late', async () => {
    let resolveOld;
    await open();
    // The push enable triggers a matrix reload that stays open.
    api.getNotificationChannelMatrix.mockReturnValueOnce(new Promise((resolve) => { resolveOld = resolve; }));
    const stale = server.map((row) => ({ ...row }));
    fireEvent.click(control('Push here'));
    await waitFor(() => expect(api.getNotificationChannelMatrix).toHaveBeenCalledTimes(2));
    fireEvent.click(control('Important by email'));
    await waitFor(() => expect(control('Important by email').checked).toBe(true));
    await act(async () => { resolveOld({ results: stale }); });
    expect(control('Important by email').checked).toBe(true);
  });

  it('offers the four values of the selection and stores both pairs', async () => {
    await open();
    expect([...chat().options].map((option) => option.value)).toEqual(['app', 'push', 'email', 'both']);
    for (const [value, push, email] of [['push', 'enabled', 'disabled'], ['email', 'disabled', 'enabled'], ['both', 'enabled', 'enabled'], ['app', 'disabled', 'disabled']]) {
      api.patchNotificationChannelChoice.mockClear();
      fireEvent.change(chat(), { target: { value } });
      await waitFor(() => expect(chat().value).toBe(value));
      expect(api.patchNotificationChannelChoice.mock.calls).toEqual([['messaging', 'push', push], ['messaging', 'email', email]]);
    }
  });

  it('puts the first pair back when the second cannot be stored', async () => {
    const store = api.patchNotificationChannelChoice.getMockImplementation();
    api.patchNotificationChannelChoice.mockImplementation(async (category, channel, choice) => {
      if (channel === 'email') throw new Error();
      return store(category, channel, choice);
    });
    await open();
    fireEvent.change(chat(), { target: { value: 'both' } });
    expect(await screen.findByText('NotificationSettings.SAVE_ERROR')).toBeTruthy();
    expect(api.patchNotificationChannelChoice).toHaveBeenLastCalledWith('messaging', 'push', 'inherit');
    await waitFor(() => expect(chat().getAttribute('aria-disabled')).toBeNull());
    expect(chat().value).toBe('app');
  });

  it('switches push on, then offers the content choice', async () => {
    server[1].effective_enabled = true;
    await open();
    await pushOffSettled();
    expect(control('Push here').checked).toBe(false);
    expect(screen.queryByRole('switch', { name: 'NotificationSettings.PUSH_PREVIEW_LABEL' })).toBeNull();
    fireEvent.click(control('Push here'));
    await waitFor(() => expect(control('Push here').checked).toBe(true));
    const preview = control('NotificationSettings.PUSH_PREVIEW_LABEL');
    fireEvent.click(preview);
    await waitFor(() => expect(preview.checked).toBe(false));
    expect(api.patchNotificationPreferences).toHaveBeenLastCalledWith({ push_preview_opt_in: false });
  });

  it('shows push off without the account opt-in even with a device subscription', async () => {
    environment({ subscription: { endpoint: 'e' } });
    server[1].effective_enabled = true;
    await open();
    await pushOffSettled();
    expect(control('Push here').checked).toBe(false);
  });

  it('shows push on only when the account lists the subscription of this device', async () => {
    subscribedEnvironment();
    server[1].effective_enabled = true;
    await open();
    await pushOn();
    cleanup();
    api.listPushSubscriptions.mockResolvedValue([{ endpoint: 'other-device' }]);
    await open();
    await pushOffSettled();
    expect(control('Push here').checked).toBe(false);
  });

  it('does not claim push on when the subscriptions cannot be loaded', async () => {
    subscribedEnvironment();
    server[1].effective_enabled = true;
    api.listPushSubscriptions.mockRejectedValue(new Error());
    await open();
    await pushOffSettled();
    expect(control('Push here').checked).toBe(false);
  });

  it('says how to allow push when the browser blocks it', async () => {
    environment({ subscription: { endpoint: 'e' }, permission: 'denied' });
    api.getNotificationPreferences.mockResolvedValue({ push_opt_in: true });
    server[1].effective_enabled = true;
    await open();
    expect(await pushOffSettled()).toBeTruthy();
    expect(control('Push here').checked).toBe(false);
    expect(control('Push here').getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText('NotificationSettings.PUSH_BLOCKED')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'NotificationSettings.PUSH_TURN_ON' })).toBeNull();
  });

  it('shows the hint for an iPhone without installed app', async () => {
    vi.stubGlobal('navigator', { userAgent: 'iPhone' });
    delete window.PushManager;
    await open();
    expect(screen.getByText('NotificationSettings.IOS_HINT')).toBeTruthy();
    expect(control('Push here').getAttribute('aria-disabled')).toBe('true');
  });

  it('stays off when the device belongs to another account', async () => {
    api.getNotificationPreferences.mockResolvedValue({ push_opt_in: true });
    api.savePushSubscription.mockRejectedValue({ response: { status: 409 } });
    await open();
    fireEvent.click(control('Push here'));
    expect(await screen.findByText('NotificationSettings.PUSH_CONFLICT')).toBeTruthy();
    expect(control('Push here').checked).toBe(false);
    expect(api.patchNotificationPreferences).not.toHaveBeenCalled();
  });

  it('shows the conflict message when the save is refused with a 409 twice', async () => {
    api.getNotificationPreferences.mockResolvedValue({ push_opt_in: true });
    const registration = environment();
    const first = { toJSON: () => ({ endpoint: 'first' }), unsubscribe: vi.fn().mockResolvedValue(true) };
    registration.pushManager.subscribe
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce({ toJSON: () => ({ endpoint: 'second' }), unsubscribe: vi.fn().mockResolvedValue(true) });
    api.savePushSubscription.mockRejectedValue({ response: { status: 409 } });
    await open();
    fireEvent.click(control('Push here'));

    expect(await screen.findByText('NotificationSettings.PUSH_CONFLICT')).toBeTruthy();
    expect(api.savePushSubscription).toHaveBeenCalledTimes(2);
    expect(first.unsubscribe).toHaveBeenCalledOnce();
    expect(control('Push here').checked).toBe(false);
    expect(api.patchNotificationPreferences).not.toHaveBeenCalled();
  });

  it('drops the old subscription after a 409 and switches on with a new one', async () => {
    api.getNotificationPreferences.mockResolvedValue({ push_opt_in: true });
    api.patchNotificationPreferences.mockResolvedValue({ push_opt_in: true });
    const registration = environment();
    const old = { toJSON: () => ({ endpoint: 'old' }), unsubscribe: vi.fn().mockResolvedValue(true) };
    registration.pushManager.subscribe
      .mockResolvedValueOnce(old)
      .mockResolvedValueOnce({ toJSON: () => ({ endpoint: 'new' }) });
    api.savePushSubscription.mockRejectedValueOnce({ response: { status: 409 } }).mockResolvedValueOnce({});
    await open();
    fireEvent.click(control('Push here'));
    await waitFor(() => expect(control('Push here').checked).toBe(true));
    expect(old.unsubscribe).toHaveBeenCalledOnce();
    expect(api.savePushSubscription).toHaveBeenLastCalledWith({ endpoint: 'new' }, 'Test');
    expect(screen.queryByText('NotificationSettings.PUSH_CONFLICT')).toBeNull();
  });

  it('hints that push is off for a push value and switches it on, keeping the focus', async () => {
    server[1].effective_enabled = true;
    await open();
    expect(chat().value).toBe('push');
    const button = await screen.findByRole('button', { name: 'NotificationSettings.PUSH_TURN_ON' });
    button.focus();
    fireEvent.click(button);
    await waitFor(() => expect(control('Push here').checked).toBe(true));
    expect(screen.queryByText('NotificationSettings.PUSH_OFF_HINT')).toBeNull();
    expect(document.activeElement).toBe(chat());
  });

  it('offers a retry when the choices cannot be loaded', async () => {
    api.getNotificationChannelMatrix.mockRejectedValueOnce(new Error());
    render(<NotificationSettings groups={groups} />);
    fireEvent.click(await screen.findByRole('button', { name: 'NotificationSettings.RETRY' }));
    expect(await screen.findByRole('switch', { name: 'Important by email' })).toBeTruthy();
  });

  it('switches push on from a push-channel switch without storing a choice', async () => {
    server[1].effective_enabled = true;
    await open(pushGroups);
    await pushOffSettled();
    expect(control('Chat push').checked).toBe(false);
    fireEvent.click(control('Chat push'));
    await waitFor(() => expect(control('Chat push').checked).toBe(true));
    expect(api.savePushSubscription).toHaveBeenCalledOnce();
    expect(api.patchNotificationChannelChoice).not.toHaveBeenCalled();
  });

  it.each([
    ['blocked', () => environment({ permission: 'denied' })],
    ['not supported', () => { vi.stubGlobal('navigator', { userAgent: 'Test' }); delete window.PushManager; }],
  ])('makes a push-channel switch unavailable when push is %s', async (_, arrange) => {
    arrange();
    server[1].effective_enabled = true;
    await open(pushGroups);
    await pushOffSettled();
    const toggle = control('Chat push');
    toggle.focus();
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-disabled')).toBe('true');
    expect(toggle.checked).toBe(false);
    expect(document.activeElement).toBe(toggle);
    expect(Notification.requestPermission).not.toHaveBeenCalled();
    expect(api.patchNotificationChannelChoice).not.toHaveBeenCalled();
  });

  it('stores the own choice of a push-channel switch while push is on', async () => {
    subscribedEnvironment();
    server[1].effective_enabled = true;
    await open(pushGroups);
    await waitFor(() => expect(control('Chat push').checked).toBe(true));
    fireEvent.click(control('Chat push'));
    await waitFor(() => expect(control('Chat push').checked).toBe(false));
    expect(api.patchNotificationChannelChoice).toHaveBeenCalledWith('messaging', 'push', 'disabled');
  });

  it('moves the focus to the switch after turning push on from its hint', async () => {
    server[1].effective_enabled = true;
    await open(pushGroups);
    const button = await screen.findByRole('button', { name: 'NotificationSettings.PUSH_TURN_ON' });
    button.focus();
    fireEvent.click(button);
    await waitFor(() => expect(document.activeElement).toBe(control('Chat push')));
    expect(control('Chat push').checked).toBe(true);
  });

  it('operates a switch row and the push row with the keyboard, keeping the focus', async () => {
    let storeChoice;
    let storeDevice;
    api.patchNotificationChannelChoice.mockReturnValue(new Promise((resolve) => { storeChoice = resolve; }));
    api.savePushSubscription.mockReturnValue(new Promise((resolve) => { storeDevice = resolve; }));
    const user = userEvent.setup();
    await open();

    await user.tab();
    const row = control('Important by email');
    expect(document.activeElement).toBe(row);
    await user.keyboard(' ');
    expect(api.patchNotificationChannelChoice).toHaveBeenCalledWith('important', 'email', 'enabled');
    expect(row.getAttribute('aria-disabled')).toBe('true');
    expect(row.checked).toBe(false);
    expect(document.activeElement).toBe(row);
    await act(async () => { storeChoice({ ...pair('important', 'email', true), choice: 'enabled' }); });
    expect(row.checked).toBe(true);

    await user.tab();
    const device = control('Push here');
    expect(document.activeElement).toBe(device);
    await user.keyboard(' ');
    await waitFor(() => expect(api.savePushSubscription).toHaveBeenCalledOnce());
    expect(device.getAttribute('aria-disabled')).toBe('true');
    expect(device.checked).toBe(false);
    expect(document.activeElement).toBe(device);
    await act(async () => { storeDevice({}); });
    await pushOn();
    expect(document.activeElement).toBe(device);
  });

  it('switches push off on this device', async () => {
    const subscription = { endpoint: 'e', unsubscribe: vi.fn().mockResolvedValue(true) };
    subscribedEnvironment(subscription);
    await open();
    await pushOn();
    fireEvent.click(control('Push here'));
    await waitFor(() => expect(control('Push here').checked).toBe(false));
    expect(subscription.unsubscribe).toHaveBeenCalledOnce();
    expect(api.removePushSubscription).toHaveBeenCalledWith({ endpoint: 'e' });
  });

  it('reads the device state again when switching push off fails', async () => {
    const subscription = { endpoint: 'e', unsubscribe: vi.fn().mockResolvedValue(true) };
    const registration = subscribedEnvironment(subscription);
    api.removePushSubscription.mockRejectedValue(new Error());
    await open();
    await pushOn();
    subscription.unsubscribe.mockImplementation(async () => {
      registration.pushManager.getSubscription.mockResolvedValue(null);
    });
    fireEvent.click(control('Push here'));
    expect(await screen.findByText('NotificationSettings.PUSH_ERROR')).toBeTruthy();
    expect(control('Push here').checked).toBe(false);
  });

  it.each([
    ['denied', 'NotificationSettings.PUSH_BLOCKED', 'NotificationSettings.PUSH_DENIED'],
    ['default', 'NotificationSettings.PUSH_DENIED', 'NotificationSettings.PUSH_BLOCKED'],
  ])('explains the permission answer %s', async (answer, shown, hidden) => {
    environment({ answer });
    await open();
    fireEvent.click(control('Push here'));
    expect(await screen.findByText(shown)).toBeTruthy();
    expect(screen.queryByText(hidden)).toBeNull();
    expect(control('Push here').checked).toBe(false);
  });

  it('leaves out the push row until the preferences can be loaded', async () => {
    api.getNotificationPreferences.mockRejectedValueOnce(new Error());
    await open();
    expect(screen.getByText('NotificationSettings.LOAD_ERROR')).toBeTruthy();
    expect(screen.queryByRole('switch', { name: 'Push here' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'NotificationSettings.RETRY' }));
    expect(await screen.findByRole('switch', { name: 'Push here' })).toBeTruthy();
    expect(screen.queryByText('NotificationSettings.LOAD_ERROR')).toBeNull();
  });

  it('leaves out a row the server does not offer and a group without rows', async () => {
    server = [pair('messaging', 'email')];
    await open();
    expect(screen.queryByRole('switch', { name: 'Important by email' })).toBeNull();
    expect(chat()).toBeTruthy();
    cleanup();
    server = [pair('important', 'email')];
    await open();
    expect(control('Important by email')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Chat' })).toBeNull();
  });
});
