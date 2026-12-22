// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../src/auth/AuthContext';
import { useBilling } from '../src/billing/useBilling';
import { makeApi, meFixture } from './billingTestKit';

afterEach(cleanup);

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
};

describe('billing data on an account switch', () => {
  it('drops the previous account, loads anew and ignores a late answer', async () => {
    const late = deferred();
    const next = deferred();
    const getMe = vi.fn()
      .mockResolvedValueOnce(meFixture({ balance: 1 }))
      .mockReturnValueOnce(late.promise)
      .mockReturnValueOnce(next.promise);
    const api = makeApi({ getMe });
    let userId = 1;
    const wrapper = ({ children }) => <AuthContext.Provider value={{ user: { id: userId } }}>{children}</AuthContext.Provider>;
    const { result, rerender } = renderHook(() => useBilling(api), { wrapper });
    await waitFor(() => expect(result.current.me?.balance).toBe(1));

    act(() => { result.current.reload(); });
    userId = 2;
    rerender();

    expect(result.current).toMatchObject({ state: 'loading', me: null });
    expect(getMe).toHaveBeenCalledTimes(3);
    await act(async () => { next.resolve(meFixture({ balance: 2 })); });
    await act(async () => { late.resolve(meFixture({ balance: 1 })); });
    expect(result.current.me.balance).toBe(2);
  });

  it('ignores a reload captured for an outdated identity', async () => {
    const oldApi = makeApi({ getMe: vi.fn().mockResolvedValue(meFixture({ balance: 1 })) });
    const newApi = makeApi({ getMe: vi.fn().mockResolvedValue(meFixture({ balance: 2 })) });
    let api = oldApi;
    const { result, rerender } = renderHook(() => useBilling(api));
    await waitFor(() => expect(result.current.me?.balance).toBe(1));
    const staleRefresh = result.current.refresh;

    api = newApi;
    rerender();
    await waitFor(() => expect(result.current.me?.balance).toBe(2));
    await act(async () => { await staleRefresh(); });

    expect(oldApi.getMe).toHaveBeenCalledTimes(1);
    expect(result.current.me.balance).toBe(2);
  });
});
