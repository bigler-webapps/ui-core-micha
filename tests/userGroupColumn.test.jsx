// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const authApi = vi.hoisted(() => ({ fetchUsersList: vi.fn(), deleteUser: vi.fn(), updateUserRole: vi.fn() }));
vi.mock('../src/auth/authApi', () => authApi);
vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock);

import { UserGroupSelect } from '../src/components/UserGroupSelect';
import { UserListComponent } from '../src/components/UserListComponent';
import { httpError, makeApi } from './billingTestKit';

const SAVE_ERROR = 'Gruppe konnte nicht gespeichert werden';
const superuser = { id: 1, is_superuser: true, role: 'admin' };
const users = [
  { id: 1, email: 'sven@example.test', first_name: 'Sven', last_name: 'Operator', role: 'admin' },
  { id: 2, email: 'tina@example.test', first_name: 'Tina', last_name: 'Privileg', role: 'none' },
  { id: 3, email: 'maria@example.test', first_name: 'Maria', last_name: 'Muster', role: 'none' },
];

// A mocked server: what `setGroup` stores is what the next `listGroups` answers.
function groupServer(overrides = {}) {
  const stored = { 1: 'operator', 2: 'privileged', 3: 'user' };
  return makeApi({
    listGroups: vi.fn(async () => ({ ...stored })),
    setGroup: vi.fn(async (userId, group) => {
      stored[userId] = group;
      return { user_id: userId, group };
    }),
    ...overrides,
  });
}

const renderList = (props) => render(<UserListComponent currentUser={superuser} {...props} />);
const rowOf = (email) => screen.getByRole('cell', { name: email }).closest('tr');
const selectorFor = (name) => screen.getByRole('combobox', { name: `Gruppe für ${name}` });
const listedEmails = () => screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0].textContent);

async function choose(name, option) {
  fireEvent.mouseDown(selectorFor(name));
  fireEvent.click(await screen.findByRole('option', { name: option }));
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
}

beforeEach(() => {
  vi.clearAllMocks();
  authApi.fetchUsersList.mockImplementation(async () => users.map((user) => ({ ...user })));
});
afterEach(cleanup);

describe('user list group column', () => {
  it('shows superusers a selector per user and Operator as text, before the actions', async () => {
    renderList({ groupApi: groupServer() });
    await screen.findByRole('combobox', { name: 'Gruppe für Maria Muster' });

    expect(selectorFor('Tina Privileg').textContent).toBe('Privilegiert');
    expect(selectorFor('Maria Muster').textContent).toBe('User');
    expect(within(rowOf('sven@example.test')).getByText('Operator')).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'Gruppe für Sven Operator' })).toBeNull();
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent).slice(-2)).toEqual(['Gruppe', 'Common.ACTIONS']);
  });

  it('saves at once and keeps the new value after a reload', async () => {
    const api = groupServer();
    const view = renderList({ groupApi: api });
    await screen.findByRole('combobox', { name: 'Gruppe für Maria Muster' });

    await choose('Maria Muster', 'Privilegiert');
    expect(api.setGroup).toHaveBeenCalledWith(3, 'privileged');
    await waitFor(() => expect(selectorFor('Maria Muster').textContent).toBe('Privilegiert'));

    view.unmount();
    renderList({ groupApi: api });
    expect((await screen.findByRole('combobox', { name: 'Gruppe für Maria Muster' })).textContent).toBe('Privilegiert');
  });

  it('shows the row error of a failed save, keeps the previous value and lets the retry succeed', async () => {
    const api = groupServer();
    api.setGroup.mockRejectedValueOnce(httpError(500, 'server_error'));
    renderList({ groupApi: api });
    await screen.findByRole('combobox', { name: 'Gruppe für Tina Privileg' });

    await choose('Tina Privileg', 'User');
    const alert = await within(rowOf('tina@example.test')).findByRole('alert');
    expect(alert.textContent).toBe(SAVE_ERROR);
    expect(selectorFor('Tina Privileg').textContent).toBe('Privilegiert');
    expect(screen.getAllByRole('alert')).toHaveLength(1);

    await choose('Tina Privileg', 'User');
    await waitFor(() => expect(selectorFor('Tina Privileg').textContent).toBe('User'));
    expect(screen.queryByText(SAVE_ERROR)).toBeNull();
  });

  it('sorts by the group name', async () => {
    renderList({ groupApi: groupServer() });
    fireEvent.click(await screen.findByRole('button', { name: 'Gruppe' }));
    expect(listedEmails()).toEqual(['sven@example.test', 'tina@example.test', 'maria@example.test']);
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe' }));
    expect(listedEmails()).toEqual(['maria@example.test', 'tina@example.test', 'sven@example.test']);
  });

  it('searches by name and e-mail, not by group name', async () => {
    renderList({ groupApi: groupServer() });
    await screen.findByRole('combobox', { name: 'Gruppe für Maria Muster' });
    const search = screen.getByRole('textbox', { name: 'Common.SEARCH' });

    fireEvent.change(search, { target: { value: 'muster' } });
    expect(listedEmails()).toEqual(['maria@example.test']);
    fireEvent.change(search, { target: { value: 'tina@' } });
    expect(listedEmails()).toEqual(['tina@example.test']);
    fireEvent.change(search, { target: { value: 'Privilegiert' } });
    expect(screen.getByText('UserList.NO_USERS')).toBeTruthy();
  });

  it('keeps the selector reachable in the compact layout without opening the details', async () => {
    renderList({ groupApi: groupServer(), compact: true });
    expect(await screen.findByRole('combobox', { name: 'Gruppe für Maria Muster' })).toBeTruthy();
  });

  it('shows other readers no column and requests no groups', async () => {
    const api = groupServer();
    renderList({ groupApi: api, currentUser: { id: 1, role: 'admin' } });
    await screen.findByText('maria@example.test');
    expect(screen.queryByText('Gruppe')).toBeNull();
    expect(api.listGroups).not.toHaveBeenCalled();
  });

  it('requests no groups when the column is switched off', async () => {
    const api = groupServer();
    renderList({ groupApi: api, groupColumn: false });
    await screen.findByText('maria@example.test');
    expect(screen.queryByText('Gruppe')).toBeNull();
    expect(api.listGroups).not.toHaveBeenCalled();
  });

  it.each([
    ['a 403', httpError(403, 'forbidden')],
    ['a network failure', new Error('offline')],
  ])('shows no column and no error after %s of the groups list', async (_label, failure) => {
    const api = groupServer({ listGroups: vi.fn().mockRejectedValue(failure) });
    renderList({ groupApi: api });
    await screen.findByText('maria@example.test');
    await waitFor(() => expect(api.listGroups).toHaveBeenCalled());
    expect(screen.queryByText('Gruppe')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('UserGroupSelect', () => {
  it('shows an operator as text without a selector', () => {
    render(<UserGroupSelect userId={1} group="operator" onChange={vi.fn()} name="Sven" />);
    expect(screen.getByText('Operator')).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('offers User and Privilegiert and reports the choice with the user id', async () => {
    const onChange = vi.fn();
    render(<UserGroupSelect userId={3} group="user" onChange={onChange} name="Maria" />);
    fireEvent.mouseDown(selectorFor('Maria'));
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual(['User', 'Privilegiert']);
    fireEvent.click(screen.getByRole('option', { name: 'Privilegiert' }));
    expect(onChange).toHaveBeenCalledWith(3, 'privileged');
  });

  it('is disabled while saving', () => {
    render(<UserGroupSelect userId={3} group="user" onChange={vi.fn()} name="Maria" saving />);
    expect(selectorFor('Maria').getAttribute('aria-disabled')).toBe('true');
  });

  it('offers nothing to select for an unknown group', () => {
    render(<UserGroupSelect userId={3} group={undefined} onChange={vi.fn()} name="Maria" />);
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getByText('—')).toBeTruthy();
  });
});
