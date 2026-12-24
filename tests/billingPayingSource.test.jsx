// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PayingSourceBadge, payingSourceLabel } from '../src/billing/PayingSourceBadge';
import { ProjectBillingSection } from '../src/billing/ProjectBillingSection';
import { httpError, makeApi, memberTeamFixture, teamBodyFixture } from './billingTestKit';

vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock);
afterEach(cleanup);

const REF = 'project/18';
const POOL_EMPTY = 'Gemeinsames Guthaben aufgebraucht – dieser Aufruf wird aus Ihren eigenen Token bezahlt.';
const POOL_NOTE = 'Reicht das gemeinsame Guthaben für einen Aufruf nicht aus, wird dieser aus Ihren eigenen Token bezahlt.';

const sourceAnswer = (source, balance) => ({ sources: { [REF]: { source, balance } } });
const projectApi = (team, answer, overrides = {}) => makeApi({
  getTeam: vi.fn().mockResolvedValue({ team, invitations: [] }),
  getTeamSources: vi.fn().mockResolvedValue(answer),
  ...overrides,
});
const open = async (api, props = {}) => {
  const view = render(<ProjectBillingSection api={api} projectRef={REF} {...props} />);
  await screen.findByText('Abgerechnet über');
  return view;
};
const button = (name) => screen.getByRole('button', { name });
const toggle = () => screen.queryByRole('button', { name: /Team (binden|lösen)/ });

describe('PayingSourceBadge', () => {
  it.each([
    ['team_pool', 'Gemeinsames Guthaben'],
    ['own_tokens', 'Eigene Tokens'],
    ['own_account', 'Eigenes Konto'],
  ])('names %s', (source, label) => {
    render(<PayingSourceBadge source={source} />);
    expect(screen.getByText(label)).toBeTruthy();
  });

  it.each([['unknown'], ['toString'], [undefined]])('renders nothing for %s', (source) => {
    const { container } = render(<PayingSourceBadge source={source} />);
    expect(container.innerHTML).toBe('');
    expect(payingSourceLabel((key) => key, source)).toBe('');
  });
});

describe('ProjectBillingSection', () => {
  it('lets the payer bind and unbind in one click', async () => {
    const unbound = { team: teamBodyFixture(), invitations: [] };
    const bound = { team: teamBodyFixture({ projects: [REF] }), invitations: [] };
    const api = makeApi({
      getTeam: vi.fn().mockResolvedValueOnce(unbound).mockResolvedValueOnce(bound).mockResolvedValue(unbound),
      getTeamSources: vi.fn()
        .mockResolvedValueOnce(sourceAnswer('own_tokens', 212))
        .mockResolvedValueOnce(sourceAnswer('team_pool', 1450))
        .mockResolvedValue(sourceAnswer('own_tokens', 212)),
      bindProject: vi.fn().mockResolvedValue({}),
      unbindProject: vi.fn().mockResolvedValue({}),
    });
    const onChanged = vi.fn();
    await open(api, { canBind: true, onChanged });
    expect(api.getTeamSources).toHaveBeenCalledWith([REF]);
    expect(screen.getByText('212 Token')).toBeTruthy();

    fireEvent.click(button('Ans Team binden'));
    await screen.findByText('Gemeinsames Guthaben · Team Muster');
    await screen.findByRole('button', { name: 'Vom Team lösen' });
    expect(api.bindProject).toHaveBeenCalledWith(REF);
    expect(onChanged).toHaveBeenCalledTimes(1);

    await waitFor(() => expect(button('Vom Team lösen').disabled).toBe(false));
    fireEvent.click(button('Vom Team lösen'));
    await screen.findByRole('button', { name: 'Ans Team binden' });
    expect(api.unbindProject).toHaveBeenCalledWith(REF);
  });

  it('keeps the binding after a failed request and retries', async () => {
    const bindProject = vi.fn().mockRejectedValueOnce(httpError(500, 'server_error')).mockResolvedValue({});
    const api = projectApi(teamBodyFixture(), sourceAnswer('own_tokens', 212), { bindProject });
    await open(api, { canBind: true });

    fireEvent.click(button('Ans Team binden'));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Projekt konnte nicht ans Team gebunden werden');
    await waitFor(() => expect(button('Ans Team binden').disabled).toBe(false));
    fireEvent.click(button('Ans Team binden'));
    await waitFor(() => expect(api.getTeamSources).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows no button to a payer who may not bind this project', async () => {
    await open(projectApi(teamBodyFixture(), sourceAnswer('own_tokens', 212)));
    expect(toggle()).toBeNull();
  });

  it('shows a member the team pool and what happens when it runs short', async () => {
    await open(projectApi(memberTeamFixture({ projects: [REF] }), sourceAnswer('team_pool', 1450)), { canBind: true });

    expect(screen.getByText('Gemeinsames Guthaben · Team Muster')).toBeTruthy();
    expect(screen.getByText(/^1.450 Token$/)).toBeTruthy();
    expect(screen.getByText(POOL_NOTE)).toBeTruthy();
    expect(screen.queryByText(POOL_EMPTY)).toBeNull();
    expect(toggle()).toBeNull();
  });

  it('says that a member pays with own tokens when the pool is empty', async () => {
    await open(projectApi(memberTeamFixture({ projects: [REF], pool_balance: 0 }), sourceAnswer('own_tokens', 140)));

    // The badge of the card and the line with the balance.
    expect(screen.getAllByText('Gemeinsames Guthaben')).toHaveLength(2);
    expect(screen.getByText('Eigene Tokens')).toBeTruthy();
    expect(screen.getByText('0 Token')).toBeTruthy();
    expect(screen.getByText('Guthaben Eigene Tokens')).toBeTruthy();
    expect(screen.getByText('140 Token')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain(POOL_EMPTY);
  });

  it('reports an error instead of a payment from own tokens when there are none', async () => {
    await open(projectApi(memberTeamFixture({ projects: [REF], pool_balance: 0 }), sourceAnswer('own_tokens', 0)));

    expect(screen.getAllByText('0 Token')).toHaveLength(2);
    expect(screen.queryByText(POOL_EMPTY)).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain('Gemeinsames Guthaben aufgebraucht und keine eigenen Token');
  });

  it('shows neither balance nor button for an own account', async () => {
    await open(projectApi(null, sourceAnswer('own_account', null)), { canBind: true });

    expect(screen.getAllByText('Eigenes Konto')).toHaveLength(2);
    expect(screen.queryByText('Guthaben')).toBeNull();
    expect(screen.queryByText(/Token$/)).toBeNull();
    expect(toggle()).toBeNull();
  });

  const ownAccount = (cap, used) => projectApi(null, sourceAnswer('own_account', 212), {
    getMe: vi.fn().mockResolvedValue({ usage_state: { group: 'privileged', cap_usd: cap, used_usd: used } }),
  });
  // Waits until the usage request has settled and React has committed its result.
  const usageSettled = async (getMe) => {
    await waitFor(() => expect(getMe).toHaveBeenCalled());
    await act(async () => { await Promise.allSettled(getMe.mock.results.map((result) => result.value)); });
  };

  it('shows the month consumption of an own account against its cap, without tokens', async () => {
    await open(ownAccount(50, 12.4));

    const meter = await screen.findByRole('img', { name: /12\.40.* von .*50\.00/ });
    expect(meter.querySelector('[aria-valuenow="25"]')).toBeTruthy();
    expect(screen.queryByText(/Token/)).toBeNull();
  });

  it.each([[50], [62]])('shows the meter and no cap notice with %s USD used of 50', async (used) => {
    await open(ownAccount(50, used));

    const meter = await screen.findByRole('img', { name: / von .*50\.00/ });
    expect(meter.querySelector('[aria-valuenow="100"]')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText(/Monatsdeckel erreicht/)).toBeNull();
  });

  it.each([[0], [null]])('shows no meter for an own account with cap %s', async (cap) => {
    const api = ownAccount(cap, 3);
    await open(api);
    await usageSettled(api.getMe);

    expect(screen.queryByRole('img')).toBeNull();
  });

  it('stays usable when the usage cannot be read', async () => {
    const getMe = vi.fn().mockRejectedValue(httpError(500, 'server_error'));
    await open(projectApi(null, sourceAnswer('own_account', null), { getMe }));
    await usageSettled(getMe);

    expect(screen.getByText('Abgerechnet über')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([['own_tokens'], ['team_pool']])('asks for no usage when paid by %s', async (source) => {
    const api = projectApi(memberTeamFixture(), sourceAnswer(source, 212));
    await open(api);

    expect(api.getMe).not.toHaveBeenCalled();
  });

  it.each([[140], [0]])('can leave out the empty-pool notice with %s own tokens while both balances stay', async (own) => {
    const api = projectApi(memberTeamFixture({ projects: [REF], pool_balance: 0 }), sourceAnswer('own_tokens', own));
    await open(api, { hidePoolNotice: true });

    // Pool balance and own balance: with no own tokens both lines read "0 Token".
    expect(screen.getAllByText('0 Token')).toHaveLength(own === 0 ? 2 : 1);
    expect(screen.getAllByText(`${own} Token`).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Gemeinsames Guthaben aufgebraucht/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it.each([
    ['bind', [], 'Ans Team binden'],
    ['unbind', [REF], 'Vom Team lösen'],
  ])('reports a failed reload after a successful %s and clears it on retry', async (_action, projects, name) => {
    // Paid by the team pool, so that the reload notice is the only status on the page.
    const getTeamSources = vi.fn()
      .mockResolvedValueOnce(sourceAnswer('team_pool', 212))
      .mockRejectedValueOnce(httpError(500, 'server_error'))
      .mockResolvedValue(sourceAnswer('team_pool', 212));
    const api = projectApi(teamBodyFixture({ projects }), null, {
      getTeamSources,
      bindProject: vi.fn().mockResolvedValue({}),
      unbindProject: vi.fn().mockResolvedValue({}),
    });
    await open(api, { canBind: true });

    fireEvent.click(button(name));
    expect((await screen.findByRole('status')).textContent).toContain('Abrechnung konnte nicht geladen werden');
    fireEvent.click(button('Erneut versuchen'));

    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });

  it('keeps the shown answers when the team request fails on reload', async () => {
    const answer = { team: teamBodyFixture({ projects: [] }), invitations: [] };
    const getTeam = vi.fn()
      .mockResolvedValueOnce(answer)
      .mockRejectedValueOnce(httpError(500, 'server_error'))
      .mockResolvedValue(answer);
    // Paid by the team pool, so that the reload notice is the only status on the page.
    const api = projectApi(null, sourceAnswer('team_pool', 212), {
      getTeam,
      bindProject: vi.fn().mockResolvedValue({}),
    });
    await open(api, { canBind: true });

    fireEvent.click(button('Ans Team binden'));
    expect((await screen.findByRole('status')).textContent).toContain('Abrechnung konnte nicht geladen werden');
    expect(screen.getByText('Gemeinsames Guthaben · Team Muster')).toBeTruthy();
    expect(button('Ans Team binden')).toBeTruthy();
    fireEvent.click(button('Erneut versuchen'));

    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });

  it('shows loading, then the load error with a retry', async () => {
    const getTeamSources = vi.fn()
      .mockRejectedValueOnce(httpError(500, 'server_error'))
      .mockResolvedValue(sourceAnswer('own_tokens', 212));
    render(<ProjectBillingSection api={projectApi(null, null, { getTeamSources })} projectRef={REF} />);
    expect(screen.getByText('Abrechnung wird geladen …')).toBeTruthy();

    await screen.findByText('Abrechnung konnte nicht geladen werden');
    fireEvent.click(button('Erneut versuchen'));

    await screen.findByText('Abgerechnet über');
  });
});
