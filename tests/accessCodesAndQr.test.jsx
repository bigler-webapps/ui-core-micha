// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AccessCodes } from '../src/people/AccessCodes';
import { PeoplePage } from '../src/people/PeoplePage';
import { SignupQr } from '../src/people/SignupQr';
import { ADMIN, makePeopleI18n, renderPeople, stubClipboard } from './peopleTestUtils';

const api = vi.hoisted(() => ({
  fetchAccessCodes: vi.fn(), createAccessCode: vi.fn(), deleteAccessCode: vi.fn(),
  createSignupQr: vi.fn(), fetchAuthPolicy: vi.fn(), fetchUsersList: vi.fn(),
}));
vi.mock('../src/auth/authApi', () => api);

let i18n;
let codes;
const result = {
  signup_url: 'https://example.org/signup?fixture=qr',
  expires_at: '2027-01-21T18:40:00',
  max_redemptions: 50,
};

beforeEach(async () => {
  vi.resetAllMocks();
  i18n = await makePeopleI18n();
  codes = [{ id: 1, code: 'TEAM-4821' }];
  api.fetchAccessCodes.mockImplementation(async () => [...codes]);
  api.createAccessCode.mockImplementation(async (code) => {
    const record = { id: codes.length + 2, code };
    codes.push(record);
    return record;
  });
  api.deleteAccessCode.mockImplementation(async (id) => { codes = codes.filter((code) => code.id !== id); });
  api.createSignupQr.mockResolvedValue(result);
  api.fetchUsersList.mockResolvedValue([]);
  api.fetchAuthPolicy.mockResolvedValue({
    allow_admin_invite: true, allow_self_signup_access_code: true, allow_self_signup_qr: true, signup_qr_expiry_days: 30,
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('lists access codes, copies them, confirms deletion and creates custom and generated codes', async () => {
  const copy = stubClipboard();
  renderPeople(<AccessCodes />, { i18n });
  expect(screen.getByRole('progressbar')).toBeTruthy();
  expect(await screen.findByText('TEAM-4821')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Copy TEAM-4821' }));
  expect(copy).toHaveBeenCalledWith('TEAM-4821');
  fireEvent.click(screen.getByRole('button', { name: 'Delete TEAM-4821' }));
  expect(api.deleteAccessCode).not.toHaveBeenCalled();
  const question = await screen.findByRole('dialog');
  fireEvent.click(within(question).getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(screen.queryByText('TEAM-4821')).toBeNull());
  expect(api.deleteAccessCode).toHaveBeenCalledWith(1);
  await screen.findByText('No codes yet.');
  const input = await screen.findByRole('textbox', { name: 'Custom code' });
  fireEvent.change(input, { target: { value: ' FRUEHLING27 ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create code' }));
  await screen.findByText('FRUEHLING27');
  expect(api.createAccessCode).toHaveBeenLastCalledWith('FRUEHLING27');
  fireEvent.click(screen.getByRole('button', { name: 'Create code' }));
  await waitFor(() => expect(api.createAccessCode).toHaveBeenLastCalledWith(expect.stringMatching(/^[A-Z2-9]{12}$/)));
});

it('shows list failures without treating them as an empty list', async () => {
  api.fetchAccessCodes.mockRejectedValueOnce(new Error('failed'));
  renderPeople(<AccessCodes />, { i18n });
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.queryByText('No codes yet.')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('TEAM-4821')).toBeTruthy();
});

it('displays the QR validity, copies and prints the link, and carries the registration context', async () => {
  const copy = stubClipboard();
  const print = { document: { write: vi.fn(), close: vi.fn() } };
  vi.spyOn(window, 'open').mockReturnValue(print);
  const registrationContext = { schema_version: '1', event_ref: 'camp' };
  renderPeople(<SignupQr expiryDays={30} registrationContext={registrationContext} />, { i18n });
  expect(screen.getByRole('progressbar')).toBeTruthy();
  expect(await screen.findByRole('img', { name: 'QR code' })).toBeTruthy();
  expect(screen.getByText(new Date(result.expires_at).toLocaleDateString('en'))).toBeTruthy();
  expect(api.createSignupQr).toHaveBeenCalledWith({ expires_minutes: 43200, max_redemptions: 1, registration_context: registrationContext });
  fireEvent.click(screen.getByRole('button', { name: /Copy link/i }));
  expect(copy).toHaveBeenCalledWith(result.signup_url);
  fireEvent.click(screen.getByRole('button', { name: /PDF/i }));
  expect(print.document.write).toHaveBeenCalledWith(expect.stringContaining(result.signup_url));
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Maximum number of people' }), { target: { value: '50' } });
  fireEvent.click(screen.getByRole('button', { name: /New QR/i }));
  await waitFor(() => expect(api.createSignupQr).toHaveBeenLastCalledWith({ expires_minutes: 43200, max_redemptions: 50, registration_context: registrationContext }));
});

it('can retry a failed QR creation', async () => {
  api.createSignupQr.mockRejectedValueOnce(new Error('failed'));
  renderPeople(<SignupQr />, { i18n });
  expect(await screen.findByRole('alert')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /New QR/i }));
  expect(await screen.findByRole('img', { name: 'QR code' })).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('offers both invitation ways when their rules and rights allow and keeps one-use under the rule', async () => {
  api.fetchAuthPolicy.mockResolvedValueOnce({
    allow_admin_invite: true, allow_self_signup_access_code: true, allow_self_signup_qr: true, access_code_single_use: true,
  });
  renderPeople(<PeoplePage initialInviteOpen />, { i18n, user: {
    ...ADMIN, ui_permissions: { ...ADMIN.ui_permissions, can_manage_access_codes: true, can_manage_signup_qr: true },
  } });
  const drawer = await screen.findByRole('dialog');
  fireEvent.click(within(drawer).getByRole('button', { name: 'Access code' }));
  expect(await within(drawer).findByText('TEAM-4821')).toBeTruthy();
  fireEvent.click(within(drawer).getByRole('button', { name: 'QR code' }));
  expect(await within(drawer).findByRole('img', { name: 'QR code' })).toBeTruthy();
  fireEvent.click(within(drawer).getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  fireEvent.click(screen.getByRole('tab', { name: 'Sign-in rules' }));
  expect(screen.getByText('Each code can be used once')).toBeTruthy();
});

const inviter = (rights) => ({ ...ADMIN, ui_permissions: {
  can_view_users: true, can_view_auth_policy: true, can_manage_access_codes: true, can_manage_signup_qr: true, ...rights,
} });

it.each([
  ['its rule is off', false, true],
  ['the right is missing', true, false],
])('shows no e-mail form and no send button when %s', async (_case, rule, right) => {
  api.fetchAuthPolicy.mockResolvedValueOnce({ allow_admin_invite: rule, allow_self_signup_access_code: true, allow_self_signup_qr: true });
  renderPeople(<PeoplePage initialInviteOpen />, { i18n, user: inviter({ can_send_invites: right }) });
  const drawer = await screen.findByRole('dialog');
  expect(await within(drawer).findByText('TEAM-4821')).toBeTruthy();
  expect(within(drawer).queryByRole('button', { name: 'Email' })).toBeNull();
  expect(within(drawer).queryByRole('textbox', { name: 'Email addresses' })).toBeNull();
  expect(within(drawer).queryByRole('button', { name: /Send invitation/ })).toBeNull();
});

it('creates one QR code while the panel stays open, however often the ways are switched', async () => {
  api.fetchAuthPolicy.mockResolvedValue({ allow_admin_invite: true, allow_self_signup_qr: true });
  renderPeople(<PeoplePage initialInviteOpen />, { i18n, user: inviter({ can_send_invites: true }) });
  let drawer = within(await screen.findByRole('dialog'));
  const choose = (name) => fireEvent.click(drawer.getByRole('button', { name }));
  choose('QR code');
  expect(await drawer.findByRole('img', { name: 'QR code' })).toBeTruthy();
  choose('Email');
  expect(drawer.queryByRole('img', { name: 'QR code' })).toBeNull();
  choose('QR code');
  expect(drawer.getByRole('img', { name: 'QR code' })).toBeTruthy();
  choose('Email');
  expect(api.createSignupQr).toHaveBeenCalledTimes(1);

  // Closing the panel starts over.
  choose('Close');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  fireEvent.click(await screen.findByRole('button', { name: 'Invite' }));
  drawer = within(await screen.findByRole('dialog'));
  expect(api.createSignupQr).toHaveBeenCalledTimes(1);
  choose('QR code');
  expect(await drawer.findByRole('img', { name: 'QR code' })).toBeTruthy();
  expect(api.createSignupQr).toHaveBeenCalledTimes(2);
});

it('omits a way with a missing right and a way whose rule is off', async () => {
  api.fetchAuthPolicy.mockResolvedValueOnce({ allow_admin_invite: true, allow_self_signup_access_code: true, allow_self_signup_qr: false });
  renderPeople(<PeoplePage initialInviteOpen />, { i18n, user: {
    ...ADMIN, ui_permissions: { ...ADMIN.ui_permissions, can_manage_signup_qr: true },
  } });
  const drawer = await screen.findByRole('dialog');
  expect(within(drawer).queryByRole('button', { name: 'Access code' })).toBeNull();
  expect(within(drawer).queryByRole('button', { name: 'QR code' })).toBeNull();
  expect(api.fetchAccessCodes).not.toHaveBeenCalled();
  expect(api.createSignupQr).not.toHaveBeenCalled();
});

