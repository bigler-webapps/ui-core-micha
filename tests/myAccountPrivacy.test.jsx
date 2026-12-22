// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

vi.mock('../src/auth/authApi', () => ({
  fetchAuthenticators: vi.fn(),
  fetchConnectedAccounts: vi.fn(),
  fetchPasskeys: vi.fn(),
  updateUserProfile: vi.fn(),
}));
vi.mock('../src/utils/authService', () => ({ registerPasskey: vi.fn(), startSocialLogin: vi.fn() }));

import { AccountPrivacySettings } from '../src/account/AccountPrivacySettings';
import { MyAccountPage } from '../src/account/MyAccountPage';
import { usePrivacy } from '../src/privacy/PrivacyProvider';
import { makeAccountI18n, makePrivacyApi, queryRow, renderAccount, row } from './myAccountTestUtils';
import { makePrivacyManifest } from './privacyTestUtils';

// Only the settings rows are under test.
const NO_SIGN_IN = { password_change: false, social_login: false, mfa_enabled: false, passkeys_manage: false };

let i18n;

beforeAll(async () => {
  i18n = await makeAccountI18n('en');
});

beforeEach(() => vi.resetAllMocks());
afterEach(() => cleanup());

const openPage = (api) => renderAccount(<MyAccountPage />, {
  i18n,
  authMethods: NO_SIGN_IN,
  privacyApi: api,
  route: '/account?row=privacy',
});
const rowState = (state) => waitFor(() => expect(row('Privacy').textContent).toBe(`Privacy${state}`));
const necessary = () => screen.getByRole('radio', { name: 'Necessary functions only' });
const all = () => screen.getByRole('radio', { name: /^Allow all/ });

describe('privacy row states', () => {
  it.each([
    ['not chosen', {}, 'Not chosen', [false, false]],
    ['only necessary', { display: 'refused', visits: 'refused' }, 'Only necessary', [true, false]],
    ['all allowed', { display: 'granted', visits: 'granted' }, 'All allowed', [false, true]],
    ['partly allowed', { display: 'granted', visits: 'refused' }, 'Partly allowed', [false, false]],
    ['one refused, the other unset', { display: 'refused' }, 'Only necessary', [true, false]],
    ['one granted, the other unset', { display: 'granted' }, 'Partly allowed', [false, false]],
  ])('%s', async (_name, values, state, checked) => {
    openPage(makePrivacyApi(values));
    await rowState(state);
    expect([necessary().checked, all().checked]).toEqual(checked);
    expect(screen.getByText('Remember display, Measure visits')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Privacy statement' }).getAttribute('href')).toBe('/privacy/en/');
  });

  it('names what is allowed when it is partly', async () => {
    openPage(makePrivacyApi({ display: 'granted', visits: 'refused' }));
    await rowState('Partly allowed');
    expect(screen.getByText('Currently allowed: Remember display')).toBeTruthy();
  });
});

describe('saving a choice', () => {
  it('saves each of the two choices and shows the new state', async () => {
    const api = makePrivacyApi();
    openPage(api);
    await rowState('Not chosen');

    fireEvent.click(all());
    await rowState('All allowed');
    expect(api.saveChoices.mock.calls[0][0]).toMatchObject({
      channel: 'settings',
      choices: { display: 'granted', visits: 'granted' },
    });

    await waitFor(() => expect(necessary().disabled).toBe(false));
    fireEvent.click(necessary());
    await rowState('Only necessary');
    expect(api.saveChoices.mock.calls[1][0].choices).toEqual({ display: 'refused', visits: 'refused' });
  });

  it('says that a choice was not saved, claims none and saves it on retry', async () => {
    const api = makePrivacyApi();
    api.saveChoices.mockRejectedValueOnce({ response: { status: 503, data: { code: 'unavailable' } } });
    openPage(api);
    await rowState('Not chosen');

    fireEvent.click(all());
    await rowState('Not saved');
    expect(screen.getByRole('alert').textContent).toContain('Your choice could not be saved.');
    expect([necessary().checked, all().checked]).toEqual([false, false]);

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await rowState('All allowed');
  });
});

describe('arrow keys on the choice', () => {
  it.each(['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'])(
    'only move the focus and save nothing (%s)',
    async (key) => {
      const api = makePrivacyApi({ display: 'refused', visits: 'refused' });
      openPage(api);
      await rowState('Only necessary');

      necessary().focus();
      // `false`: the default action, which would select the other radio, is prevented.
      expect(fireEvent.keyDown(necessary(), { key })).toBe(false);
      expect(document.activeElement).toBe(all());
      expect(fireEvent.keyDown(all(), { key })).toBe(false);
      expect(document.activeElement).toBe(necessary());
      expect([necessary().checked, all().checked]).toEqual([true, false]);
      expect(api.saveChoices).not.toHaveBeenCalled();

      fireEvent.click(all());
      await rowState('All allowed');
      expect(api.saveChoices).toHaveBeenCalledTimes(1);
    },
  );
});

describe('a failed save with earlier grants', () => {
  it('says that what was allowed before still applies', async () => {
    const api = makePrivacyApi({ display: 'granted', visits: 'refused' });
    api.saveChoices.mockRejectedValueOnce({ response: { status: 503, data: { code: 'unavailable' } } });
    openPage(api);
    await rowState('Partly allowed');

    fireEvent.click(all());
    await rowState('Not saved');
    const alert = screen.getByRole('alert').textContent;
    expect(alert).toContain('What you allowed before still applies.');
    expect(alert).not.toContain('Optional services remain off.');
  });
});

describe('no privacy row', () => {
  function Status() {
    return <output data-testid="privacy-status">{usePrivacy()?.status}</output>;
  }

  it('has none when the app has no optional purpose', async () => {
    const manifest = makePrivacyManifest();
    const api = makePrivacyApi({}, {
      manifest: { ...manifest, purposes: manifest.purposes.filter((purpose) => purpose.required) },
    });
    renderAccount(<><MyAccountPage /><AccountPrivacySettings /><Status /></>, { i18n, authMethods: NO_SIGN_IN, privacyApi: api });

    await waitFor(() => expect(screen.getByTestId('privacy-status').textContent).toBe('ready'));
    expect(queryRow('Privacy')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('has none without a privacy provider', () => {
    renderAccount(<><MyAccountPage /><AccountPrivacySettings /></>, { i18n, authMethods: NO_SIGN_IN });
    expect(queryRow('Privacy')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
  });
});
