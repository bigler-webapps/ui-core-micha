// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TeamManagement } from '../src/billing/TeamManagement';
import { httpError, makeApi, teamBodyFixture } from './billingTestKit';

vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock);
afterEach(cleanup);

const named = (name, ownName) => ({ team: teamBodyFixture({ name, own_name: ownName }), invitations: [] });
const teamApi = (first, later, renameTeam) => makeApi({
  getTeam: vi.fn().mockResolvedValueOnce(first).mockResolvedValue(later), renameTeam,
});
const open = async (api, name) => {
  render(<TeamManagement api={api} />);
  return screen.findByRole('heading', { level: 1, name });
};
const button = (name) => screen.getByRole('button', { name });
const field = () => screen.getByLabelText('Teamname');
const save = (value) => {
  fireEvent.change(field(), { target: { value } });
  fireEvent.click(button('Speichern'));
};

describe('team name', () => {
  it('offers no rename against a core without own_name', async () => {
    await open(makeApi({ getTeam: vi.fn().mockResolvedValue({ team: teamBodyFixture(), invitations: [] }) }), 'Team Muster');
    expect(screen.queryByRole('button', { name: 'Umbenennen' })).toBeNull();
  });

  it('renames in place, shows the new name and focuses the heading', async () => {
    const renameTeam = vi.fn().mockResolvedValue({});
    const api = teamApi(named('Monatsabo Team', null), named('Forschung Nord', 'Forschung Nord'), renameTeam);
    await open(api, 'Monatsabo Team');

    fireEvent.click(button('Umbenennen'));
    expect(field().value).toBe('');
    save('  Forschung Nord ');

    const heading = await screen.findByRole('heading', { level: 1, name: 'Forschung Nord' });
    expect(renameTeam).toHaveBeenCalledWith('Forschung Nord');
    await waitFor(() => expect(screen.queryByLabelText('Teamname')).toBeNull());
    expect(document.activeElement).toBe(heading);
  });

  it('returns to the product name with an empty field', async () => {
    const renameTeam = vi.fn().mockResolvedValue({});
    await open(teamApi(named('Forschung Nord', 'Forschung Nord'), named('Monatsabo Team', null), renameTeam), 'Forschung Nord');

    fireEvent.click(button('Umbenennen'));
    expect(field().value).toBe('Forschung Nord');
    save('');

    await screen.findByRole('heading', { level: 1, name: 'Monatsabo Team' });
    expect(renameTeam).toHaveBeenCalledWith('');
  });

  it('shows the field error for a long or refused name and, after Abbrechen, focuses Umbenennen', async () => {
    const renameTeam = vi.fn().mockRejectedValue(httpError(400, 'invalid_name'));
    await open(teamApi(named('Nord', 'Nord'), named('Nord', 'Nord'), renameTeam), 'Nord');
    fireEvent.click(button('Umbenennen'));

    save('x'.repeat(81));
    expect(screen.getByRole('alert').textContent).toContain('höchstens 80 Zeichen');
    expect(renameTeam).not.toHaveBeenCalled();

    save('Süd');
    await waitFor(() => expect(field().getAttribute('aria-invalid')).toBe('true'));
    expect(field().value).toBe('Süd');
    expect(screen.queryByText('Teamname konnte nicht gespeichert werden')).toBeNull();

    await waitFor(() => expect(button('Abbrechen').disabled).toBe(false));
    fireEvent.click(button('Abbrechen'));
    expect(screen.queryByLabelText('Teamname')).toBeNull();
    expect(document.activeElement).toBe(button('Umbenennen'));
  });

  it('keeps the field read-only and focused while the name is being saved', async () => {
    let finish;
    const renameTeam = vi.fn(() => new Promise((resolve) => { finish = resolve; }));
    await open(teamApi(named('Nord', 'Nord'), named('Süd', 'Süd'), renameTeam), 'Nord');
    fireEvent.click(button('Umbenennen'));
    expect(field().readOnly).toBe(false);

    field().focus();
    fireEvent.change(field(), { target: { value: 'Süd' } });
    fireEvent.submit(field().closest('form'));

    await waitFor(() => expect(field().readOnly).toBe(true));
    expect(field().disabled).toBe(false);
    expect(document.activeElement).toBe(field());

    finish({});
    await waitFor(() => expect(screen.queryByLabelText('Teamname')).toBeNull());
  });

  it('sends a name of 80 characters and refuses 81, counting characters rather than UTF-16 units', async () => {
    const longest = '😀'.repeat(80);
    const renameTeam = vi.fn().mockResolvedValue({});
    await open(teamApi(named('Nord', 'Nord'), named(longest, longest), renameTeam), 'Nord');
    fireEvent.click(button('Umbenennen'));

    save(`${longest}😀`);
    expect(screen.getByRole('alert').textContent).toContain('höchstens 80 Zeichen');
    expect(renameTeam).not.toHaveBeenCalled();

    save(longest);
    await screen.findByRole('heading', { level: 1, name: longest });
    expect(renameTeam).toHaveBeenCalledWith(longest);
  });

  it('keeps the entry after a failure and saves on the retry', async () => {
    const renameTeam = vi.fn().mockRejectedValueOnce(httpError(500, 'server_error')).mockResolvedValue({});
    await open(teamApi(named('Nord', 'Nord'), named('Süd', 'Süd'), renameTeam), 'Nord');
    fireEvent.click(button('Umbenennen'));

    save('Süd');
    expect((await screen.findByRole('alert')).textContent).toContain('Teamname konnte nicht gespeichert werden');
    expect(field().value).toBe('Süd');
    await waitFor(() => expect(button('Speichern').disabled).toBe(false));
    fireEvent.click(button('Speichern'));

    await screen.findByRole('heading', { level: 1, name: 'Süd' });
    expect(renameTeam).toHaveBeenCalledTimes(2);
  });
});
