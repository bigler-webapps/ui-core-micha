// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';

vi.mock('../src/utils/authService', () => ({ startSocialLogin: vi.fn(() => Promise.resolve()) }));

import { ReauthModal } from '../src/auth/ReauthModal';
import { SecurityComponent } from '../src/components/SecurityComponent';
import { startSocialLogin } from '../src/utils/authService';
import { normaliseApiError } from '../src/utils/auth-errors';
import { AUTH_METHODS, USER, makeAccountI18n, renderAccount } from './myAccountTestUtils';
import { askToConfirm, closeDialog, installServer, PASSWORD_FLOW, removeServer } from './reauthTestUtils';

const PASSWORD_URL = '/api/auth/browser/v1/auth/reauthenticate';
const METHODS = { ...AUTH_METHODS, passkeys_manage: false, mfa_enabled: false };

let i18n;
let server;
let confirmed;

beforeAll(async () => {
  i18n = await makeAccountI18n('en');
});

beforeEach(() => {
  confirmed = false;
  vi.mocked(startSocialLogin).mockClear();
  server = installServer();
  // Every other request asks to confirm again until the password was given.
  server.handler = (call) => {
    if (call.url === PASSWORD_URL) {
      confirmed = true;
      return {};
    }
    return confirmed ? { status: 204 } : askToConfirm(PASSWORD_FLOW);
  };
});

afterEach(() => {
  closeDialog();
  cleanup();
  removeServer();
});

const mount = () => renderAccount(
  <>
    <SecurityComponent />
    <ReauthModal accountEmail={USER.email} />
  </>,
  { i18n, authMethods: METHODS },
);
const typeIntoForm = () => {
  fireEvent.change(screen.getByLabelText(/^Current password/), { target: { value: 'current-secret' } });
  fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: 'correct-horse-1' } });
};

describe('connecting an account on the security tab', () => {
  it('asks to confirm first and leaves the page only afterwards', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: /Google/ }));

    const dialog = await screen.findByRole('dialog');
    expect(startSocialLogin).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByLabelText('Password'), { target: { value: 'my-secret' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(startSocialLogin).toHaveBeenCalledTimes(1));
    expect(startSocialLogin).toHaveBeenCalledWith('google', expect.objectContaining({ process: 'connect' }));
  });

  const cancelTheDialog = async () => {
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  };

  it('stays on the page after a cancelled confirmation before connecting', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: /Google/ }));
    await cancelTheDialog();

    expect(startSocialLogin).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps the typed passwords and shows no message after a cancelled password change', async () => {
    mount();
    typeIntoForm();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('Auth.CHANGE_PASSWORD_BUTTON') }));
    await cancelTheDialog();

    expect(screen.getByLabelText(/^Current password/).value).toBe('current-secret');
    expect(screen.getByLabelText(/^New password/).value).toBe('correct-horse-1');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(i18n.t('Auth.RESET_PASSWORD_SUCCESS'))).toBeNull();
  });
});

describe('normaliseApiError', () => {
  it('keeps reauthCancelled', () => {
    const cancelled = Object.assign(new Error('cancelled'), { reauthCancelled: true });
    expect(normaliseApiError(cancelled).reauthCancelled).toBe(true);
    expect(normaliseApiError(new Error('other')).reauthCancelled).toBe(false);
  });
});
