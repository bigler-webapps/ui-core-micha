// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';

import { ReauthModal } from '../src/auth/ReauthModal';
import { authTranslations } from '../src/i18n/authTranslations';
import { USER, makeAccountI18n, renderAccount } from './myAccountTestUtils';
import { closeDialog, installServer, openDialog, refusal, removeServer } from './reauthTestUtils';

const text = (key) => authTranslations[key].en;
const BASE = '/api/auth/browser/v1/auth';

let i18n;
let server;

beforeAll(async () => {
  i18n = await makeAccountI18n('en');
});

beforeEach(() => {
  server = installServer();
});

afterEach(() => {
  closeDialog();
  cleanup();
  removeServer();
});

const dialog = () => screen.getByRole('dialog');
const mount = (extra = null) => renderAccount(<>{extra}<ReauthModal accountEmail={USER.email} /></>, { i18n });
const press = (name) => fireEvent.click(within(dialog()).getByRole('button', { name }));
const field = (label) => within(dialog()).getByLabelText(label);

describe('focus after the dialog', () => {
  it('returns to the element that had it before the dialog opened', async () => {
    mount(<button type="button">Before</button>);
    const trigger = screen.getByRole('button', { name: 'Before' });
    trigger.focus();

    openDialog({ password: true });
    await screen.findByRole('dialog');
    expect(document.activeElement).not.toBe(trigger);

    press('Cancel');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(trigger);
  });
});

describe('refusals in the dialog', () => {
  it('keeps what was typed after a wrong code from the app', async () => {
    server.handler = () => refusal(400, 'incorrect_code');
    mount();
    openDialog({ app: true });
    await screen.findByRole('dialog');

    fireEvent.change(field(text('Auth.REAUTH_APP_CODE_LABEL')), { target: { value: '482931' } });
    press(text('Auth.REAUTH_CONTINUE'));

    expect((await within(dialog()).findByRole('alert')).textContent).toBe(text('Auth.REAUTH_CODE_WRONG'));
    expect(field(text('Auth.REAUTH_APP_CODE_LABEL')).value).toBe('482931');
    expect(server.calls.filter((call) => call.url === `${BASE}/2fa/reauthenticate`)).toHaveLength(1);
  });

  it('shows the neutral error for a server error', async () => {
    server.handler = () => ({ status: 500, data: {} });
    mount();
    openDialog({ password: true });
    await screen.findByRole('dialog');

    fireEvent.change(field(text('Auth.LOGIN_PASSWORD_LABEL')), { target: { value: 'secret' } });
    press(text('Auth.REAUTH_CONTINUE'));

    expect((await within(dialog()).findByRole('alert')).textContent).toBe(text('Auth.REAUTH_ERROR'));
  });

  it('shows the neutral error when no answer arrives', async () => {
    server.handler = () => { throw new Error('Network Error'); };
    mount();
    openDialog({ app: true });
    await screen.findByRole('dialog');

    fireEvent.change(field(text('Auth.REAUTH_APP_CODE_LABEL')), { target: { value: '482931' } });
    press(text('Auth.REAUTH_CONTINUE'));

    expect((await within(dialog()).findByRole('alert')).textContent).toBe(text('Auth.REAUTH_ERROR'));
    expect(field(text('Auth.REAUTH_APP_CODE_LABEL')).value).toBe('482931');
  });

  it('does not speak of a new code when a password confirmation is refused as expired', async () => {
    server.handler = () => refusal(409, 'code_expired');
    mount();
    openDialog({ password: true });
    await screen.findByRole('dialog');

    fireEvent.change(field(text('Auth.LOGIN_PASSWORD_LABEL')), { target: { value: 'secret' } });
    press(text('Auth.REAUTH_CONTINUE'));

    expect((await within(dialog()).findByRole('alert')).textContent).toBe(text('Auth.REAUTH_ERROR'));
    expect(field(text('Auth.LOGIN_PASSWORD_LABEL')).value).toBe('secret');
  });

  it('confirms with a recovery code when that is the only way', async () => {
    mount();
    const outcome = openDialog({ recovery: true });
    await screen.findByRole('dialog');

    expect(within(dialog()).getByText(text('Auth.REAUTH_RECOVERY_HINT'))).toBeTruthy();
    fireEvent.change(field(text('Auth.REAUTH_RECOVERY_CODE_LABEL')), { target: { value: ' 12345678 ' } });
    press(text('Auth.REAUTH_CONTINUE'));

    await waitFor(() => expect(outcome.state).toBe('resolved'));
    expect(server.calls.filter((call) => call.url === `${BASE}/2fa/reauthenticate`).map((call) => call.body))
      .toEqual([{ code: '12345678' }]);
  });

  it('tells a person who asks for a code too often to try later', async () => {
    server.handler = () => refusal(429, 'too_many_requests');
    mount();
    openDialog({ recipients: [USER.email] });
    await screen.findByRole('dialog');

    press(text('Auth.REAUTH_SEND_CODE'));

    expect((await within(dialog()).findByRole('alert')).textContent).toBe(text('Auth.REAUTH_TOO_MANY'));
    expect(server.calls.filter((call) => call.url === `${BASE}/reauthenticate/code/request`)).toHaveLength(1);
  });
});
