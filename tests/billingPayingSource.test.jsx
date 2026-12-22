// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PayingSourceBadge, payingSourceLabel } from '../src/billing/PayingSourceBadge';
import { ProjectBillingSection } from '../src/billing/ProjectBillingSection';
import { httpError, makeApi, memberTeamFixture, teamBodyFixture } from './billingTestKit';

vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock);
afterEach(cleanup);

const REF = 'project/18';
const POOL_EMPTY = 'Teampool aufgebraucht – dieser Aufruf wird aus Ihren eigenen Tokens bezahlt.';
const POOL_NOTE = 'Reicht der Teampool für einen Aufruf nicht aus, wird dieser aus Ihren eigenen Tokens bezahlt.';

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
    ['team_pool', 'Teampool'],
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
    await screen.findByText('Teampool · Team Muster');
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

    expect(screen.getByText('Teampool · Team Muster')).toBeTruthy();
    expect(screen.getByText(/^1.450 Token$/)).toBeTruthy();
    expect(screen.getByText(POOL_NOTE)).toBeTruthy();
    expect(screen.queryByText(POOL_EMPTY)).toBeNull();
    expect(toggle()).toBeNull();
  });

  it('says that a member pays with own tokens when the pool is empty', async () => {
    await open(projectApi(memberTeamFixture({ projects: [REF], pool_balance: 0 }), sourceAnswer('own_tokens', 140)));

    expect(screen.getByText('Teampool')).toBeTruthy();
    expect(screen.getByText('Eigene Tokens')).toBeTruthy();
    expect(screen.getByText('Guthaben Teampool')).toBeTruthy();
    expect(screen.getByText('0 Token')).toBeTruthy();
    expect(screen.getByText('Guthaben Eigene Tokens')).toBeTruthy();
    expect(screen.getByText('140 Token')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain(POOL_EMPTY);
  });

  it('reports an error instead of a payment from own tokens when there are none', async () => {
    await open(projectApi(memberTeamFixture({ projects: [REF], pool_balance: 0 }), sourceAnswer('own_tokens', 0)));

    expect(screen.getAllByText('0 Token')).toHaveLength(2);
    expect(screen.queryByText(POOL_EMPTY)).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain('Teampool aufgebraucht und keine eigenen Tokens');
  });

  it('shows neither balance nor button for an own account', async () => {
    await open(projectApi(null, sourceAnswer('own_account', null)), { canBind: true });

    expect(screen.getAllByText('Eigenes Konto')).toHaveLength(2);
    expect(screen.queryByText('Guthaben')).toBeNull();
    expect(screen.queryByText(/Token$/)).toBeNull();
    expect(toggle()).toBeNull();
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
