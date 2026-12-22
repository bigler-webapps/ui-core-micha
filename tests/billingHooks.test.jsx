// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useBilling } from '../src/billing/useBilling';
import { useTeam } from '../src/billing/useTeam';
import { useTeamSources } from '../src/billing/useTeamSources';
import { useUserGroups } from '../src/billing/useUserGroups';
import { httpError, makeApi, meFixture, receivedInvitationFixture, teamBodyFixture } from './billingTestKit';

afterEach(cleanup);

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
};

describe('useBilling', () => {
  it('loads me and keeps it when a later reload fails', async () => {
    const failure = httpError(500);
    const api = makeApi({ getMe: vi.fn().mockResolvedValueOnce(meFixture({ balance: 5 })).mockRejectedValueOnce(failure) });
    const { result } = renderHook(() => useBilling(api));
    expect(result.current.state).toBe('loading');
    await waitFor(() => expect(result.current.state).toBe('ready'));
    let fresh;
    await act(async () => { fresh = await result.current.refresh(); });
    expect(fresh).toBeNull();
    expect(result.current).toMatchObject({ state: 'ready', me: { balance: 5 }, refreshError: failure });
  });

  it('reports a failed first load and recovers on reload', async () => {
    const api = makeApi({ getMe: vi.fn().mockRejectedValueOnce(httpError(500)).mockResolvedValue(meFixture()) });
    const { result } = renderHook(() => useBilling(api));
    await waitFor(() => expect(result.current.state).toBe('error'));
    act(() => { result.current.reload(); });
    await waitFor(() => expect(result.current.state).toBe('ready'));
    expect(result.current.refreshError).toBeNull();
  });

  it('ignores an answer that a newer request has overtaken', async () => {
    const slow = deferred();
    const api = makeApi({ getMe: vi.fn().mockReturnValueOnce(slow.promise).mockResolvedValue(meFixture({ balance: 2 })) });
    const { result } = renderHook(() => useBilling(api));
    await act(async () => { await result.current.refresh(); });
    await act(async () => { slow.resolve(meFixture({ balance: 1 })); });
    expect(result.current.me.balance).toBe(2);
  });
});

describe('useTeam', () => {
  it('returns the team and the received invitations', async () => {
    const answer = { team: teamBodyFixture(), invitations: [receivedInvitationFixture()] };
    const api = makeApi({ getTeam: vi.fn().mockResolvedValue(answer) });
    const { result } = renderHook(() => useTeam(api));
    expect(result.current).toMatchObject({ state: 'loading', team: null, invitations: [] });
    await waitFor(() => expect(result.current.state).toBe('ready'));
    expect(result.current.team).toEqual(answer.team);
    expect(result.current.invitations).toEqual(answer.invitations);
  });
});

describe('useTeamSources', () => {
  const sourcesApi = () => makeApi({
    getTeamSources: vi.fn(async (refs) => ({ sources: Object.fromEntries(refs.map((ref) => [ref, { source: 'own_account', balance: null }])) })),
  });

  it('de-duplicates the references and reloads only when they change by value', async () => {
    const api = sourcesApi();
    const { result, rerender } = renderHook(({ refs }) => useTeamSources(api, refs), { initialProps: { refs: ['a', ' a ', 'b', ''] } });
    await waitFor(() => expect(result.current.state).toBe('ready'));
    expect(api.getTeamSources.mock.calls).toEqual([[['a', 'b']]]);
    rerender({ refs: ['a', 'b'] });
    expect(api.getTeamSources).toHaveBeenCalledTimes(1);
    rerender({ refs: ['c'] });
    await waitFor(() => expect(Object.keys(result.current.sources)).toEqual(['c']));
    expect(api.getTeamSources).toHaveBeenLastCalledWith(['c']);
  });

  it('is ready at once for an empty list and splits a long one', async () => {
    const api = sourcesApi();
    const { result, rerender } = renderHook(({ refs }) => useTeamSources(api, refs), { initialProps: { refs: [] } });
    expect(result.current).toMatchObject({ state: 'ready', sources: {} });
    expect(api.getTeamSources).not.toHaveBeenCalled();
    rerender({ refs: Array.from({ length: 101 }, (_, index) => `p${index}`) });
    await waitFor(() => expect(Object.keys(result.current.sources)).toHaveLength(101));
    expect(api.getTeamSources.mock.calls.map(([refs]) => refs.length)).toEqual([100, 1]);
  });
});

describe('useUserGroups', () => {
  const groupsApi = (setGroup) => makeApi({ listGroups: vi.fn().mockResolvedValue({ 7: 'user' }), setGroup });
  const ready = async (api) => {
    const hook = renderHook(() => useUserGroups(api));
    await waitFor(() => expect(hook.result.current.state).toBe('ready'));
    return hook;
  };

  it('is hidden for a reader without access and does not load when disabled', async () => {
    const api = makeApi({ listGroups: vi.fn().mockRejectedValue(httpError(403)) });
    const denied = renderHook(() => useUserGroups(api));
    await waitFor(() => expect(denied.result.current.state).toBe('hidden'));
    const disabled = renderHook(() => useUserGroups(api, { enabled: false }));
    expect(disabled.result.current.state).toBe('hidden');
    expect(api.listGroups).toHaveBeenCalledTimes(1);
  });

  it('saves a group and shows the pending row', async () => {
    const save = deferred();
    const api = groupsApi(vi.fn().mockReturnValue(save.promise));
    const { result } = await ready(api);
    act(() => { void result.current.setGroup(7, 'privileged'); });
    expect(result.current.saving[7]).toBe(true);
    await act(async () => { save.resolve({ user_id: 7, group: 'privileged' }); });
    expect(result.current.groups[7]).toBe('privileged');
    expect(result.current.saving[7]).toBeUndefined();
    expect(api.setGroup).toHaveBeenCalledWith(7, 'privileged');
  });

  it('keeps the previous value on failure and clears the row error on a new attempt', async () => {
    const retry = deferred();
    const api = groupsApi(vi.fn().mockRejectedValueOnce(httpError(400, 'superuser_is_operator')).mockReturnValueOnce(retry.promise));
    const { result } = await ready(api);
    await act(async () => { await result.current.setGroup(7, 'privileged'); });
    expect(result.current.groups[7]).toBe('user');
    expect(result.current.errors[7]).toBe('superuser_is_operator');
    act(() => { void result.current.setGroup(7, 'privileged'); });
    expect(result.current.errors[7]).toBeUndefined();
    await act(async () => { retry.resolve({ user_id: 7, group: 'privileged' }); });
    expect(result.current.groups[7]).toBe('privileged');
  });
});
