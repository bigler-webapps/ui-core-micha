// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';

import { AccountPasswordSettings } from '../src/account/AccountPasswordSettings';
import apiClient from '../src/auth/apiClient';
import { ReauthModal } from '../src/auth/ReauthModal';
import { authTranslations } from '../src/i18n/authTranslations';
import { resolveErrorText } from '../src/utils/resolveErrorText';
import { USER, makeAccountI18n, renderAccount } from './myAccountTestUtils';
import { askToConfirm, closeDialog, installServer, PASSWORD_FLOW, removeServer } from './reauthTestUtils';

const text = (key) => authTranslations[key].en;
const PASSWORD_URL = '/api/auth/browser/v1/auth/reauthenticate';
const CHANGE = '/api/change/';

let i18n;
let server;
let confirmed;

beforeAll(async () => {
  i18n = await makeAccountI18n('en');
});

beforeEach(() => {
  confirmed = false;
  server = installServer();
  // The server asks to confirm again until the password was given.
  server.handler = (call) => {
    if (call.url === PASSWORD_URL) {
      confirmed = true;
      return {};
    }
    return confirmed ? { data: { done: true } } : askToConfirm(PASSWORD_FLOW);
  };
});

afterEach(() => {
  closeDialog();
  cleanup();
  removeServer();
});

const dialog = () => screen.getByRole('dialog');
const confirmWithPassword = async () => {
  await screen.findByRole('dialog');
  fireEvent.change(within(dialog()).getByLabelText('Password'), { target: { value: 'my-secret' } });
  fireEvent.click(within(dialog()).getByRole('button', { name: text('Auth.REAUTH_CONTINUE') }));
};
const sentTo = (url) => server.calls.filter((call) => call.url === url);

describe('repeating the request after confirming', () => {
  it('carries the change out once, with the same content, without a further step', async () => {
    renderAccount(<ReauthModal accountEmail={USER.email} />, { i18n });
    const result = apiClient.post(CHANGE, { name: 'Lina', nested: { list: [1, 2] } });

    await confirmWithPassword();
    expect((await result).data).toEqual({ done: true });
    const attempts = sentTo(CHANGE);
    expect(attempts).toHaveLength(2);
    expect(attempts[1].body).toEqual(attempts[0].body);
    expect(attempts[1].body).toEqual({ name: 'Lina', nested: { list: [1, 2] } });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('shows an ordinary error and no second dialog when the server refuses again', async () => {
    server.handler = (call) => (call.url === PASSWORD_URL ? {} : askToConfirm(PASSWORD_FLOW));
    renderAccount(<ReauthModal accountEmail={USER.email} />, { i18n });
    const result = apiClient.post(CHANGE, { a: 1 });
    const outcome = result.then(() => null, (error) => error);

    await confirmWithPassword();
    const error = await outcome;
    expect(error.response.status).toBe(401);
    expect(error.reauthCancelled).toBeUndefined();
    expect(sentTo(CHANGE)).toHaveLength(2);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('changes nothing when the person cancels, and the error says nothing', async () => {
    renderAccount(<ReauthModal accountEmail={USER.email} />, { i18n });
    const outcome = apiClient.post(CHANGE, { a: 1 }).then(() => null, (error) => error);

    await screen.findByRole('dialog');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }));
    const error = await outcome;

    expect(error.reauthCancelled).toBe(true);
    expect(sentTo(CHANGE)).toHaveLength(1);
    expect(sentTo(PASSWORD_URL)).toHaveLength(0);
    expect(resolveErrorText(i18n, error, 'Auth.GENERIC_ERROR')).toBe('');
  });

  it('shares one dialog between requests that need a confirmation at the same time', async () => {
    renderAccount(<ReauthModal accountEmail={USER.email} />, { i18n });
    const first = apiClient.post(CHANGE, { n: 1 });
    const second = apiClient.post('/api/other/', { n: 2 });

    // Counted while both requests wait: after confirming the dialog is gone and any count would pass.
    await screen.findByRole('dialog');
    await waitFor(() => expect(sentTo('/api/other/')).toHaveLength(1));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);

    await confirmWithPassword();
    await Promise.all([first, second]);
    expect(sentTo(PASSWORD_URL)).toHaveLength(1);
    expect(sentTo(CHANGE)).toHaveLength(2);
    expect(sentTo('/api/other/')).toHaveLength(2);
  });
});

describe('a signed-out session', () => {
  it('leads to the sign-in page and opens no dialog', async () => {
    const assign = vi.fn();
    const location = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...location, pathname: '/account', assign },
    });
    server.handler = () => ({ status: 401, data: { code: 'not_authenticated', data: { flows: [{ id: 'login' }] } } });
    try {
      renderAccount(<ReauthModal accountEmail={USER.email} />, { i18n });
      await expect(apiClient.post(CHANGE, {})).rejects.toMatchObject({ response: { status: 401 } });

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(assign).toHaveBeenCalledWith('/login');
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: location });
    }
  });
});

describe('a first password that was typed', () => {
  it('is kept when the person cancels, with no message', async () => {
    renderAccount(
      <>
        <AccountPasswordSettings />
        <ReauthModal accountEmail={USER.email} />
      </>,
      { i18n, user: { ...USER, has_password: false } },
    );
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'first-secret-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByRole('dialog');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    expect(screen.getByLabelText('New password').value).toBe('first-secret-1');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(false);
    expect(server.calls.filter((call) => call.url.endsWith('/account/password/change'))).toHaveLength(1);
  });

  it('is saved once after confirming', async () => {
    renderAccount(
      <>
        <AccountPasswordSettings />
        <ReauthModal accountEmail={USER.email} />
      </>,
      { i18n, user: { ...USER, has_password: false } },
    );
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'first-secret-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await confirmWithPassword();
    expect(await screen.findByText(text('MyAccount.PASSWORD_SAVED'))).toBeTruthy();
    const saves = server.calls.filter((call) => call.url.endsWith('/account/password/change'));
    expect(saves).toHaveLength(2);
    expect(saves[1].body).toEqual({ new_password: 'first-secret-1' });
  });
});
