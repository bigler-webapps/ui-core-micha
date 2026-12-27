// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { TeamManagement } from '../src/billing/TeamManagement';
import { formatCount } from '../src/billing/format';
import {
  expectWarningTone, httpError, makeApi, memberTeamFixture, meFixture, PAST_PERIOD_END, PERIOD_END, teamBodyFixture,
} from './billingTestKit';

vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock);
afterEach(cleanup);

const PROJECTS = [{ ref: 'project/17', name: 'Projekt Imara' }, { ref: 'project/18', name: 'Pflege im Alltag' }];
const LEA = { id: 31, email: 'lea@example.test', created_at: '2026-12-20T09:00:00Z' };
const invitation = (id, email) => ({ id, email, created_at: '2026-12-21T09:00:00Z' });

/** `teams` are the successive answers of `team/`; the last one repeats. */
const teamApi = (teams, overrides = {}) => {
  const getTeam = vi.fn();
  teams.slice(0, -1).forEach((team) => getTeam.mockResolvedValueOnce({ team, invitations: [] }));
  getTeam.mockResolvedValue({ team: teams.at(-1), invitations: [] });
  return makeApi({ getTeam, ...overrides });
};
const failsOnce = () => vi.fn().mockRejectedValueOnce(httpError(500, 'server_error')).mockResolvedValue({});

const open = async (api, props = {}) => {
  const view = render(<TeamManagement api={api} projects={PROJECTS} {...props} />);
  await screen.findByRole('heading', { level: 1, name: 'Team Muster' });
  return view;
};
const section = (name) => within(screen.getByRole('region', { name }));
const button = (name) => screen.getByRole('button', { name });
const emailField = () => screen.getByLabelText('E-Mail-Adresse');
const invite = (address) => {
  fireEvent.change(emailField(), { target: { value: address } });
  fireEvent.click(button('Einladen'));
};

describe('TeamManagement invitations', () => {
  it('adds an open invitation for a valid address, clears the field and offers no suggestions', async () => {
    const api = teamApi(
      [teamBodyFixture(), teamBodyFixture({ invitations: [LEA, invitation(32, 'neu@example.test')] })],
      { invite: vi.fn().mockResolvedValue({ status: 'invited' }) },
    );
    const onChanged = vi.fn();
    const { container } = await open(api, { onChanged });
    expect(emailField().getAttribute('autocomplete')).toBe('off');
    expect(emailField().getAttribute('list')).toBeNull();
    expect(container.querySelector('datalist')).toBeNull();
    // Payer, one member and the open invitation count against the cap, like in the core.
    expect(section('Mitglieder').getByText('3 von 5')).toBeTruthy();

    invite('neu@example.test');

    await screen.findByText('neu@example.test');
    expect(api.invite).toHaveBeenCalledWith('neu@example.test');
    expect(section('Einladungen').getByText('2 offen')).toBeTruthy();
    await waitFor(() => expect(emailField().value).toBe(''));
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it('shows the field error without a request for an invalid address', async () => {
    const api = teamApi([teamBodyFixture()]);
    await open(api);

    invite('jonas@beispiel');

    const message = screen.getByText('Ungültige E-Mail-Adresse');
    expect(emailField().getAttribute('aria-invalid')).toBe('true');
    expect(emailField().getAttribute('aria-describedby')).toBe(message.id);
    expect(api.invite).not.toHaveBeenCalled();
    expect(emailField().value).toBe('jonas@beispiel');
  });

  it('shows the same field error when the server refuses the address', async () => {
    const api = teamApi([teamBodyFixture()], { invite: vi.fn().mockRejectedValue(httpError(400, 'invalid_email')) });
    await open(api);

    invite('lea@example.test');

    await screen.findByText('Ungültige E-Mail-Adresse');
    expect(emailField().value).toBe('lea@example.test');
    expect(screen.queryByText('Einladung konnte nicht gesendet werden')).toBeNull();
  });

  it('keeps the entry after a server failure and succeeds on the repeat click', async () => {
    const api = teamApi([teamBodyFixture()], { invite: failsOnce() });
    await open(api);

    invite('neu@example.test');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Einladung konnte nicht gesendet werden');
    expect(emailField().value).toBe('neu@example.test');
    await waitFor(() => expect(button('Einladen').disabled).toBe(false));
    fireEvent.click(button('Einladen'));
    await waitFor(() => expect(emailField().value).toBe(''));
    expect(api.invite).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('answers every valid address the same way, without a hint about other teams', async () => {
    const api = teamApi(
      [teamBodyFixture(), teamBodyFixture({ invitations: [LEA, invitation(33, 'nele@example.test')] })],
      { invite: vi.fn().mockResolvedValue({ status: 'invited' }) },
    );
    await open(api);

    invite('nele@example.test');

    await screen.findByText('nele@example.test');
    expect(api.invite).toHaveBeenCalledWith('nele@example.test');
    expect(section('Einladungen').getAllByText('Offen')).toHaveLength(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/bereits/)).toBeNull();
  });
});

describe('TeamManagement seats and removal', () => {
  it('withdraws and removes in one click and frees the seats', async () => {
    const api = teamApi(
      [teamBodyFixture({ max_members: 3 }), teamBodyFixture({ max_members: 3, invitations: [] }), teamBodyFixture({ max_members: 3, invitations: [], members: [] })],
      { withdrawInvitation: vi.fn().mockResolvedValue({}), removeMember: vi.fn().mockResolvedValue({}) },
    );
    await open(api);
    expect(emailField().disabled).toBe(true);
    expect(button('Einladen').disabled).toBe(true);
    expect(screen.getByText('Alle Plätze belegt')).toBeTruthy();

    fireEvent.click(button('Einladung an lea@example.test zurückziehen'));
    await screen.findByText('Keine offenen Einladungen');
    expect(api.withdrawInvitation).toHaveBeenCalledWith(31);
    expect(emailField().disabled).toBe(false);
    expect(screen.queryByText('Alle Plätze belegt')).toBeNull();

    fireEvent.click(button('Jonas Beispiel entfernen'));
    await section('Mitglieder').findByText('1 von 3');
    expect(api.removeMember).toHaveBeenCalledWith(7);
  });

  it('shows that all places are taken and reloads when the server says team_full', async () => {
    const api = teamApi([teamBodyFixture()], { invite: vi.fn().mockRejectedValue(httpError(409, 'team_full')) });
    await open(api);

    invite('neu@example.test');

    await screen.findByText('Alle Plätze belegt');
    await waitFor(() => expect(api.getTeam).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('reloads the team when the user is no longer the payer', async () => {
    const api = teamApi(
      [teamBodyFixture(), memberTeamFixture()],
      { removeMember: vi.fn().mockRejectedValue(httpError(403, 'not_team_payer')) },
    );
    await open(api);

    fireEvent.click(button('Jonas Beispiel entfernen'));

    await screen.findByText('Sie verwalten kein Team.');
    expect(screen.getByRole('alert').textContent).toContain('Mitglied konnte nicht entfernt werden');
  });

  it('counts open invitations as occupied seats', async () => {
    const members = [7, 8].map((id) => ({ user_id: id, name: `Mitglied ${id}`, email: `m${id}@example.test` }));
    await open(teamApi([teamBodyFixture({ members, invitations: [LEA, invitation(32, 'neu@example.test')] })]));

    expect(section('Mitglieder').getByText('5 von 5')).toBeTruthy();
    expect(emailField().disabled).toBe(true);
  });

  it('keeps a control busy until the reloaded team arrived', async () => {
    let arrive;
    const getTeam = vi.fn()
      .mockResolvedValueOnce({ team: teamBodyFixture(), invitations: [] })
      .mockReturnValue(new Promise((resolve) => { arrive = resolve; }));
    const removeMember = vi.fn().mockResolvedValue({});
    await open(makeApi({ getTeam, removeMember }));

    fireEvent.click(button('Jonas Beispiel entfernen'));
    await waitFor(() => expect(getTeam).toHaveBeenCalledTimes(2));

    expect(button('Jonas Beispiel entfernen').disabled).toBe(true);
    fireEvent.click(button('Jonas Beispiel entfernen'));
    expect(removeMember).toHaveBeenCalledTimes(1);
    arrive({ team: teamBodyFixture({ members: [] }), invitations: [] });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Jonas Beispiel entfernen' })).toBeNull());
  });

  it('warns with a retry when the reload after a successful write fails', async () => {
    const getTeam = vi.fn()
      .mockResolvedValueOnce({ team: teamBodyFixture(), invitations: [] })
      .mockRejectedValueOnce(httpError(500, 'server_error'))
      .mockResolvedValue({ team: teamBodyFixture({ members: [] }), invitations: [] });
    await open(makeApi({ getTeam, removeMember: vi.fn().mockResolvedValue({}) }));

    fireEvent.click(button('Jonas Beispiel entfernen'));
    await screen.findByText('Team konnte nicht geladen werden');
    fireEvent.click(button('Erneut versuchen'));

    await waitFor(() => expect(screen.queryByText('Team konnte nicht geladen werden')).toBeNull());
    expect(screen.queryByRole('button', { name: 'Jonas Beispiel entfernen' })).toBeNull();
  });

  it('counts without a cap when max_members is null', async () => {
    await open(teamApi([teamBodyFixture({ max_members: null })]));

    expect(section('Mitglieder').getByText('3')).toBeTruthy();
    expect(emailField().disabled).toBe(false);
  });

  it('counts the payer, who cannot be removed, and shows the empty states', async () => {
    await open(teamApi([teamBodyFixture({ members: [], invitations: [] })]), { projects: [] });

    const members = section('Mitglieder');
    expect(members.getByText('1 von 5')).toBeTruthy();
    expect(members.getByText('Maria Muster')).toBeTruthy();
    expect(members.getByText('Zahler')).toBeTruthy();
    expect(members.queryByRole('button')).toBeNull();
    expect(screen.getByText('Keine offenen Einladungen')).toBeTruthy();
    expect(screen.getByText('Keine Projekte')).toBeTruthy();
  });
});

describe('TeamManagement projects', () => {
  it('binds and unbinds in one click and shows the reloaded state', async () => {
    const api = teamApi(
      [teamBodyFixture(), teamBodyFixture({ projects: ['project/17', 'project/18'] }), teamBodyFixture({ projects: ['project/18'] })],
      { bindProject: vi.fn().mockResolvedValue({}), unbindProject: vi.fn().mockResolvedValue({}) },
    );
    const onOpenProject = vi.fn();
    await open(api, { onOpenProject });
    fireEvent.click(button('Projekt Imara'));
    expect(onOpenProject).toHaveBeenCalledWith('project/17');

    fireEvent.click(button('Pflege im Alltag ans Team binden'));
    await screen.findByRole('button', { name: 'Pflege im Alltag vom Team lösen' });
    expect(api.bindProject).toHaveBeenCalledWith('project/18');
    expect(section('Projekte').getByText('2 am Team')).toBeTruthy();

    fireEvent.click(button('Projekt Imara vom Team lösen'));
    await screen.findByRole('button', { name: 'Projekt Imara ans Team binden' });
    expect(api.unbindProject).toHaveBeenCalledWith('project/17');
  });

  it.each([
    ['removeMember', 'Jonas Beispiel entfernen', 'Mitglied konnte nicht entfernt werden'],
    ['withdrawInvitation', 'Einladung an lea@example.test zurückziehen', 'Einladung konnte nicht zurückgezogen werden'],
    ['bindProject', 'Pflege im Alltag ans Team binden', 'Projekt konnte nicht ans Team gebunden werden'],
    ['unbindProject', 'Projekt Imara vom Team lösen', 'Projekt konnte nicht vom Team gelöst werden'],
  ])('keeps the control after a failed %s and retries on the repeat click', async (method, name, message) => {
    const api = teamApi([teamBodyFixture()], { [method]: failsOnce() });
    await open(api);

    fireEvent.click(button(name));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(message);
    await waitFor(() => expect(button(name).disabled).toBe(false));
    expect(api.getTeam).toHaveBeenCalledTimes(1);
    fireEvent.click(button(name));
    await waitFor(() => expect(api.getTeam).toHaveBeenCalledTimes(2));
    expect(api[method]).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('TeamManagement states', () => {
  it('shows loading, then the load error with a retry', async () => {
    const getTeam = vi.fn()
      .mockRejectedValueOnce(httpError(500, 'server_error'))
      .mockResolvedValue({ team: teamBodyFixture(), invitations: [] });
    render(<TeamManagement api={makeApi({ getTeam })} />);
    expect(screen.getByText('Team wird geladen …')).toBeTruthy();

    await screen.findByText('Team konnte nicht geladen werden');
    fireEvent.click(button('Erneut versuchen'));

    await screen.findByRole('heading', { level: 1, name: 'Team Muster' });
  });

  it.each([['no team', null], ['a member', memberTeamFixture()]])('shows only an info text for %s', async (label, team) => {
    render(<TeamManagement api={teamApi([team])} />);

    await screen.findByText('Sie verwalten kein Team.');
    expect(screen.queryByRole('region')).toBeNull();
  });

  it.each([
    ['a balance', { period_end: PERIOD_END }, `davon ${formatCount(1450, 'de-CH')} Token verfallen am 3. Januar 2099`],
    ['an empty pool', { period_end: PERIOD_END, pool_balance: 0 }, null],
    ['no period end', {}, null],
    ['a period end that has passed', { period_end: PAST_PERIOD_END }, null],
  ])('shows the pool expiry for %s', async (label, fields, line) => {
    await open(teamApi([teamBodyFixture(fields)]));
    expect(screen.queryByText(/^davon/)?.textContent ?? null).toBe(line);
  });

  it('moves the focus to the members heading after a removal', async () => {
    const api = teamApi([teamBodyFixture(), teamBodyFixture({ members: [] })], { removeMember: vi.fn().mockResolvedValue({}) });
    await open(api);

    fireEvent.click(button('Jonas Beispiel entfernen'));

    await waitFor(() => expect(document.activeElement.textContent).toBe('Mitglieder'));
    expect(screen.queryByRole('button', { name: 'Jonas Beispiel entfernen' })).toBeNull();
  });

  it('leaves the focus where the user moved it while a removal was pending', async () => {
    let finish;
    const removeMember = vi.fn(() => new Promise((resolve) => { finish = resolve; }));
    await open(teamApi([teamBodyFixture(), teamBodyFixture({ members: [] })], { removeMember }));

    button('Jonas Beispiel entfernen').focus();
    fireEvent.click(button('Jonas Beispiel entfernen'));
    emailField().focus();
    await act(async () => { finish({}); });

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Jonas Beispiel entfernen' })).toBeNull());
    expect(document.activeElement).toBe(emailField());
  });

  const teamPlanMe = (status) => meFixture({
    purchases: [{ id: 12, kind: 'team_monthly', status, period_end: PERIOD_END, product_id: 'team-monthly' }],
  });

  it.each(['ended', 'refunded'])('shows neither the plan nor a renewal for a team purchase that is %s', async (status) => {
    await open(teamApi([teamBodyFixture()]), { me: teamPlanMe(status) });
    const pool = section('Gemeinsames Guthaben');
    expect(pool.queryByText('Monatsabo Team')).toBeNull();
    expect(pool.queryByText('Verlängert am')).toBeNull();
  });

  it('names the team plan and its renewal in the pool card from me/, and the payer address when given', async () => {
    await open(teamApi([teamBodyFixture()]), { me: teamPlanMe('active'), payerEmail: 'maria@example.test' });
    const pool = section('Gemeinsames Guthaben');
    expect(pool.getByText('Monatsabo Team')).toBeTruthy();
    expect(pool.getByText('Verlängert am')).toBeTruthy();
    expect(pool.getByText('3. Januar 2099')).toBeTruthy();
    expect(screen.getByText('maria@example.test')).toBeTruthy();
  });

  const failedPlanMe = (fields) => {
    const failed = teamPlanMe('active');
    failed.purchases = [{
      ...failed.purchases[0], period_end: PAST_PERIOD_END, renewal_failed_at: '2026-11-03T01:00:00Z', access_until: PERIOD_END, ...fields,
    }];
    return failed;
  };

  it('BILL26-01 shows the payer a failed renewal with the end of the access and the hint, without a renewal date', async () => {
    await open(teamApi([teamBodyFixture()]), { me: failedPlanMe() });
    const pool = section('Gemeinsames Guthaben');

    expect(pool.getByText('Zahlung fehlgeschlagen')).toBeTruthy();
    expect(pool.getByText('Zugang bis')).toBeTruthy();
    expect(pool.getByText('3. Januar 2099')).toBeTruthy();
    expect(pool.queryByText('Verlängert am')).toBeNull();
    expect(pool.getByRole('link', { name: 'Link' }).getAttribute('href')).toBe('https://link.com');
  });

  it('BILL26-01 shows the failed renewal in the tone of a warning and the hint undimmed', async () => {
    await open(teamApi([teamBodyFixture()]), { me: failedPlanMe() });
    const pool = section('Gemeinsames Guthaben');

    await expectWarningTone(pool.getByText('Zahlung fehlgeschlagen'));
    // The hint sits in a line of the colour of the other facts, not of the secondary text.
    const hintLine = pool.getByRole('link', { name: 'Link' }).closest('p').parentElement;
    expect(getComputedStyle(hintLine).color).not.toBe('');
    expect(getComputedStyle(hintLine).color).toBe(getComputedStyle(pool.getByText('Zugang bis')).color);
  });

  it.each([
    ['has passed', PAST_PERIOD_END],
    ['is null', null],
  ])('BILL26-04 keeps the state and the hint but names no end of the access when access_until %s', async (label, accessUntil) => {
    await open(teamApi([teamBodyFixture()]), { me: failedPlanMe({ access_until: accessUntil }) });
    const pool = section('Gemeinsames Guthaben');

    expect(pool.getByText('Zahlung fehlgeschlagen')).toBeTruthy();
    expect(pool.getByRole('link', { name: 'Link' }).getAttribute('href')).toBe('https://link.com');
    expect(pool.queryByText('Zugang bis')).toBeNull();
    expect(pool.queryByText('Verlängert am')).toBeNull();
  });

  it('BILL26-07 names no renewal for a period end that has passed', async () => {
    const late = teamPlanMe('active');
    late.purchases = [{ ...late.purchases[0], period_end: '2026-11-03T00:00:00Z' }];
    await open(teamApi([teamBodyFixture()]), { me: late });
    const pool = section('Gemeinsames Guthaben');

    expect(pool.getByText('Monatsabo Team')).toBeTruthy();
    expect(pool.queryByText('Verlängert am')).toBeNull();
    expect(pool.queryByText('Zahlung fehlgeschlagen')).toBeNull();
  });

  it('reads Gekündigt per for a scheduled cancellation and shows the pool balance only without me/', async () => {
    const view = await open(teamApi([teamBodyFixture()]), { me: teamPlanMe('cancel_scheduled') });
    expect(section('Gemeinsames Guthaben').getByText('Gekündigt per')).toBeTruthy();
    view.unmount();

    await open(teamApi([teamBodyFixture()]));
    expect(section('Gemeinsames Guthaben').queryByText('Monatsabo Team')).toBeNull();
    expect(section('Gemeinsames Guthaben').queryByText('Verlängert am')).toBeNull();
  });
});
