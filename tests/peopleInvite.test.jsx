// @vitest-environment jsdom
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const authApi = vi.hoisted(() => ({ sendAdminInvite: vi.fn() }));
vi.mock('../src/auth/authApi', () => authApi);

import { splitAddresses } from '../src/auth/inviteAddresses';
import { InvitePanel } from '../src/people/InvitePanel';
import { makePeopleI18n, renderPeople } from './peopleTestUtils';

let i18n;
let onInvited;
let onClose;
beforeEach(async () => {
  vi.clearAllMocks();
  i18n = await makePeopleI18n('en');
  onInvited = vi.fn();
  onClose = vi.fn();
  authApi.sendAdminInvite.mockResolvedValue({});
});
afterEach(cleanup);

// The parts work without the page: only the panel is rendered here.
const showInvite = (props = {}) => renderPeople(<InvitePanel open onClose={onClose} onInvited={onInvited} {...props} />, { i18n });
const field = () => screen.getByRole('textbox', { name: 'Email addresses' });
const type = (text) => fireEvent.change(field(), { target: { value: text } });
const send = (label) => fireEvent.click(screen.getByRole('button', { name: label }));
const csvFile = (content) => {
  const file = new File([content], 'people.csv', { type: 'text/csv' });
  file.text = async () => content;
  return file;
};
const fileInput = () => document.querySelector('input[type="file"]');
const selectFile = (file) => fireEvent.change(fileInput(), { target: { files: [file] } });
const chooseFile = (content) => selectFile(csvFile(content));
const pendingCsv = () => {
  let finish;
  const file = csvFile('');
  file.text = () => new Promise((resolve) => { finish = resolve; });
  selectFile(file);
  return () => act(async () => finish('email\nlate@example.org'));
};

describe('inviting: addresses', () => {
  it('sends one invitation per address, separated by comma, semicolon or line, and says how many go out', async () => {
    showInvite();
    // With an empty field the button leads to the field and sends nothing.
    send('Send invitation');
    expect(document.activeElement).toBe(field());
    expect(authApi.sendAdminInvite).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();

    type('a@example.org, b@example.org;\nc@example.org');
    send('Send 3 invitations');

    const result = await screen.findByRole('status');
    expect(within(result).getByText('3 of 3 sent')).toBeTruthy();
    ['a@example.org', 'b@example.org', 'c@example.org'].forEach((address) => expect(within(result).getByText(address)).toBeTruthy());
    expect(authApi.sendAdminInvite.mock.calls.map(([address]) => address)).toEqual(['a@example.org', 'b@example.org', 'c@example.org']);
    expect(onInvited).toHaveBeenCalledTimes(1);
    expect(field().value).toBe('');
  });

  it('sends a repeated address once, whatever its case', async () => {
    showInvite();
    type('a@example.org, A@example.org\na@example.org');
    send('Send invitation');

    await screen.findByRole('status');
    expect(authApi.sendAdminInvite).toHaveBeenCalledTimes(1);
  });

  it('shows how far a send of several addresses is', async () => {
    const finish = [];
    authApi.sendAdminInvite.mockImplementation(() => new Promise((resolve) => { finish.push(resolve); }));
    showInvite();
    type('a@example.org, b@example.org');
    send('Send 2 invitations');
    expect(screen.getByText('0 of 2')).toBeTruthy();

    finish[0]({});
    expect(await screen.findByText('1 of 2')).toBeTruthy();
    await waitFor(() => expect(finish).toHaveLength(2));
    finish[1]({});
    expect(await screen.findByText('2 of 2 sent')).toBeTruthy();
  });

  it('does not send again while the first send runs', async () => {
    let finish;
    authApi.sendAdminInvite.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    showInvite();
    type('a@example.org');
    send('Send invitation');

    const sending = screen.getByRole('progressbar', { name: 'Sending' }).closest('button');
    expect(sending.disabled).toBe(true);
    fireEvent.click(sending);
    expect(screen.getByText('0 of 1')).toBeTruthy();
    finish({});
    await screen.findByRole('status');
    expect(authApi.sendAdminInvite).toHaveBeenCalledTimes(1);
  });

  it('keeps what is not an address in the field and does not send it', async () => {
    showInvite();
    type('a@example.org, nonsense');
    send('Send invitation');

    const result = await screen.findByRole('status');
    expect(within(result).getByText('Not a valid address.')).toBeTruthy();
    expect(authApi.sendAdminInvite).toHaveBeenCalledTimes(1);
    expect(field().value).toBe('nonsense');
  });

  it('sends the bare address of "Name <address>"', async () => {
    showInvite();
    type('Max Muster <Max@example.org>');
    send('Send invitation');

    await screen.findByRole('status');
    expect(authApi.sendAdminInvite.mock.calls).toEqual([['max@example.org']]);
  });

  it('splits words only when each could be an address', () => {
    expect(splitAddresses('Max Muster <max@example.org>; a@x.ch b@x.ch\tc@x.ch,d@x.ch\r\nno address'))
      .toEqual(['max@example.org', 'a@x.ch', 'b@x.ch', 'c@x.ch', 'd@x.ch', 'no address']);
    expect(splitAddresses('Max max@example.org')).toEqual(['max max@example.org']);
  });

  it('strips surrounding quotes before deduplicating addresses', () => {
    expect(splitAddresses('"Mia@example.org", mia@example.org; "other@example.org"'))
      .toEqual(['mia@example.org', 'other@example.org']);
  });
});

describe('inviting: leaving the panel', () => {
  // The header has a close button too; both do the same.
  const closeButton = () => screen.getAllByRole('button', { name: 'Close' })[0];

  it('cannot be closed while sending', async () => {
    let finish;
    authApi.sendAdminInvite.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    showInvite();
    type('a@example.org');
    send('Send invitation');
    const tryToLeave = () => {
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
      fireEvent.click(document.querySelector('.MuiBackdrop-root'));
    };

    expect(screen.getByRole('progressbar', { name: 'Sending progress' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Close' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Cancel' }).disabled).toBe(true);
    tryToLeave();
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => finish({}));
    expect(closeButton().disabled).toBe(false);
    tryToLeave();
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('starts empty and without old results when opened again', async () => {
    authApi.sendAdminInvite.mockRejectedValue(Object.assign(new Error('x'), { code: 'Auth.INVITE_FAILED' }));
    function Reopenable() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>Open again</button>
          <InvitePanel open={open} onClose={() => setOpen(false)} />
        </>
      );
    }
    renderPeople(<Reopenable />, { i18n });
    type('a@example.org');
    send('Send invitation');
    await screen.findByRole('status');
    expect(field().value).toBe('a@example.org');

    fireEvent.click(closeButton());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Open again' }));

    expect(field().value).toBe('');
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('inviting: a CSV file', () => {
  it.each(['{Enter}', ' '])('opens the file input by keyboard (%j)', async (key) => {
    showInvite();
    const click = vi.spyOn(fileInput(), 'click');
    screen.getByRole('button', { name: 'Load from CSV file' }).focus();

    await userEvent.setup().keyboard(key);

    expect(click).toHaveBeenCalledOnce();
  });

  it('ignores a read from before the panel was closed', async () => {
    const panel = (open) => <InvitePanel open={open} onClose={onClose} />;
    const { rerenderPeople } = renderPeople(panel(true), { i18n });
    const finish = pendingCsv();

    rerenderPeople(panel(false));
    rerenderPeople(panel(true));
    type('draft@example.org');
    await finish();

    expect(field().value).toBe('draft@example.org');
  });

  it('ignores a read that completes after sending', async () => {
    showInvite();
    const finish = pendingCsv();
    type('a@example.org');
    send('Send invitation');
    await screen.findByText('1 of 1 sent');

    await finish();

    expect(field().value).toBe('');
    expect(screen.getByText('1 of 1 sent')).toBeTruthy();
  });

  it('excludes CSV addresses sent during this opening and keeps results when all were sent', async () => {
    const panel = (open) => <InvitePanel open={open} onClose={onClose} />;
    const { rerenderPeople } = renderPeople(panel(true), { i18n });
    const file = csvFile('email\n"A@example.org"');
    selectFile(file);
    await waitFor(() => expect(field().value).toBe('a@example.org'));
    send('Send invitation');
    await screen.findByText('1 of 1 sent');

    selectFile(file);
    await screen.findByText('All addresses in this file have already been invited.');
    expect(field().value).toBe('');
    expect(screen.getByText('1 of 1 sent')).toBeTruthy();

    chooseFile('email\nA@example.org\nb@example.org');
    await waitFor(() => expect(field().value).toBe('b@example.org'));
    type('a@example.org');
    send('Send invitation');
    await screen.findByText('1 of 1 sent');
    expect(authApi.sendAdminInvite.mock.calls).toEqual([['a@example.org'], ['a@example.org']]);

    rerenderPeople(panel(false));
    rerenderPeople(panel(true));
    selectFile(file);
    await waitFor(() => expect(field().value).toBe('a@example.org'));
  });

  it('adds the addresses of the file once, also when the file is chosen again', async () => {
    showInvite();
    type('typed@example.org');
    chooseFile('email;name\nfile@example.org;Mia\nFILE@example.org;Mia again\nother@example.org;Nils\n');
    await waitFor(() => expect(field().value).toBe('typed@example.org\nfile@example.org\nother@example.org'));
    // The same file again, read by hand so that the field is looked at after that read.
    let finish;
    const again = csvFile('');
    again.text = () => new Promise((resolve) => { finish = resolve; });
    fireEvent.change(document.querySelector('input[type="file"]'), { target: { files: [again] } });
    await act(async () => finish('email;name\nfile@example.org;Mia\nFILE@example.org;Mia again\nother@example.org;Nils\n'));
    expect(field().value).toBe('typed@example.org\nfile@example.org\nother@example.org');

    send('Send 3 invitations');
    await screen.findByRole('status');
    expect(authApi.sendAdminInvite).toHaveBeenCalledTimes(3);
  });

  it.each([
    ['alone', 'first.email@example.org'],
    ['with a delimiter', 'first.email@example.org;Ada'],
    ['in angle brackets', 'Ada <first.email@example.org>'],
    ['in quotes', '"first.email@example.org",Ada'],
  ])('reads a first line that is an address although it contains "email" (%s)', async (_label, line) => {
    showInvite();
    chooseFile(`${line}\nmia@example.org\n`);
    await waitFor(() => expect(field().value).toBe('first.email@example.org\nmia@example.org'));
  });

  it('says so when the file holds no address', async () => {
    showInvite();
    chooseFile('name\nMia\n');
    expect(await screen.findByText('No valid email addresses found in CSV.')).toBeTruthy();
    expect(field().value).toBe('');
  });
});

describe('inviting: results and a second try', () => {
  it('shows the result per address and leaves the failed ones for a second try', async () => {
    authApi.sendAdminInvite.mockImplementation(async (address) => {
      if (address === 'b@example.org') throw Object.assign(new Error('x'), { code: 'Auth.INVITE_FAILED' });
      return {};
    });
    showInvite();
    type('a@example.org\nb@example.org');
    send('Send 2 invitations');

    const result = await screen.findByRole('status');
    expect(within(result).getByText('1 of 2 sent')).toBeTruthy();
    expect(within(result).getAllByRole('listitem')).toHaveLength(2);
    expect(within(within(result).getByText('a@example.org').closest('li')).getByTestId('CheckCircleOutlineIcon')).toBeTruthy();
    expect(within(within(result).getByText('b@example.org').closest('li')).getByTestId('ErrorOutlineIcon')).toBeTruthy();
    expect(field().value).toBe('b@example.org');
    expect(onInvited).toHaveBeenCalledTimes(1);

    authApi.sendAdminInvite.mockClear();
    authApi.sendAdminInvite.mockResolvedValue({});
    send('Send invitation');
    await waitFor(() => expect(within(screen.getByRole('status')).getByText('1 of 1 sent')).toBeTruthy());
    expect(authApi.sendAdminInvite.mock.calls).toEqual([['b@example.org']]);
    expect(field().value).toBe('');
  });

  it('does not report a send that failed everywhere as done', async () => {
    authApi.sendAdminInvite.mockRejectedValue(Object.assign(new Error('x'), { code: 'Auth.INVITE_FAILED' }));
    showInvite();
    type('a@example.org');
    send('Send invitation');

    const result = await screen.findByRole('status');
    expect(within(result).getByText('0 of 1 sent')).toBeTruthy();
    expect(onInvited).not.toHaveBeenCalled();
    expect(field().value).toBe('a@example.org');
  });
});

describe("inviting: the app's own fields and way of sending", () => {
  const fields = [{ key: 'team', label: 'Team', required: true, options: [{ value: 't1', label: 'Team A' }, 'Team B'] }];

  it('asks for the required field first and hands the choice to the own way of sending', async () => {
    const inviteFn = vi.fn().mockResolvedValue({ detail: 'Added to the team.' });
    showInvite({ fields, inviteFn });
    type('a@example.org');
    expect(screen.getByRole('button', { name: 'Send invitation' }).disabled).toBe(true);

    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Team/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Team A' }));
    send('Send invitation');

    const result = await screen.findByRole('status');
    expect(within(result).getByText('Added to the team.')).toBeTruthy();
    expect(inviteFn).toHaveBeenCalledWith('a@example.org', { team: 't1' });
    expect(authApi.sendAdminInvite).not.toHaveBeenCalled();
  });
});
