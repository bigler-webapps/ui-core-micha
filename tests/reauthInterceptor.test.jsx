// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';

vi.mock('../src/offline/data/sessionHook', async (importOriginal) => ({
  ...(await importOriginal()),
  reportOfflineAccountEnded: vi.fn(() => Promise.resolve()),
}));

import { confirmAccountDeletionWithPasskey } from '../src/account/accountDeletionApi';
import apiClient from '../src/auth/apiClient';
import { USERS_BASE } from '../src/auth/authConfig';
import { ReauthModal } from '../src/auth/ReauthModal';
import { confirmAppCode, confirmMailCode, confirmWithPassword, requestMailCode } from '../src/auth/reauthApi';
import { confirmBeforeLeaving } from '../src/auth/reauthCheck';
import { reportOfflineAccountEnded } from '../src/offline/data/sessionHook';
import { USER, makeAccountI18n, renderAccount } from './myAccountTestUtils';
import { askToConfirm, closeDialog, installServer, PASSWORD_FLOW, removeServer } from './reauthTestUtils';

const CHANGE = '/api/change/';
const CHECK = `${USERS_BASE}/reauthentication/`;
const PASSKEY_URL = '/api/auth/browser/v1/auth/webauthn/reauthenticate';

const signedOut = () => ({ status: 401, data: { code: 'not_authenticated', data: { flows: [] } } });
const namedWay = () => ({ status: 401, data: { code: 'not_authenticated', data: { flows: [PASSWORD_FLOW] } } });

let i18n;
let server;
let assign;
let originalLocation;

beforeAll(async () => {
  i18n = await makeAccountI18n('en');
});

beforeEach(() => {
  server = installServer();
  vi.mocked(reportOfflineAccountEnded).mockClear();
  assign = vi.fn();
  originalLocation = window.location;
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...originalLocation, pathname: '/account', assign },
  });
});

afterEach(() => {
  closeDialog();
  cleanup();
  removeServer();
  Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
});

const mount = () => renderAccount(<ReauthModal accountEmail={USER.email} />, { i18n });
const cancelDialog = async () => {
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
};

describe('the interceptor and not_authenticated', () => {
  it('treats the code with an empty list of ways as a signed-out session: no dialog, redirect, offline report', async () => {
    server.handler = signedOut;
    mount();

    await expect(apiClient.post(CHANGE, {})).rejects.toMatchObject({ response: { status: 401 } });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(assign).toHaveBeenCalledWith('/login');
    expect(reportOfflineAccountEnded).toHaveBeenCalledTimes(1);
  });

  it('opens the dialog when a way is named, with no redirect and no offline report', async () => {
    server.handler = namedWay;
    mount();

    const outcome = apiClient.post(CHANGE, {}).then(() => null, (error) => error);
    await cancelDialog();
    const error = await outcome;

    expect(error.reauthCancelled).toBe(true);
    expect(assign).not.toHaveBeenCalled();
    expect(reportOfflineAccountEnded).not.toHaveBeenCalled();
  });

  it('opens no dialog for a request that opted out with skipReauth', async () => {
    server.handler = () => askToConfirm(PASSWORD_FLOW);
    mount();

    await expect(apiClient.post(CHANGE, {}, { skipReauth: true })).rejects.toMatchObject({ response: { status: 401 } });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(server.calls).toHaveLength(1);
  });
});

describe('confirming before the page leaves', () => {
  it('asks with skipReauth and skipAuthRedirect', async () => {
    let seen;
    server.handler = (call, config) => {
      seen = config;
      return { status: 204 };
    };
    mount();

    await expect(confirmBeforeLeaving()).resolves.toBe(true);
    expect(server.calls[0].url).toBe(CHECK);
    expect(seen.skipReauth).toBe(true);
    expect(seen.skipAuthRedirect).toBe(true);
  });

  it('lets the page go on for a signed-out session, without a dialog', async () => {
    server.handler = signedOut;
    mount();

    await expect(confirmBeforeLeaving()).resolves.toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(assign).not.toHaveBeenCalled();
  });

  it('shows the dialog when a way is named, and stops the page when the person cancels', async () => {
    server.handler = namedWay;
    mount();

    const outcome = confirmBeforeLeaving();
    await cancelDialog();
    await expect(outcome).resolves.toBe(false);
  });
});

describe('the calls of the dialog', () => {
  it('all carry skipReauth and never open the dialog themselves', async () => {
    const configs = [];
    server.handler = (call, config) => {
      configs.push(config);
      return askToConfirm(PASSWORD_FLOW);
    };
    mount();

    const calls = [
      () => confirmWithPassword('secret'),
      () => requestMailCode('lina.exempel@example.org'),
      () => confirmMailCode('123456'),
      () => confirmAppCode('123456'),
    ];
    for (const call of calls) {
      await expect(call()).rejects.toMatchObject({ status: 401 });
    }
    expect(configs).toHaveLength(calls.length);
    expect(configs.every((config) => config.skipReauth === true)).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('carry skipReauth on both requests of the passkey', async () => {
    const configs = [];
    server.handler = (call, config) => {
      configs.push({ method: call.method, config });
      return call.method === 'get' ? { data: { data: { request_options: { publicKey: {} } } } } : {};
    };
    const credential = {
      id: 'key', type: 'public-key', rawId: new ArrayBuffer(1), response: { clientDataJSON: new ArrayBuffer(1) },
    };
    window.PublicKeyCredential = { parseRequestOptionsFromJSON: (options) => options };
    Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => credential } });
    mount();

    try {
      await confirmAccountDeletionWithPasskey();
    } finally {
      delete window.PublicKeyCredential;
      delete navigator.credentials;
    }
    expect(server.calls.map((call) => call.url)).toEqual([PASSKEY_URL, PASSKEY_URL]);
    expect(configs.map((entry) => entry.method)).toEqual(['get', 'post']);
    expect(configs.every((entry) => entry.config.skipReauth === true)).toBe(true);
  });
});
