// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PeoplePage } from '../src/people/PeoplePage';
import { SupportRequests } from '../src/people/SupportRequests';
import { ADMIN, makePeopleI18n, person, renderPeople, sixty } from './peopleTestUtils';

const api = vi.hoisted(() => ({
  fetchAuthPolicy: vi.fn(), fetchRecoveryRequests: vi.fn(), approveRecoveryRequest: vi.fn(),
  rejectRecoveryRequest: vi.fn(), fetchUsersList: vi.fn(), updateUserSupportStatus: vi.fn(),
}));
vi.mock('../src/auth/authApi', () => api);

// The server sends the id and the address of the person, not the name; the name comes from the list of people.
const mia = { id: 'mia', user: 201, user_email: 'mia@example.org', status: 'pending', message: 'New phone', created_at: '2026-12-21T18:40:00' };
const nils = { id: 'nils', user: 202, user_email: 'nils@example.org', status: 'approved', message: 'Old phone', created_at: '2026-11-12T10:15:00' };
const helper = { ...person(101, 'Sam', 'Muster'), is_support_agent: true };
let i18n;
let entries;
let users;
beforeEach(async () => {
  vi.resetAllMocks();
  i18n = await makePeopleI18n();
  entries = [{ ...mia }, { ...nils }];
  users = [...sixty(), helper, person(201, 'Mia', 'Muster')];
  api.fetchRecoveryRequests.mockImplementation(async (status) => entries.filter((entry) => !status || status === entry.status));
  api.approveRecoveryRequest.mockImplementation(async (id) => {
    entries = entries.map((entry) => entry.id === id ? { ...entry, status: 'approved' } : entry);
  });
  api.rejectRecoveryRequest.mockImplementation(async (id) => {
    entries = entries.map((entry) => entry.id === id ? { ...entry, status: 'rejected' } : entry);
  });
  api.fetchUsersList.mockImplementation(async () => users);
  api.updateUserSupportStatus.mockImplementation(async (id, enabled) => {
    users = users.map((user) => user.id === id ? { ...user, is_support_agent: enabled } : user);
  });
});
afterEach(cleanup);

const show = (canManage = false) => renderPeople(<PeoplePage />, { i18n, user: {
  ...ADMIN, ui_permissions: { can_view_support: true }, can_manage_support_agents: canManage,
} });

async function openMia() {
  fireEvent.click(await screen.findByRole('button', { name: /mia@example\.org/ }));
  return screen.findByRole('dialog');
}

it('shows open and settled requests, the tab count, and the identity warning in the drawer', async () => {
  show();
  expect(await screen.findByRole('tab', { name: 'Support (1)' })).toBeTruthy();
  expect(screen.queryByRole('tab', { name: 'People' })).toBeNull();
  expect(screen.queryByText('Who can help?')).toBeNull();
  expect(api.fetchUsersList).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Settled' }));
  expect(screen.getByRole('button', { name: /nils@example\.org/ })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /mia@example\.org/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  const panel = within(await openMia());
  expect(panel.getByText('mia@example.org')).toBeTruthy();
  expect(panel.getByText('New phone')).toBeTruthy();
  expect(panel.getByText(/verify through another channel.*mia@example\.org/)).toBeTruthy();
  expect(panel.queryByRole('textbox')).toBeNull();
});

it.each([
  ['approve', /Approve and send/i, 'approveRecoveryRequest', 'rejectRecoveryRequest', 'Approved and link sent.'],
  ['reject', /Reject request/i, 'rejectRecoveryRequest', 'approveRecoveryRequest', 'Request rejected.'],
])('sends one %s call on a double click and updates the count', async (_verb, label, action, other, notice) => {
  show();
  const panel = within(await openMia());
  const button = panel.getByRole('button', { name: label });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(api[action]).toHaveBeenCalledTimes(1));
  expect(api[action]).toHaveBeenCalledWith('mia');
  expect(api[other]).not.toHaveBeenCalled();
  await screen.findByText('No open requests.');
  expect(await screen.findByText(notice)).toBeTruthy();
  expect(await screen.findByRole('tab', { name: 'Support' })).toBeTruthy();
});

it.each([
  ['accepting', /Approve and send/i, 'approveRecoveryRequest'],
  ['refusing', /Reject request/i, 'rejectRecoveryRequest'],
])('says a 409 answer to %s was settled meanwhile', async (_verb, label, action) => {
  api[action].mockRejectedValueOnce(Object.assign(new Error('conflict'), { response: { status: 409 } }));
  show();
  fireEvent.click(within(await openMia()).getByRole('button', { name: label }));
  expect(await screen.findByText('This request has already been settled.')).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('shows another failure and keeps the panel open', async () => {
  api.approveRecoveryRequest.mockRejectedValueOnce(new Error('failed'));
  show();
  const panel = within(await openMia());
  fireEvent.click(panel.getByRole('button', { name: /Approve and send/i }));
  expect(await panel.findByText('Could not resolve the request.')).toBeTruthy();
  expect(screen.getByRole('dialog')).toBeTruthy();
});

it('says why nobody decides the own request', async () => {
  api.approveRecoveryRequest.mockRejectedValueOnce(Object.assign(new Error('refused'), {
    response: { status: 403, data: { code: 'Auth.OWN_RECOVERY_REQUEST', detail: 'server detail' } },
  }));
  show();
  const panel = within(await openMia());
  fireEvent.click(panel.getByRole('button', { name: /Approve and send/i }));
  expect(await panel.findByText('Another person has to decide your own request.')).toBeTruthy();
});

it('takes the rights of the signed-in user when the requests are placed on their own', async () => {
  const agent = { ...ADMIN, ui_permissions: {}, can_manage_support_agents: true };
  const view = renderPeople(<SupportRequests />, { i18n, user: agent });
  expect(await screen.findByText('Who can help?')).toBeTruthy();
  expect(await screen.findByText('Sam Muster')).toBeTruthy();
  view.rerenderPeople(<SupportRequests canManageHelpers={false} />);
  expect(screen.queryByText('Who can help?')).toBeNull();
  view.rerenderPeople(<SupportRequests />, { ...ADMIN, ui_permissions: {} });
  expect(screen.queryByText('Who can help?')).toBeNull();
});

it('reads the people for the requests on their own only with a right for it', async () => {
  renderPeople(<SupportRequests />, { i18n, user: { ...ADMIN, ui_permissions: {} } });
  expect(await screen.findByRole('button', { name: /mia@example\.org/ })).toBeTruthy();
  expect(api.fetchUsersList).not.toHaveBeenCalled();
  cleanup();
  renderPeople(<SupportRequests />, { i18n, user: { ...ADMIN, ui_permissions: { can_view_users: true } } });
  expect(await screen.findByRole('button', { name: /Mia Muster/ })).toBeTruthy();
  expect(api.fetchUsersList).toHaveBeenCalledTimes(1);
});

it('tells the agent when the request was settled meanwhile and sends no link', async () => {
  show();
  const panel = within(await openMia());
  entries = [{ ...mia, status: 'approved' }, nils];
  fireEvent.click(panel.getByRole('button', { name: /Approve and send/i }));
  expect(await screen.findByText('This request has already been settled.')).toBeTruthy();
  expect(api.approveRecoveryRequest).not.toHaveBeenCalled();
  expect(await screen.findByRole('tab', { name: 'Support' })).toBeTruthy();
});

it('searches a long list by address and adds or removes helpers with the separate right', async () => {
  show(true);
  expect(await screen.findByText('Sam Muster')).toBeTruthy();
  const search = screen.getByRole('combobox', { name: 'Select someone to add' });
  fireEvent.change(search, { target: { value: 'p60.test@example.org' } });
  const option = await screen.findByRole('option', { name: /P60 Test/ });
  expect(within(option).getByText('p60.test@example.org')).toBeTruthy();
  fireEvent.click(option);
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(api.updateUserSupportStatus).toHaveBeenCalledWith(60, true);
  expect(await screen.findByText('P60 Test')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Remove Sam Muster' }));
  expect(api.updateUserSupportStatus).toHaveBeenLastCalledWith(101, false);
  await waitFor(() => expect(screen.queryByText('Sam Muster')).toBeNull());
});

it('shows loading and separate errors for requests and helpers', async () => {
  api.fetchRecoveryRequests.mockRejectedValueOnce(new Error('requests failed'));
  api.fetchUsersList.mockRejectedValueOnce(new Error('users failed'));
  show(true);
  expect(screen.getAllByRole('progressbar')).toHaveLength(2);
  expect(await screen.findByText('Could not load requests.')).toBeTruthy();
  expect(await screen.findAllByRole('alert')).toHaveLength(2);
  expect(screen.queryByText('No open requests.')).toBeNull();
});

