// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';

const authApi = vi.hoisted(() => ({
  fetchUsersList: vi.fn(),
  updateUserRole: vi.fn(),
  deleteUser: vi.fn(),
  sendAdminInvite: vi.fn(),
  fetchInviteLink: vi.fn(),
  fetchAuthPolicy: vi.fn(),
}));
vi.mock('../src/auth/authApi', () => authApi);

import { PeopleList } from '../src/people/PeopleList';
import { PeoplePage } from '../src/people/PeoplePage';
import { PersonPanel } from '../src/people/PersonPanel';
import { makeApi } from './billingTestKit';
import {
  ADMIN, FIVE, lina, makePeopleI18n, mia, noemi, renderPeople, sixty, stubClipboard,
} from './peopleTestUtils';

let i18n;
let onChanged;
let onClose;
beforeEach(async () => {
  vi.clearAllMocks();
  i18n = await makePeopleI18n('en');
  onChanged = vi.fn();
  onClose = vi.fn();
  authApi.updateUserRole.mockResolvedValue({});
  authApi.deleteUser.mockResolvedValue(undefined);
  authApi.sendAdminInvite.mockResolvedValue({});
});
afterEach(() => {
  cleanup();
  delete window.ClipboardItem;
});

const LINK = 'https://example.org/invite/secret-token';
// jsdom's Blob has no text().
const blobText = (blob) => new Promise((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.readAsText(blob);
});

// Like WebKit: the clipboard takes an item whose text is still on its way.
function stubItemClipboard() {
  const copied = [];
  window.ClipboardItem = class {
    constructor(items) { this.items = items; }
  };
  const write = vi.fn(async ([item]) => { copied.push(await blobText(await item.items['text/plain'])); });
  const writeText = vi.fn();
  Object.defineProperty(navigator, 'clipboard', { value: { write, writeText }, configurable: true });
  return { copied, write, writeText };
}

const showPerson = (user, props = {}) => renderPeople(
  <PersonPanel user={user} currentUser={ADMIN} roles={['member', 'admin']} onChanged={onChanged} onClose={onClose} {...props} />,
  { i18n },
);
const refusal = (code) => Object.assign(new Error('refused'), { code });
const button = (name) => screen.getByRole('button', { name });

async function chooseRole(option) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Role/ }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

describe('a person: role', () => {
  it('just closes on Speichern when nothing changed', () => {
    showPerson(mia);
    fireEvent.click(button('Save'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(authApi.updateUserRole).not.toHaveBeenCalled();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('changes the role only on Speichern and reads the list again afterwards', async () => {
    showPerson(mia);

    await chooseRole('Administration');
    expect(authApi.updateUserRole).not.toHaveBeenCalled();
    fireEvent.click(button('Save'));

    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(authApi.updateUserRole).toHaveBeenCalledWith(2, 'admin');
  });

  it("uses the app's own way of changing a role instead of the server call", async () => {
    const onChangeRole = vi.fn().mockResolvedValue(undefined);
    showPerson(mia, { onChangeRole, extraContext: { team: 7 } });
    await chooseRole('Administration');
    fireEvent.click(button('Save'));

    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(onChangeRole).toHaveBeenCalledWith(expect.objectContaining({ userId: 2, newRole: 'admin', extraContext: { team: 7 } }));
    expect(authApi.updateUserRole).not.toHaveBeenCalled();
  });

  it('shows a role that may not be changed instead of offering it', () => {
    const canEditUser = vi.fn(() => false);
    showPerson(mia, { canEditUser, extraContext: { team: 7 } });

    expect(canEditUser).toHaveBeenCalledWith({ targetUser: mia, currentUser: ADMIN, extraContext: { team: 7 } });
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getByText('Member')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete person' })).toBeNull();
  });

  it('keeps the default limits: a teacher edits a student but not a teacher', () => {
    const teacher = { id: 9, role: 'teacher', email: 'tea@example.org', first_name: 'Tea', last_name: 'Cher' };
    showPerson({ ...mia, role: 'teacher' }, { currentUser: teacher });
    expect(screen.queryByRole('combobox')).toBeNull();
    cleanup();

    showPerson({ ...mia, role: 'student' }, { currentUser: teacher });
    expect(screen.getByRole('combobox', { name: /Role/ })).toBeTruthy();
  });

  it('shows what the app adds: its own columns and actions', async () => {
    const onClick = vi.fn().mockResolvedValue(undefined);
    showPerson(mia, {
      extraColumns: [{ key: 'team', label: 'Team', renderCell: ({ user }) => `Team of ${user.first_name}` }],
      extraRowActions: [
        { key: 'inspect', label: 'Inspect', onClick },
        { key: 'hidden', label: 'Hidden', onClick, visible: () => false },
      ],
    });
    expect(screen.getByText('Team of Mia')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Hidden' })).toBeNull();
    fireEvent.click(button('Inspect'));
    await waitFor(() => expect(onClick).toHaveBeenCalledWith(expect.objectContaining({ user: mia, canEdit: true })));
  });
});

describe('a person: role names and reading again from an action', () => {
  it("offers the roles by name, the app's name first", async () => {
    showPerson(mia, { roles: ['member', 'coach', 'zebra'], roleLabels: { coach: 'Trainer' } });
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Role/ }));

    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual(['Member', 'Trainer', 'zebra']);
  });

  it('keeps the panel open and hands the action the new list', async () => {
    let finish;
    authApi.fetchUsersList
      .mockResolvedValueOnce(FIVE)
      .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const received = vi.fn();
    const action = { key: 'move', label: 'Move', onClick: async ({ reloadUsers }) => received(await reloadUsers()) };
    renderPeople(<PeoplePage extraRowActions={[action]} initialPersonId={2} groupColumn={false} />, {
      i18n, user: { ...ADMIN, ui_permissions: { can_view_users: true } },
    });
    await screen.findByRole('dialog');

    fireEvent.click(button('Move'));
    expect(button('Move').disabled).toBe(true);
    expect(received).not.toHaveBeenCalled();

    await act(async () => finish(FIVE.map((entry) => (entry.id === 2 ? { ...entry, role: 'admin' } : entry))));

    await waitFor(() => expect(button('Move').disabled).toBe(false));
    expect(received).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ id: 2, role: 'admin' })]));
    const panel = screen.getByRole('dialog');
    expect(within(panel).getByRole('combobox', { name: /Role/ }).textContent).toBe('Administration');
  });

  const showWithAction = (onClick) => renderPeople(
    <PeoplePage extraRowActions={[{ key: 'move', label: 'Move', onClick }]} initialPersonId={2} groupColumn={false} />,
    { i18n, user: { ...ADMIN, ui_permissions: { can_view_users: true } } },
  );

  it('stays busy when the list is read again while the action still runs', async () => {
    authApi.fetchUsersList
      .mockResolvedValueOnce(FIVE)
      .mockResolvedValueOnce(FIVE.map((entry) => (entry.id === 2 ? { ...entry, role: 'admin' } : { ...entry })));
    let finish;
    showWithAction(async ({ reloadUsers }) => {
      await reloadUsers();
      await new Promise((resolve) => { finish = resolve; });
    });
    await screen.findByRole('dialog');

    fireEvent.click(button('Move'));
    // The new list has reached the panel, and the action has not ended yet.
    await waitFor(() => expect(screen.getByRole('combobox', { name: /Role/ }).textContent).toBe('Administration'));
    await waitFor(() => expect(finish).toBeDefined());
    expect(button('Move').disabled).toBe(true);

    await act(async () => finish());
    expect(button('Move').disabled).toBe(false);
  });

  it('keeps a person open who is no longer in the new list', async () => {
    authApi.fetchUsersList
      .mockResolvedValueOnce(FIVE)
      .mockResolvedValueOnce(FIVE.filter((entry) => entry.id !== 2));
    showWithAction(({ reloadUsers }) => reloadUsers());
    await screen.findByRole('dialog');

    fireEvent.click(button('Move'));

    await waitFor(() => expect(document.querySelectorAll('[data-person-open]')).toHaveLength(4));
    await waitFor(() => expect(button('Move').disabled).toBe(false));
    expect(within(screen.getByRole('dialog')).getByRole('heading', { name: 'Mia Muster' })).toBeTruthy();
  });
});

describe('a person: deleting', () => {
  it('asks first and deletes only after the answer', async () => {
    showPerson(mia);
    fireEvent.click(button('Delete person'));
    const question = await screen.findByText('Do you really want to delete Mia Muster?');
    expect(authApi.deleteUser).not.toHaveBeenCalled();

    fireEvent.click(within(question.closest('[role="dialog"]')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByText('Do you really want to delete Mia Muster?')).toBeNull());
    expect(authApi.deleteUser).not.toHaveBeenCalled();

    fireEvent.click(button('Delete person'));
    const again = await screen.findByText('Do you really want to delete Mia Muster?');
    fireEvent.click(within(again.closest('[role="dialog"]')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(authApi.deleteUser).toHaveBeenCalledWith(2);
  });

  it("uses the app's own deletion and its conditions", async () => {
    const onDeleteUser = vi.fn().mockResolvedValue(undefined);
    showPerson(mia, { onDeleteUser });
    fireEvent.click(button('Delete person'));
    fireEvent.click(within((await screen.findByText(/really want to delete/)).closest('[role="dialog"]')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(onDeleteUser).toHaveBeenCalledWith(expect.objectContaining({ userId: 2 })));
    expect(authApi.deleteUser).not.toHaveBeenCalled();
    cleanup();

    showPerson(mia, { canDeleteUser: () => false });
    expect(screen.queryByRole('button', { name: 'Delete person' })).toBeNull();
    expect(screen.getByRole('combobox', { name: /Role/ })).toBeTruthy();
    cleanup();

    showPerson(mia, { showDeleteAction: false });
    expect(screen.queryByRole('button', { name: 'Delete person' })).toBeNull();
    cleanup();

    showPerson(lina);
    expect(screen.queryByRole('button', { name: 'Delete person' })).toBeNull();
  });
});

describe('a person who never signed in', () => {
  it('offers the invitation again and its link only for somebody who never signed in', () => {
    showPerson(mia);
    expect(screen.queryByRole('button', { name: 'Send invitation again' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull();
    cleanup();

    showPerson(noemi);
    expect(button('Send invitation again')).toBeTruthy();
    expect(button('Copy link')).toBeTruthy();
  });

  it('sends the invitation once even when clicked twice', async () => {
    let finish;
    authApi.sendAdminInvite.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    showPerson(noemi);
    fireEvent.click(button('Send invitation again'));
    fireEvent.click(button('Send invitation again'));
    finish({});

    expect(await screen.findByText('Invitation sent.')).toBeTruthy();
    expect(authApi.sendAdminInvite).toHaveBeenCalledTimes(1);
    expect(authApi.sendAdminInvite).toHaveBeenCalledWith('noemi.probe@example.org');
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("fetches the link on the click, hands it to the clipboard and does not show it", async () => {
    const writeText = stubClipboard();
    authApi.fetchInviteLink.mockResolvedValue('https://example.org/invite/secret-token');
    showPerson(noemi);
    expect(authApi.fetchInviteLink).not.toHaveBeenCalled();

    fireEvent.click(button('Copy link'));
    expect(await screen.findByText('Invitation link copied.')).toBeTruthy();
    expect(authApi.fetchInviteLink).toHaveBeenCalledWith(3);
    expect(writeText).toHaveBeenCalledWith('https://example.org/invite/secret-token');
    expect(document.body.textContent).not.toContain('secret-token');

    fireEvent.click(button('Copy link'));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
    expect(authApi.fetchInviteLink.mock.calls).toEqual([[3], [3]]);
  });

  it('says that the link was not copied when the clipboard refuses', async () => {
    stubClipboard().mockRejectedValue(new Error('denied'));
    authApi.fetchInviteLink.mockResolvedValue(LINK);
    showPerson(noemi);
    fireEvent.click(button('Copy link'));

    expect(await screen.findByText('The link could not be copied.')).toBeTruthy();
    expect(screen.queryByText('Invitation link copied.')).toBeNull();
  });

  it('asks the clipboard while the click is handled where it takes a text that is still coming', async () => {
    const { copied, write, writeText } = stubItemClipboard();
    let answer;
    authApi.fetchInviteLink.mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
    showPerson(noemi);
    fireEvent.click(button('Copy link'));
    // Before the server has answered: later the browser would no longer allow it.
    expect(write).toHaveBeenCalledTimes(1);

    answer(LINK);
    expect(await screen.findByText('Invitation link copied.')).toBeTruthy();
    expect(copied).toEqual([LINK]);
    expect(writeText).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain('secret-token');
  });

  it('shows the refusal of the server there too', async () => {
    const { write, writeText } = stubItemClipboard();
    authApi.fetchInviteLink.mockRejectedValue(refusal('Auth.USE_PASSWORD_RESET'));
    showPerson(noemi);
    fireEvent.click(button('Copy link'));

    expect(await screen.findByText(/has already signed in/)).toBeTruthy();
    expect(write).toHaveBeenCalledTimes(1);
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.queryByText('The link could not be copied.')).toBeNull();
  });

  it('offers neither without the right to invite', () => {
    showPerson(noemi, { currentUser: { ...ADMIN, ui_permissions: { can_view_users: true } } });
    expect(screen.getByText('Never signed in')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Send invitation again' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull();
  });

  it('offers only the link where admins may not invite', () => {
    showPerson(noemi, { canInvite: false });
    expect(screen.queryByRole('button', { name: 'Send invitation again' })).toBeNull();
    expect(button('Copy link')).toBeTruthy();
  });
});

describe('a person: while an action runs', () => {
  const tryToLeave = () => {
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(document.querySelector('.MuiBackdrop-root'));
  };

  it('cannot be closed', async () => {
    let finish;
    authApi.updateUserRole.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    showPerson(mia);
    await chooseRole('Administration');
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));

    expect(screen.getByRole('progressbar', { name: 'Saving' })).toBeTruthy();
    expect(button('Cancel').disabled).toBe(true);
    expect(button('Close').disabled).toBe(true);
    tryToLeave();
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => finish({}));
    expect(button('Cancel').disabled).toBe(false);
    expect(button('Close').disabled).toBe(false);
    tryToLeave();
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('a person: refusals of the server', () => {
  it('shows a refused role and stays open', async () => {
    authApi.updateUserRole.mockRejectedValue(refusal('Auth.RANK_INSUFFICIENT'));
    showPerson(mia);
    await chooseRole('Administration');
    fireEvent.click(button('Save'));

    expect(await screen.findByText('Your role is not high enough for this.')).toBeTruthy();
    expect(onChanged).not.toHaveBeenCalled();
    expect(button('Save').disabled).toBe(false);
  });

  it('says that a link is no longer possible after a first sign-in, and a refused deletion', async () => {
    authApi.fetchInviteLink.mockRejectedValue(refusal('Auth.USE_PASSWORD_RESET'));
    showPerson(noemi);
    fireEvent.click(button('Copy link'));
    expect(await screen.findByText(/has already signed in/)).toBeTruthy();
    cleanup();

    authApi.deleteUser.mockRejectedValue(refusal('Auth.RANK_INSUFFICIENT'));
    showPerson(mia);
    fireEvent.click(button('Delete person'));
    fireEvent.click(within((await screen.findByText(/really want to delete/)).closest('[role="dialog"]')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Your role is not high enough for this.')).toBeTruthy();
    expect(onChanged).not.toHaveBeenCalled();
  });
});

describe("the list: the app's own columns", () => {
  it('leaves a click on a control in a row to that control and opens the person beside it', async () => {
    authApi.fetchUsersList.mockResolvedValue(FIVE.map((entry) => ({ ...entry })));
    const groupApi = makeApi({
      listGroups: vi.fn(async () => ({ 1: 'operator', 2: 'privileged', 3: 'user', 4: 'user', 5: 'user' })),
    });
    const onNote = vi.fn();
    const onOpenPerson = vi.fn();
    const note = {
      key: 'note',
      label: 'Note',
      renderCell: ({ user }) => <button type="button" onClick={onNote}>Note {user.first_name}</button>,
    };
    renderPeople(
      <PeopleList currentUser={{ ...ADMIN, is_superuser: true }} groupApi={groupApi} extraColumns={[note]} onOpenPerson={onOpenPerson} />,
      { i18n },
    );

    const select = await screen.findByRole('combobox', { name: 'Group for Mia Muster' });
    const control = button('Note Mia');
    fireEvent.click(control);
    fireEvent.click(select);
    expect(onNote).toHaveBeenCalledTimes(1);
    expect(onOpenPerson).not.toHaveBeenCalled();

    fireEvent.click(control.closest('[role="listitem"]'));
    expect(onOpenPerson).toHaveBeenCalledTimes(1);
    expect(onOpenPerson).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
  });

  it('lets a column read the list again, which stays in place meanwhile', async () => {
    let finish;
    authApi.fetchUsersList
      .mockResolvedValueOnce(sixty())
      .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const column = {
      key: 'again',
      label: vi.fn(() => 'Again'),
      visible: vi.fn(() => true),
      renderCell: ({ user, reloadUsers }) => <button type="button" onClick={reloadUsers}>Reload {user.first_name}</button>,
    };
    renderPeople(<PeopleList currentUser={ADMIN} extraColumns={[column]} />, { i18n });

    fireEvent.click(await screen.findByRole('button', { name: 'Reload P02' }));
    expect(authApi.fetchUsersList).toHaveBeenCalledTimes(2);
    // The loading state would take the paging line away.
    expect(screen.getByText('1 to 25 of 60')).toBeTruthy();
    expect(button('Reload P02')).toBeTruthy();

    await act(async () => finish(sixty().slice(0, 30)));
    expect(screen.getByText('1 to 25 of 30')).toBeTruthy();
    const withReload = expect.objectContaining({ reloadUsers: expect.any(Function) });
    expect(column.visible).toHaveBeenCalledWith(withReload);
    expect(column.label).toHaveBeenCalledWith(withReload);
  });
});

describe('the list: the group column', () => {
  it('shows superusers the group of each person, leaves operators as text, and keeps a click on it from opening the person', async () => {
    authApi.fetchUsersList.mockResolvedValue(FIVE.map((entry) => ({ ...entry })));
    const groupApi = makeApi({
      listGroups: vi.fn(async () => ({ 1: 'operator', 2: 'privileged', 3: 'user', 4: 'user', 5: 'user' })),
      setGroup: vi.fn(async (userId, group) => ({ user_id: userId, group })),
    });
    const onOpenPerson = vi.fn();
    renderPeople(
      <PeopleList currentUser={{ ...ADMIN, is_superuser: true }} groupApi={groupApi} onOpenPerson={onOpenPerson} />,
      { i18n },
    );

    const select = await screen.findByRole('combobox', { name: 'Group for Mia Muster' });
    expect(select.textContent).toBe('Privileged');
    expect(screen.getByText('Operator')).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'Group for Lina Exempel' })).toBeNull();

    fireEvent.mouseDown(select);
    fireEvent.click(await screen.findByRole('option', { name: 'User' }));
    expect(onOpenPerson).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Mia Muster'));
    expect(onOpenPerson).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
  });

  it('shows no group column to somebody who is not a superuser', async () => {
    authApi.fetchUsersList.mockResolvedValue(FIVE.map((entry) => ({ ...entry })));
    const groupApi = makeApi({ listGroups: vi.fn(async () => ({})) });
    renderPeople(<PeopleList currentUser={ADMIN} groupApi={groupApi} />, { i18n });
    await screen.findByText('Mia Muster');
    expect(groupApi.listGroups).not.toHaveBeenCalled();
    expect(screen.queryByText('Group')).toBeNull();
  });
});
