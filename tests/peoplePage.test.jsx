// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';

const authApi = vi.hoisted(() => ({
  fetchUsersList: vi.fn(),
  fetchAuthPolicy: vi.fn(),
  updateUserRole: vi.fn(),
  deleteUser: vi.fn(),
  sendAdminInvite: vi.fn(),
  fetchInviteLink: vi.fn(),
}));
vi.mock('../src/auth/authApi', () => authApi);

import { PeopleList } from '../src/people/PeopleList';
import { PeoplePage } from '../src/people/PeoplePage';
import { sortPeople } from '../src/people/peopleModel';
import {
  ADMIN, FIVE, listedNames, makePeopleI18n, person, renderPeople, sixty, stubViewport,
} from './peopleTestUtils';

let i18n;
beforeEach(async () => {
  vi.clearAllMocks();
  i18n = await makePeopleI18n('en');
  authApi.fetchUsersList.mockImplementation(async () => FIVE.map((entry) => ({ ...entry })));
  authApi.fetchAuthPolicy.mockResolvedValue({ allow_admin_invite: true });
});
afterEach(() => {
  cleanup();
  stubViewport(false);
});

const showPage = (props, options) => renderPeople(<PeoplePage {...props} />, { i18n, ...options });
const withPerms = (ui_permissions) => ({ ...ADMIN, ui_permissions });

async function choose(name, option) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
}
// A sort header is named "Sort by X", and once it is the sorted one by its direction.
const sortHeader = (label) => new RegExp(`^(Sort by ${label}|${label}: sorted (ascending|descending))$`);
const sortBy = (label) => fireEvent.click(screen.getByRole('button', { name: sortHeader(label) }));
const panelGone = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
async function confirmDelete() {
  fireEvent.click(screen.getByRole('button', { name: 'Delete person' }));
  const question = await screen.findByText(/really want to delete/);
  fireEvent.click(within(question.closest('[role="dialog"]')).getByRole('button', { name: 'Delete' }));
}

describe('Verwaltung: tabs by right', () => {
  const teams = { value: 'teams', label: 'Teams', visible: ({ perms }) => perms.can_view_teams, render: () => <p>Teams of the app</p> };

  it('shows Personen with the right to see people and a tab of the app only with its own right', async () => {
    showPage({ extraTabs: [teams] });
    expect(await screen.findByRole('tab', { name: 'People' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Teams' })).toBeNull();
    cleanup();

    showPage({ extraTabs: [teams] }, { user: withPerms({ can_view_users: true, can_view_teams: true }) });
    expect(await screen.findByRole('tab', { name: 'Teams' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Teams' }));
    const tab = screen.getByRole('tab', { name: 'Teams' });
    const panel = screen.getByRole('tabpanel', { name: 'Teams' });
    expect(tab.getAttribute('aria-controls')).toBe(panel.id);
    expect(within(panel).getByText('Teams of the app')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'People' }));
    await screen.findByText('Lina Exempel');
  });

  it('leaves the people out for somebody without the right and shows the tab of the app alone', async () => {
    showPage({ extraTabs: [teams] }, { user: withPerms({ can_view_teams: true }) });
    expect(await screen.findByText('Teams of the app')).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'People' })).toBeNull();
    expect(authApi.fetchUsersList).not.toHaveBeenCalled();
  });

  it('says so when there is no right at all', () => {
    showPage({ extraTabs: [teams] }, { user: withPerms({}) });
    expect(screen.getByText('You have no right to manage anything here.')).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('offers Einladen only with the right to send and the rule that allows it', async () => {
    showPage();
    expect(await screen.findByRole('button', { name: 'Invite' })).toBeTruthy();
    cleanup();

    authApi.fetchAuthPolicy.mockResolvedValue({ allow_admin_invite: false });
    showPage();
    await screen.findByText('Lina Exempel');
    await waitFor(() => expect(authApi.fetchAuthPolicy).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('button', { name: 'Invite' })).toBeNull();
    cleanup();

    // The rule allows it: only the missing right keeps the button away.
    authApi.fetchAuthPolicy.mockResolvedValue({ allow_admin_invite: true });
    showPage({}, { user: withPerms({ can_view_users: true, can_view_auth_policy: true }) });
    await screen.findByText('Lina Exempel');
    expect(screen.queryByRole('button', { name: 'Invite' })).toBeNull();
  });

  it.each([
    ['a failed read', () => authApi.fetchAuthPolicy.mockRejectedValueOnce(new Error('x'))],
    ['an answer without a yes or no', () => authApi.fetchAuthPolicy.mockResolvedValueOnce({ allow_admin_invite: 'yes' })],
  ])('warns about %s of the rules, offers no Einladen and reads them again on request', async (_label, fail) => {
    fail();
    showPage();
    expect(await screen.findByText('Whether inviting is possible could not be checked.')).toBeTruthy();
    await screen.findByText('Lina Exempel');
    expect(screen.queryByRole('button', { name: 'Invite' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Invite' })).toBeTruthy();
    expect(screen.queryByText('Whether inviting is possible could not be checked.')).toBeNull();
    expect(authApi.fetchAuthPolicy).toHaveBeenCalledTimes(2);
  });

  it('keeps the invitation hidden without permission to read the policy', async () => {
    showPage({}, { user: withPerms({ can_view_users: true, can_send_invites: true }) });
    await screen.findByText('Lina Exempel');
    expect(screen.queryByRole('button', { name: 'Invite' })).toBeNull();
    expect(authApi.fetchAuthPolicy).not.toHaveBeenCalled();
  });

  it('gives a superuser without single rights the people and the invitation', async () => {
    showPage({ groupColumn: false }, { user: { ...ADMIN, is_superuser: true, ui_permissions: undefined } });
    expect(await screen.findByRole('tab', { name: 'People' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Invite' })).toBeTruthy();
  });
});

describe('Verwaltung: the list', () => {
  it('searches by name or address', async () => {
    showPage();
    await screen.findByText('Lina Exempel');
    const search = screen.getByRole('textbox', { name: 'Search people' });

    fireEvent.change(search, { target: { value: 'exempel' } });
    expect(listedNames(screen)).toEqual(['Lina Exempel', 'Sam Exempel']);

    fireEvent.change(search, { target: { value: 'noemi.probe@' } });
    expect(listedNames(screen)).toEqual(['Noemi Probe']);
  });

  it('filters to the people who never signed in and marks them Eingeladen', async () => {
    showPage();
    await screen.findByText('Lina Exempel');
    await choose(/Filter people/, 'Never signed in');

    expect(listedNames(screen)).toEqual(['Noemi Probe', 'Sam Exempel']);
    screen.getAllByRole('listitem').forEach((item) => expect(within(item).getByText('Invited')).toBeTruthy());
  });

  it('sorts by name, role and last sign-in in both directions, never signed in last', async () => {
    showPage();
    await screen.findByText('Lina Exempel');
    expect(listedNames(screen)).toEqual(['Jonas Vorlage', 'Lina Exempel', 'Mia Muster', 'Noemi Probe', 'Sam Exempel']);

    expect(screen.getByRole('button', { name: 'Name: sorted ascending' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sort by Role' })).toBeTruthy();

    sortBy('Name');
    expect(listedNames(screen)).toEqual(['Sam Exempel', 'Noemi Probe', 'Mia Muster', 'Lina Exempel', 'Jonas Vorlage']);
    expect(screen.getByRole('button', { name: 'Name: sorted descending' })).toBeTruthy();

    sortBy('Last signed in');
    expect(listedNames(screen)).toEqual(['Lina Exempel', 'Mia Muster', 'Jonas Vorlage', 'Noemi Probe', 'Sam Exempel']);
    sortBy('Last signed in');
    expect(listedNames(screen)).toEqual(['Jonas Vorlage', 'Mia Muster', 'Lina Exempel', 'Noemi Probe', 'Sam Exempel']);

    sortBy('Role');
    expect(listedNames(screen)).toEqual(['Jonas Vorlage', 'Lina Exempel', 'Mia Muster', 'Noemi Probe', 'Sam Exempel']);
    sortBy('Role');
    expect(listedNames(screen)).toEqual(['Mia Muster', 'Noemi Probe', 'Sam Exempel', 'Jonas Vorlage', 'Lina Exempel']);
  });

  it('pages with the range and the total and lets the rows per page be chosen', async () => {
    authApi.fetchUsersList.mockImplementation(async () => sixty());
    showPage();
    await screen.findByText('P01 Test');
    expect(screen.getByText('1 to 25 of 60')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(25);

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByText('26 to 50 of 60')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByText('51 to 60 of 60')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    expect(screen.getByRole('button', { name: 'Next page' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(screen.getByText('26 to 50 of 60')).toBeTruthy();

    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'People per page' }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['25', '50', '100']);
    fireEvent.click(screen.getByRole('option', { name: '50' }));
    expect(screen.getByText('1 to 50 of 60')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(50);
  });

  it('returns to the first page after a search, a filter or another sorting', async () => {
    // 80 people, half of them never signed in: the filtered list still has a second page.
    authApi.fetchUsersList.mockImplementation(async () => Array.from({ length: 80 }, (_unused, index) => person(
      index + 1, `P${String(index + 1).padStart(2, '0')}`, 'Test', 'member', index % 2 ? '2026-12-10T09:30:00Z' : null,
    )));
    showPage();
    await screen.findByText('P01 Test');
    const nextPage = () => fireEvent.click(screen.getByRole('button', { name: 'Next page' }));

    nextPage();
    expect(screen.getByText('26 to 50 of 80')).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search people' }), { target: { value: 'test' } });
    expect(screen.getByText('1 to 25 of 80')).toBeTruthy();

    nextPage();
    await choose(/Filter people/, 'Never signed in');
    expect(screen.getByText('1 to 25 of 40')).toBeTruthy();

    nextPage();
    expect(screen.getByText('26 to 40 of 40')).toBeTruthy();
    sortBy('Name');
    expect(screen.getByText('1 to 25 of 40')).toBeTruthy();
  });

  it('turns the sorting into a selection on a phone', async () => {
    stubViewport(true);
    showPage();
    await screen.findByText('Lina Exempel');
    expect(screen.queryByRole('button', { name: sortHeader('Name') })).toBeNull();

    await choose(/Sort/, 'Last signed in');
    expect(listedNames(screen)).toEqual(['Lina Exempel', 'Mia Muster', 'Jonas Vorlage', 'Noemi Probe', 'Sam Exempel']);
    expect(within(screen.getAllByRole('listitem')[3]).getByText('Invited')).toBeTruthy();
  });
});

describe("Verwaltung: the app's own columns in the list", () => {
  it('shows them with their heading and searches what they declare', async () => {
    const team = {
      key: 'team',
      label: 'Team',
      renderCell: ({ user }) => `Team of ${user.first_name}`,
      getSearchValue: ({ user }) => (user.first_name === 'Mia' ? 'Blue group' : 'Red group'),
    };
    showPage({ extraColumns: [team] });
    expect(await screen.findByText('Team of Lina')).toBeTruthy();
    expect(screen.getByText('Team')).toBeTruthy();

    fireEvent.change(screen.getByRole('textbox', { name: 'Search people' }), { target: { value: 'blue' } });
    expect(listedNames(screen)).toEqual(['Mia Muster']);
  });
});

describe('Verwaltung: role names and initials', () => {
  const people = [
    person(1, 'Ada', 'Test', 'zebra'),
    person(2, 'Ben', 'Test', 'coach'),
    person(3, 'Cleo', 'Test', 'student'),
  ];
  beforeEach(() => { authApi.fetchUsersList.mockImplementation(async () => people); });

  it("shows the package's name, the app's name or the code, and sorts by what is shown", async () => {
    showPage({ roleLabels: { coach: 'Trainer' } });
    await screen.findByText('Ada Test');
    const [ada, ben, cleo] = screen.getAllByRole('listitem');
    expect(within(ada).getByText('zebra')).toBeTruthy();
    expect(within(ben).getByText('Trainer')).toBeTruthy();
    expect(within(cleo).getByText('Student')).toBeTruthy();

    // By code it would be coach, student, zebra.
    sortBy('Role');
    expect(listedNames(screen)).toEqual(['Cleo Test', 'Ben Test', 'Ada Test']);
  });

  it('begins each wide row with decorative initials, a row on a phone without', async () => {
    showPage();
    await screen.findByText('Ada Test');
    expect(screen.getByText('AT').closest('[aria-hidden="true"]')).toBeTruthy();
    cleanup();

    stubViewport(true);
    showPage();
    await screen.findByText('Ada Test');
    expect(screen.queryByText('AT')).toBeNull();
  });
});

describe('Verwaltung: sorting by a column of the app', () => {
  const points = { Lina: 10, Mia: 9, Noemi: 100, Jonas: 2, Sam: 30 };
  const column = {
    key: 'points', label: 'Points', renderCell: ({ user }) => points[user.first_name], sortValue: ({ user }) => points[user.first_name],
  };

  it('sorts by the heading in both directions', async () => {
    showPage({ extraColumns: [column, { key: 'note', label: 'Note', sortable: false, renderCell: () => '-' }] });
    await screen.findByText('Lina Exempel');
    expect(screen.queryByRole('button', { name: sortHeader('Note') })).toBeNull();

    sortBy('Points');
    expect(listedNames(screen)).toEqual(['Jonas Vorlage', 'Mia Muster', 'Lina Exempel', 'Sam Exempel', 'Noemi Probe']);
    sortBy('Points');
    expect(listedNames(screen)).toEqual(['Noemi Probe', 'Sam Exempel', 'Lina Exempel', 'Mia Muster', 'Jonas Vorlage']);
  });

  it('names the column of a value in a wide row', async () => {
    showPage({ extraColumns: [column] });
    await screen.findByText('Lina Exempel');
    const row = screen.getAllByRole('listitem')[0];
    expect(row.textContent).toContain('Role: ');
    expect(row.textContent).toContain('Last signed in: ');
    expect(row.textContent).toContain('Points: 2');
  });
});

describe('ordering the values of a column of the app', () => {
  const ordered = (values, direction = 'asc') => sortPeople(
    values.map((value, index) => ({ id: index, first_name: `P${index}`, value })),
    'column:value',
    direction,
    { valueOf: (user) => user.value },
  ).map((user) => user.value);

  it('puts empty values first and orders text with its numbers by size', () => {
    expect(ordered(['b', null, 'a10', '', 'a9', undefined])).toEqual([null, '', undefined, 'a9', 'a10', 'b']);
  });

  it('orders mixed types as text, whatever order they arrive in', () => {
    expect(ordered(['x', 10, 'a', 5])).toEqual([5, 10, 'a', 'x']);
    expect(ordered([5, 'a', 10, 'x'])).toEqual([5, 10, 'a', 'x']);
    expect(ordered([5, 'a', 10, 'x'], 'desc')).toEqual(['x', 'a', 10, 5]);
  });
});

describe('the exported list with a loader of the app', () => {
  const list = (props) => <PeopleList currentUser={ADMIN} {...props} />;

  it('reads once per selection, and another key starts anew without a late answer of the old one', async () => {
    let late;
    const first = vi.fn().mockResolvedValueOnce([person(1, 'Ada', 'Test')])
      .mockImplementationOnce(() => new Promise((resolve) => { late = resolve; }));
    const second = vi.fn(async () => [person(2, 'Ben', 'Test')]);
    // A new function on every render must not read again.
    const view = (load, usersKey, refreshTrigger = 0) => list({
      loadUsers: () => load(), usersKey, refreshTrigger,
    });
    const { rerenderPeople } = renderPeople(view(first, 'a'), { i18n });
    await screen.findByText('Ada Test');
    rerenderPeople(view(first, 'a'));
    expect(first).toHaveBeenCalledTimes(1);

    rerenderPeople(view(first, 'a', 1));
    rerenderPeople(view(second, 'b', 1));
    expect(screen.queryByText('Ada Test')).toBeNull();
    await screen.findByText('Ben Test');

    await act(async () => late([person(3, 'Cleo', 'Test')]));
    expect(screen.queryByText('Cleo Test')).toBeNull();
    expect(screen.getByText('Ben Test')).toBeTruthy();
    expect(second).toHaveBeenCalledTimes(1);
    expect(authApi.fetchUsersList).not.toHaveBeenCalled();
  });
});

describe('the list in a narrow container on a wide screen', () => {
  afterEach(() => { delete globalThis.ResizeObserver; });

  let resize;
  beforeEach(() => {
    globalThis.ResizeObserver = class {
      constructor(callback) { resize = callback; }
      observe() {}
      disconnect() {}
    };
  });

  it('falls back to the default sorting from a column of the app', async () => {
    const points = { Lina: 10, Mia: 9, Noemi: 100, Jonas: 2, Sam: 30 };
    const column = {
      key: 'points', label: 'Points', renderCell: () => null, sortValue: ({ user }) => points[user.first_name],
    };
    renderPeople(<PeopleList currentUser={ADMIN} extraColumns={[column]} />, { i18n });
    await screen.findByText('Lina Exempel');
    sortBy('Points');
    expect(listedNames(screen)).toEqual(['Jonas Vorlage', 'Mia Muster', 'Lina Exempel', 'Sam Exempel', 'Noemi Probe']);

    act(() => resize([{ contentRect: { width: 420 } }]));
    expect(listedNames(screen)).toEqual(['Jonas Vorlage', 'Lina Exempel', 'Mia Muster', 'Noemi Probe', 'Sam Exempel']);
    expect(screen.getByRole('combobox', { name: /Sort/ }).textContent).toBe('Name');
  });

  it('takes its narrow form', async () => {
    // The list alone: the page's tabs observe sizes too.
    renderPeople(<PeopleList currentUser={ADMIN} />, { i18n });
    await screen.findByText('Lina Exempel');
    expect(screen.getByRole('button', { name: sortHeader('Name') })).toBeTruthy();

    act(() => resize([{ contentRect: { width: 420 } }]));
    expect(screen.queryByRole('button', { name: sortHeader('Name') })).toBeNull();
    expect(screen.getByRole('combobox', { name: /Sort/ })).toBeTruthy();
  });
});

describe('Verwaltung: loading, empty and failed states', () => {
  it('shows that the list is being read', async () => {
    let finish;
    authApi.fetchUsersList.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    showPage();
    expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeTruthy();
    expect(screen.queryByText('No people yet.')).toBeNull();

    finish(FIVE);
    expect(await screen.findByText('Lina Exempel')).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('tells an empty list from a search without result', async () => {
    authApi.fetchUsersList.mockResolvedValue([]);
    showPage();
    expect(await screen.findByText('No people yet.')).toBeTruthy();
    cleanup();

    authApi.fetchUsersList.mockImplementation(async () => FIVE);
    showPage();
    await screen.findByText('Lina Exempel');
    fireEvent.change(screen.getByRole('textbox', { name: 'Search people' }), { target: { value: 'zzz' } });
    expect(screen.getByText('No person found.')).toBeTruthy();
  });

  it('shows a failed read with a way to try again', async () => {
    authApi.fetchUsersList.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'Auth.USER_LIST_FAILED' }));
    showPage();
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('listitem')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Lina Exempel')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Verwaltung: opening a person and inviting', () => {
  it.each(['person', 'invitation'])('clears the open %s and reloads the list when the account changes', async (panel) => {
    const page = <PeoplePage />;
    const { rerenderPeople } = renderPeople(page, { i18n });
    await screen.findByText('Lina Exempel');
    fireEvent.click(panel === 'person' ? screen.getByText('Mia Muster') : await screen.findByRole('button', { name: 'Invite' }));
    await screen.findByRole('dialog');

    authApi.fetchUsersList.mockResolvedValueOnce([person(9, 'New', 'Person')]);
    rerenderPeople(page, { ...ADMIN, id: 10 });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Lina Exempel')).toBeNull();
    expect(await screen.findByText('New Person')).toBeTruthy();
    await screen.findByRole('button', { name: 'Invite' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('reads the exported list anew for another account and keeps no row of the previous one', async () => {
    const list = (user) => <PeopleList currentUser={user} />;
    const { rerenderPeople } = renderPeople(list(ADMIN), { i18n });
    await screen.findByText('Lina Exempel');

    authApi.fetchUsersList.mockResolvedValueOnce([person(9, 'New', 'Person')]);
    rerenderPeople(list({ ...ADMIN, id: 10 }));

    expect(screen.queryByText('Lina Exempel')).toBeNull();
    expect(await screen.findByText('New Person')).toBeTruthy();
  });

  it('keeps the open invitation, draft and results when the same account refreshes', async () => {
    authApi.sendAdminInvite.mockResolvedValue({});
    const page = <PeoplePage />;
    const { rerenderPeople } = renderPeople(page, { i18n });
    fireEvent.click(await screen.findByRole('button', { name: 'Invite' }));
    const panel = within(await screen.findByRole('dialog'));
    const addresses = panel.getByRole('textbox', { name: 'Email addresses' });
    fireEvent.change(addresses, { target: { value: 'mia@example.org' } });
    fireEvent.click(panel.getByRole('button', { name: 'Send invitation' }));
    await panel.findByText('1 of 1 sent');
    fireEvent.change(addresses, { target: { value: 'draft@example.org' } });

    rerenderPeople(page, { ...ADMIN });

    const refreshed = within(await screen.findByRole('dialog'));
    expect(refreshed.getByRole('textbox', { name: 'Email addresses' }).value).toBe('draft@example.org');
    expect(refreshed.getByText('1 of 1 sent')).toBeTruthy();
    expect(authApi.fetchAuthPolicy).toHaveBeenCalledTimes(1);
  });

  it('opens a person at the side on a click and again on arrival by id', async () => {
    showPage();
    fireEvent.click(await screen.findByText('Mia Muster'));
    const panel = await screen.findByRole('dialog');
    expect(within(panel).getByRole('heading', { name: 'Mia Muster' })).toBeTruthy();
    cleanup();

    showPage({ initialPersonId: 3 });
    expect(await screen.findByRole('heading', { name: 'Noemi Probe' })).toBeTruthy();
    expect(screen.getByText('Never signed in')).toBeTruthy();
  });

  it('opens the invitation at the side and reads the list again after a send', async () => {
    authApi.sendAdminInvite.mockResolvedValue({});
    showPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Invite' }));
    const panel = await screen.findByRole('dialog');
    fireEvent.change(within(panel).getByRole('textbox', { name: 'Email addresses' }), { target: { value: 'neu@example.org' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Send invitation' }));

    await waitFor(() => expect(authApi.fetchUsersList).toHaveBeenCalledTimes(2));
    expect(authApi.sendAdminInvite).toHaveBeenCalledWith('neu@example.org');
  });

  it('closes the panel and reads the list again after a saved person', async () => {
    authApi.updateUserRole.mockResolvedValue({});
    showPage({ initialPersonId: 2 });
    const panel = await screen.findByRole('dialog');

    fireEvent.mouseDown(within(panel).getByRole('combobox', { name: /Role/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Administration' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));

    await panelGone();
    expect(authApi.updateUserRole).toHaveBeenCalledWith(2, 'admin');
    expect(authApi.fetchUsersList).toHaveBeenCalledTimes(2);
  });

  it('closes the panel and reads the list again after a deleted person', async () => {
    authApi.deleteUser.mockResolvedValue(undefined);
    showPage({ initialPersonId: 2 });
    await screen.findByRole('dialog');

    await confirmDelete();

    await panelGone();
    expect(authApi.deleteUser).toHaveBeenCalledWith(2);
    expect(authApi.fetchUsersList).toHaveBeenCalledTimes(2);
  });

  it('hands the conditions and the own actions of the app to the person', async () => {
    const onClick = vi.fn().mockResolvedValue(undefined);
    const onChangeRole = vi.fn().mockResolvedValue(undefined);
    const onDeleteUser = vi.fn().mockResolvedValue(undefined);
    const props = {
      canEditUser: ({ targetUser }) => targetUser.id !== 3,
      canDeleteUser: () => true,
      onChangeRole,
      onDeleteUser,
      extraRowActions: [{ key: 'inspect', label: 'Inspect', onClick }],
    };

    // Not to be edited, but to be deleted: both conditions differ from the default rule.
    showPage({ ...props, initialPersonId: 3 });
    await screen.findByRole('dialog');
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Delete person' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Inspect' }));
    await waitFor(() => expect(onClick).toHaveBeenCalledWith(expect.objectContaining({ canEdit: false })));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Delete person' }).disabled).toBe(false));
    await confirmDelete();
    await waitFor(() => expect(onDeleteUser).toHaveBeenCalledWith(expect.objectContaining({ userId: 3 })));
    expect(authApi.deleteUser).not.toHaveBeenCalled();
    cleanup();

    showPage({ ...props, initialPersonId: 2 });
    const panel = await screen.findByRole('dialog');
    fireEvent.mouseDown(within(panel).getByRole('combobox', { name: /Role/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Administration' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onChangeRole).toHaveBeenCalledWith(expect.objectContaining({ userId: 2, newRole: 'admin' })));
    expect(authApi.updateUserRole).not.toHaveBeenCalled();
    cleanup();

    showPage({ ...props, showDeleteAction: false, initialPersonId: 2 });
    await screen.findByRole('dialog');
    expect(screen.queryByRole('button', { name: 'Delete person' })).toBeNull();
  });

  it('offers the usual roles when neither the app nor the person names any', async () => {
    showPage({ initialPersonId: 2 }, { user: { ...ADMIN, available_roles: undefined } });
    const panel = await screen.findByRole('dialog');

    fireEvent.mouseDown(within(panel).getByRole('combobox', { name: /Role/ }));
    expect((await screen.findAllByRole('option')).map((option) => option.textContent))
      .toEqual(['Member', 'No role', 'Student', 'Teacher', 'Administration']);
  });
});

describe('Verwaltung: sending an invitation again', () => {
  const inviteFields = [{ key: 'team', label: 'Team', options: ['Blue'] }];
  async function sendAgain(props) {
    showPage({ ...props, initialPersonId: 3 });
    fireEvent.click(await screen.findByRole('button', { name: 'Send invitation again' }));
    await screen.findByText('Invitation sent.');
  }

  beforeEach(() => { authApi.sendAdminInvite.mockResolvedValue({}); });

  it("uses the app's way of sending again when it gave one", async () => {
    const resendInvite = vi.fn().mockResolvedValue(undefined);
    const inviteFn = vi.fn().mockResolvedValue({});
    await sendAgain({ resendInvite, inviteFn, inviteFields });

    expect(resendInvite).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }));
    expect(inviteFn).not.toHaveBeenCalled();
    expect(authApi.sendAdminInvite).not.toHaveBeenCalled();
  });

  it("uses the app's way of inviting when it declares no fields", async () => {
    const inviteFn = vi.fn().mockResolvedValue({});
    await sendAgain({ inviteFn });

    expect(inviteFn).toHaveBeenCalledWith('noemi.probe@example.org', {});
    expect(authApi.sendAdminInvite).not.toHaveBeenCalled();
  });

  it("sends the server's invitation when the app's way of inviting needs fields", async () => {
    const inviteFn = vi.fn().mockResolvedValue({});
    await sendAgain({ inviteFn, inviteFields });

    expect(authApi.sendAdminInvite).toHaveBeenCalledWith('noemi.probe@example.org');
    expect(inviteFn).not.toHaveBeenCalled();
  });
});
