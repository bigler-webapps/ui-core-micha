// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { InvitationSection } from '../src/billing/InvitationSection';
import { TeamSection } from '../src/billing/TeamSection';
import { httpError, makeApi, memberTeamFixture, receivedInvitationFixture, teamBodyFixture } from './billingTestKit';

vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock);
afterEach(cleanup);

const button = (name) => screen.getByRole('button', { name });

describe('TeamSection', () => {
  it('shows the membership and leaves in one click', async () => {
    const api = makeApi({ leaveTeam: vi.fn().mockResolvedValue({ status: 'left' }) });
    const onLeft = vi.fn();
    render(<TeamSection api={api} team={memberTeamFixture()} projectLabel={() => 'Projekt Imara'} onLeft={onLeft} />);
    expect(screen.getByText('Mitglied')).toBeTruthy();
    expect(screen.getByText('Maria Muster')).toBeTruthy();
    expect(screen.getByText('Projekt Imara')).toBeTruthy();

    fireEvent.click(button('Team verlassen'));

    await waitFor(() => expect(onLeft).toHaveBeenCalledWith('Team Muster'));
    expect(api.leaveTeam).toHaveBeenCalledTimes(1);
  });

  it('keeps the button after a refused request and retries', async () => {
    const leaveTeam = vi.fn().mockRejectedValueOnce(httpError(403, 'not_team_member')).mockResolvedValue({});
    const onLeft = vi.fn();
    render(<TeamSection api={makeApi({ leaveTeam })} team={memberTeamFixture({ projects: [] })} onLeft={onLeft} />);
    expect(screen.getByText('Keine')).toBeTruthy();

    fireEvent.click(button('Team verlassen'));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Team konnte nicht verlassen werden');
    expect(onLeft).not.toHaveBeenCalled();
    fireEvent.click(button('Team verlassen'));
    await waitFor(() => expect(onLeft).toHaveBeenCalledWith('Team Muster'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('hands the failure to onError instead of showing its own notice', async () => {
    const api = makeApi({ leaveTeam: vi.fn().mockRejectedValue(httpError(500, 'server_error')) });
    const onError = vi.fn();
    render(<TeamSection api={api} team={memberTeamFixture()} onError={onError} />);

    fireEvent.click(button('Team verlassen'));

    await waitFor(() => expect(onError).toHaveBeenCalledWith('Billing.TEAM_ERR_LEAVE'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(button('Team verlassen')).toBeTruthy();
  });

  it.each([['the payer', teamBodyFixture()], ['nobody', null]])('renders nothing for %s', (label, team) => {
    const { container } = render(<TeamSection api={makeApi()} team={team} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('InvitationSection', () => {
  const invitations = [receivedInvitationFixture()];
  const blocked = [receivedInvitationFixture({ can_accept: false })];

  it.each([
    ['Annehmen', 'acceptInvitation'],
    ['Ablehnen', 'declineInvitation'],
  ])('%s calls its endpoint and reports the change', async (name, method) => {
    const api = makeApi({ [method]: vi.fn().mockResolvedValue({}) });
    const onChanged = vi.fn();
    render(<InvitationSection api={api} invitations={invitations} onChanged={onChanged} />);
    expect(screen.getByText('Maria Muster')).toBeTruthy();
    expect(screen.getByText('Team Team Muster')).toBeTruthy();

    fireEvent.click(button(name));

    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(api[method]).toHaveBeenCalledWith(41);
  });

  it.each([
    ['member', memberTeamFixture({ name: 'Studie Süd' }), 'Sie sind bereits Mitglied des Teams Studie Süd. Verlassen Sie es, um die Einladung anzunehmen.'],
    ['payer', teamBodyFixture({ name: 'Team Lea' }), 'Sie sind bereits Zahler des Teams Team Lea. Annehmen ist erst möglich, wenn Ihr Team-Abo beendet ist.'],
    ['without a team', null, 'Die Einladung kann derzeit nicht angenommen werden.'],
  ])('disables Annehmen with the hint for a person %s until the invitation can be accepted', (label, team, hint) => {
    const api = makeApi();
    const view = render(<InvitationSection api={api} invitations={blocked} team={team} />);
    expect(button('Annehmen').disabled).toBe(true);
    expect(button('Ablehnen').disabled).toBe(false);
    expect(screen.getByRole('status').textContent).toBe(hint);

    view.rerender(<InvitationSection api={api} invitations={invitations} team={null} />);

    expect(button('Annehmen').disabled).toBe(false);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('keeps the invitation open when Annehmen is refused with already_in_team', async () => {
    const api = makeApi({ acceptInvitation: vi.fn().mockRejectedValue(httpError(409, 'already_in_team')) });
    const onChanged = vi.fn();
    const view = render(<InvitationSection api={api} invitations={invitations} onChanged={onChanged} />);
    const message = 'Annehmen nicht möglich: Sie sind bereits in einem Team';

    fireEvent.click(button('Annehmen'));

    await screen.findByText(message);
    await waitFor(() => expect(button('Ablehnen').disabled).toBe(false));
    expect(button('Annehmen').disabled).toBe(true);
    expect(api.acceptInvitation).toHaveBeenCalledTimes(1);
    expect(onChanged).toHaveBeenCalledTimes(1);

    view.rerender(<InvitationSection api={api} invitations={blocked} team={memberTeamFixture()} onChanged={onChanged} />);
    expect(screen.getByText(message)).toBeTruthy();
    view.rerender(<InvitationSection api={api} invitations={[receivedInvitationFixture()]} onChanged={onChanged} />);
    expect(button('Annehmen').disabled).toBe(false);
    expect(screen.queryByText(message)).toBeNull();
  });

  it.each([
    ['Annehmen', 'acceptInvitation', 410, 'invitation_gone'],
    ['Ablehnen', 'declineInvitation', 410, 'invitation_gone'],
    ['Annehmen', 'acceptInvitation', 403, 'not_invited'],
  ])('offers only Schliessen when %s finds the invitation gone (%s %i)', async (name, method, status, code) => {
    const api = makeApi({ [method]: vi.fn().mockRejectedValue(httpError(status, code)) });
    const onChanged = vi.fn();
    const { container } = render(<InvitationSection api={api} invitations={invitations} onChanged={onChanged} />);

    fireEvent.click(button(name));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Einladung nicht mehr gültig');
    expect(screen.queryByRole('button', { name: 'Annehmen' })).toBeNull();
    expect(onChanged).not.toHaveBeenCalled();
    fireEvent.click(button('Schliessen'));
    expect(container.innerHTML).toBe('');
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['Annehmen', 'acceptInvitation', httpError(409, 'team_full'), 'Annehmen nicht möglich: alle Plätze im Team sind belegt'],
    ['Annehmen', 'acceptInvitation', httpError(500, 'server_error'), 'Einladung konnte nicht angenommen werden'],
    ['Ablehnen', 'declineInvitation', new Error('network'), 'Einladung konnte nicht abgelehnt werden'],
  ])('keeps %s usable after a failure and retries (%s)', async (name, method, error, message) => {
    const api = makeApi({ [method]: vi.fn().mockRejectedValueOnce(error).mockResolvedValue({}) });
    const onChanged = vi.fn();
    render(<InvitationSection api={api} invitations={invitations} onChanged={onChanged} />);

    fireEvent.click(button(name));

    await screen.findByText(message);
    await waitFor(() => expect(button(name).disabled).toBe(false));
    fireEvent.click(button(name));
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(message)).toBeNull();
  });

  it('renders nothing for an empty list', () => {
    const { container } = render(<InvitationSection api={makeApi()} />);
    expect(container.innerHTML).toBe('');
  });
});
