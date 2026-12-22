// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PeoplePage } from '../src/people/PeoplePage';
import { SignInRules } from '../src/people/SignInRules';
import { ADMIN, makePeopleI18n, renderPeople } from './peopleTestUtils';

const api = vi.hoisted(() => ({
  fetchAuthPolicy: vi.fn(), updateAuthPolicy: vi.fn(), fetchAccessCodes: vi.fn(),
}));
vi.mock('../src/auth/authApi', () => api);

const base = {
  allow_admin_invite: true,
  allow_self_signup_access_code: true,
  allow_self_signup_qr: true,
  allow_self_signup_email_domain: true,
  allow_self_signup_open: false,
  access_code_single_use: false,
  signup_qr_expiry_days: 30,
  allowed_email_domains: ['example.org'],
  required_auth_factor_count: 1,
};

let i18n;
let policy;
beforeEach(async () => {
  vi.resetAllMocks();
  i18n = await makePeopleI18n();
  policy = { ...base };
  api.fetchAuthPolicy.mockImplementation(async () => policy);
  api.fetchAccessCodes.mockResolvedValue([]);
  api.updateAuthPolicy.mockImplementation(async (change) => {
    policy = { ...policy, ...change };
    return policy;
  });
});
afterEach(cleanup);

const show = (props = {}, edit = true, rights = {}) => renderPeople(<PeoplePage {...props} />, {
  i18n,
  user: { ...ADMIN, ui_permissions: {
    can_view_auth_policy: true, can_write_auth_policy: edit, can_manage_access_codes: true, can_manage_signup_qr: true,
    ...rights,
  } },
});
const MIXED = 'Administrators have a different requirement.';
const saveOf = (field) => within(field.closest('form')).getByRole('button', { name: 'Save' });

it('saves only the selected rule and shows settings under enabled rules', async () => {
  show();
  expect(screen.getByRole('tab', { name: 'Sign-in rules' })).toBeTruthy();
  expect(await screen.findByText('Who can open an account?')).toBeTruthy();
  expect(screen.getByRole('button', { name: /Access codes/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'QR code' })).toBeTruthy();
  expect(screen.getByRole('spinbutton', { name: 'Valid for (days)' }).value).toBe('30');
  expect(screen.getByRole('textbox', { name: 'Email domains' }).value).toBe('example.org');

  const switches = [
    ['Each code can be used once', 'access_code_single_use', true],
    ['Invited people', 'allow_admin_invite', false],
    ['People with an access code', 'allow_self_signup_access_code', false],
    ['People with a QR code', 'allow_self_signup_qr', false],
    ['People with an allowed email domain', 'allow_self_signup_email_domain', false],
    ['Everyone, including without an invitation', 'allow_self_signup_open', true],
  ];
  const warning = 'Anyone who knows the app address can open an account.';
  expect(screen.getByText(warning)).toBeTruthy();
  for (const [name, field, value] of switches) {
    const control = screen.getByRole('switch', { name });
    fireEvent.click(control);
    await waitFor(() => expect(control.checked).toBe(value));
    expect(api.updateAuthPolicy).toHaveBeenLastCalledWith({ [field]: value });
  }
  expect(api.updateAuthPolicy.mock.calls).toEqual(switches.map(([, field, value]) => [{ [field]: value }]));
  expect(screen.getByText(warning)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'QR code' })).toBeNull();
  expect(screen.queryByRole('textbox', { name: 'Email domains' })).toBeNull();
});

it('keeps the confirmed switch state while saving and reports failed and corrected writes', async () => {
  let fail;
  api.updateAuthPolicy.mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; }));
  show();
  const control = await screen.findByRole('switch', { name: 'Invited people' });
  fireEvent.click(control);
  expect(control.checked).toBe(true);
  expect(control.disabled).toBe(true);
  expect(screen.getByRole('progressbar', { name: 'Saving' })).toBeTruthy();
  fail(new Error('failed'));
  await screen.findByRole('alert');
  expect(control.checked).toBe(true);
  expect(control.disabled).toBe(false);
  api.updateAuthPolicy.mockResolvedValueOnce({ ...base, allow_admin_invite: true, signup_qr_expiry_days: 60 });
  fireEvent.click(control);
  await waitFor(() => expect(screen.getByRole('spinbutton', { name: 'Valid for (days)' }).value).toBe('60'));
  expect(control.checked).toBe(true);
});

it('renders read-only states, omits unsupported options and puts app content under the QR rule', async () => {
  delete policy.allow_self_signup_email_domain;
  show({ supportedRegistrationRules: ['allow_self_signup_email_domain', 'allow_self_signup_qr'], qrRuleContent: <button>Registration links</button> }, false);
  expect(await screen.findByText('People with a registration link')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Registration links' })).toBeTruthy();
  expect(screen.getByText('On')).toBeTruthy();
  expect(screen.queryByRole('switch')).toBeNull();
  expect(screen.queryByText('People with an allowed email domain')).toBeNull();
  expect(screen.queryByText('Everyone, including without an invitation')).toBeNull();
  expect(screen.queryByRole('button', { name: 'QR code' })).toBeNull();
  expect(api.updateAuthPolicy).not.toHaveBeenCalled();
});

it('warns the acting person about requiring two-step verification before writing', async () => {
  policy.admin_required_auth_factor_count = 1;
  show();
  const required = await screen.findByRole('radio', { name: 'Required for everyone' });
  expect(document.getElementById(required.getAttribute('aria-describedby')).textContent).toMatch(/includes you/);
  fireEvent.click(required);
  await waitFor(() => expect(required.checked).toBe(true));
  expect(api.updateAuthPolicy).toHaveBeenCalledWith({ required_auth_factor_count: 2, admin_required_auth_factor_count: 2 });
});

it.each([
  ['administrators are stricter', 1, 2, 'Optional', 'Required for everyone', 2],
  ['everyone else is stricter', 2, 1, 'Required for everyone', 'Optional', 1],
])('shows the general two-step value when %s and writes only the general value', async (_case, general, admin, shown, choice, count) => {
  Object.assign(policy, { required_auth_factor_count: general, admin_required_auth_factor_count: admin });
  show();
  const selected = await screen.findByRole('radio', { name: shown });
  expect(selected.checked).toBe(true);
  expect(screen.getByText(MIXED)).toBeTruthy();
  fireEvent.click(selected);
  expect(api.updateAuthPolicy).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('radio', { name: choice }));
  await waitFor(() => expect(screen.queryByText(MIXED)).toBeNull());
  expect(api.updateAuthPolicy.mock.calls).toEqual([[{ required_auth_factor_count: count }]]);
});

it('keeps the administrator requirement when the general one is taken back', async () => {
  policy.admin_required_auth_factor_count = 1;
  show();
  const required = await screen.findByRole('radio', { name: 'Required for everyone' });
  fireEvent.click(required);
  await waitFor(() => expect(required.checked).toBe(true));
  const optional = screen.getByRole('radio', { name: 'Optional' });
  await waitFor(() => expect(optional.disabled).toBe(false));
  fireEvent.click(optional);
  expect(await screen.findByText(MIXED)).toBeTruthy();
  expect(api.updateAuthPolicy.mock.calls).toEqual([
    [{ required_auth_factor_count: 2, admin_required_auth_factor_count: 2 }],
    [{ required_auth_factor_count: 1 }],
  ]);
});

it('writes only the general two-step value when the policy has no administrator value', async () => {
  show();
  const required = await screen.findByRole('radio', { name: 'Required for everyone' });
  fireEvent.click(required);
  await waitFor(() => expect(required.checked).toBe(true));
  expect(api.updateAuthPolicy.mock.calls).toEqual([[{ required_auth_factor_count: 2 }]]);
});

it('offers no inputs read-only and shows the general values', async () => {
  Object.assign(policy, { admin_required_auth_factor_count: 2 });
  show({}, false);
  expect(await screen.findByText('Valid for (days) · 30')).toBeTruthy();
  expect(screen.getByText('Email domains · example.org')).toBeTruthy();
  expect(screen.getByText('Optional')).toBeTruthy();
  expect(screen.getByText(MIXED)).toBeTruthy();
  ['radio', 'textbox', 'spinbutton', 'switch'].forEach((role) => expect(screen.queryByRole(role)).toBeNull());
});

it('shows single use as a state without the rights for codes and QR', async () => {
  show({}, true, { can_manage_access_codes: false, can_manage_signup_qr: false });
  expect(await screen.findByText('Each code can be used once')).toBeTruthy();
  expect(screen.queryByRole('switch', { name: 'Each code can be used once' })).toBeNull();
  expect(screen.getByText('Off')).toBeTruthy();
  expect(screen.getByRole('switch', { name: 'Invited people' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Access codes/ })).toBeNull();
  expect(screen.queryByRole('button', { name: 'QR code' })).toBeNull();
  expect(api.fetchAccessCodes).not.toHaveBeenCalled();
});

it('sends the domains as a clean list and the validity days as a number', async () => {
  show();
  const domains = await screen.findByRole('textbox', { name: 'Email domains' });
  fireEvent.change(domains, { target: { value: ' a.example.org, , b.example.org ,' } });
  fireEvent.click(saveOf(domains));
  await waitFor(() => expect(domains.value).toBe('a.example.org, b.example.org'));
  expect(api.updateAuthPolicy).toHaveBeenLastCalledWith({ allowed_email_domains: ['a.example.org', 'b.example.org'] });
  const days = screen.getByRole('spinbutton', { name: 'Valid for (days)' });
  fireEvent.change(days, { target: { value: '45' } });
  fireEvent.click(saveOf(days));
  await waitFor(() => expect(days.disabled).toBe(false));
  expect(api.updateAuthPolicy).toHaveBeenLastCalledWith({ signup_qr_expiry_days: 45 });
});

it('keeps the typed text after a failed save', async () => {
  api.updateAuthPolicy.mockRejectedValueOnce(new Error('failed'));
  show();
  const domains = await screen.findByRole('textbox', { name: 'Email domains' });
  fireEvent.change(domains, { target: { value: 'typed.example.org' } });
  fireEvent.click(saveOf(domains));
  expect(await screen.findByText('Could not save authentication settings.')).toBeTruthy();
  expect(domains.value).toBe('typed.example.org');
});

it('takes the rights of the signed-in user when the rules are placed on their own', async () => {
  const writer = { ...ADMIN, ui_permissions: {
    can_write_auth_policy: true, can_manage_access_codes: true, can_manage_signup_qr: true,
  } };
  const view = renderPeople(<SignInRules />, { i18n, user: writer });
  expect(await screen.findByRole('switch', { name: 'Each code can be used once' })).toBeTruthy();
  expect(screen.getByRole('button', { name: /Access codes/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'QR code' })).toBeTruthy();
  view.rerenderPeople(<SignInRules canEdit={false} />);
  expect(screen.queryByRole('switch')).toBeNull();
  view.rerenderPeople(<SignInRules />, ADMIN);
  expect(screen.queryByRole('switch')).toBeNull();
  expect(screen.queryByRole('button', { name: /Access codes/ })).toBeNull();
  expect(screen.queryByRole('button', { name: 'QR code' })).toBeNull();
});

it('distinguishes a policy read in progress from a failed one and retries', async () => {
  api.fetchAuthPolicy.mockRejectedValueOnce(new Error('failed'));
  show();
  expect(screen.getByRole('progressbar')).toBeTruthy();
  expect(await screen.findByText('Could not load sign-in rules.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('switch', { name: 'Invited people' })).toBeTruthy();
});

