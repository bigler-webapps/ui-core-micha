// @vitest-environment jsdom
// Reporting that an area was opened: at most one call per person, scope, area and local day in this browser window.
import React, { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), ensureCsrfToken: vi.fn() }));
vi.mock('../src/auth/apiClient', () => ({
  default: { get: api.get, post: api.post },
  ensureCsrfToken: api.ensureCsrfToken,
}));

import { AuthContext } from '../src/auth/AuthContext';
import { useActivityVisit } from '../src/components/activity/useActivityVisit';

const SCOPE = { appKey: 'shop', contentType: 'shop.event', objectId: 7, area: 'start' };

function Probe(props) {
  useActivityVisit(props);
  return null;
}

const tree = (props, user = { id: 1 }, strict = false) => {
  const inner = (
    <AuthContext.Provider value={{ user }}>
      <Probe {...props} />
    </AuthContext.Provider>
  );
  return strict ? <StrictMode>{inner}</StrictMode> : inner;
};

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const setVisibility = (state) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  api.post.mockReset().mockResolvedValue({ status: 204 });
  api.ensureCsrfToken.mockReset().mockResolvedValue('token');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 24, 10, 0, 0));
  window.sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
  delete document.visibilityState;
});

describe('useActivityVisit', () => {
  it('reports the shown area once with the token and the published body', async () => {
    render(tree(SCOPE));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.ensureCsrfToken).toHaveBeenCalled();
    expect(api.post).toHaveBeenCalledWith(
      '/api/activity/visits/',
      { app_key: 'shop', content_type: 'shop.event', object_id: '7', area: 'start' },
      { skipAuthRedirect: true },
    );
  });

  it('uses the apiBase of the app', async () => {
    render(tree({ ...SCOPE, apiBase: '/x/activity/' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post.mock.calls[0][0]).toBe('/x/activity/visits/');
  });

  it('sends nothing twice when the page draws itself again, in strict mode or after a remount', async () => {
    const view = render(tree(SCOPE, { id: 1 }, true));
    await flush();
    view.rerender(tree(SCOPE, { id: 1 }, true));
    view.rerender(tree({ ...SCOPE }, { id: 1 }, true));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(1);
    view.unmount();
    render(tree(SCOPE));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('reports the new area on a switch and not again when switched back', async () => {
    const view = render(tree(SCOPE));
    await flush();
    view.rerender(tree({ ...SCOPE, area: 'cashier' }));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.post.mock.calls[1][1].area).toBe('cashier');
    view.rerender(tree(SCOPE));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(2);
  });

  it('reports another object of the same area separately', async () => {
    const view = render(tree(SCOPE));
    await flush();
    view.rerender(tree({ ...SCOPE, objectId: 8 }));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.post.mock.calls[1][1].object_id).toBe('8');
  });

  it.each(['appKey', 'contentType', 'objectId', 'area'])('does nothing without %s', async (field) => {
    render(tree({ ...SCOPE, [field]: field === 'objectId' ? undefined : '' }));
    await flush();
    expect(api.post).not.toHaveBeenCalled();
    expect(api.ensureCsrfToken).not.toHaveBeenCalled();
  });

  it('sends nothing without sign-in', async () => {
    render(tree(SCOPE, null));
    await flush();
    expect(api.post).not.toHaveBeenCalled();
    cleanup();
    render(<Probe {...SCOPE} />);
    await flush();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('counts a second person on the same window separately', async () => {
    const view = render(tree(SCOPE, { id: 1 }));
    await flush();
    view.rerender(tree(SCOPE, { id: 2 }));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(2);
    view.rerender(tree(SCOPE, { id: 1 }));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(2);
  });

  it('reports again on a new local day when the window becomes visible, not on the same day', async () => {
    render(tree(SCOPE));
    await flush();
    act(() => setVisibility('visible'));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date(2026, 11, 24, 23, 59, 0));
    act(() => setVisibility('visible'));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date(2026, 11, 25, 0, 1, 0));
    act(() => setVisibility('hidden'));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(1);
    act(() => setVisibility('visible'));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(2);
    act(() => setVisibility('visible'));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(2);
  });

  it('checks the currently shown area on the new day, not the first one', async () => {
    const view = render(tree(SCOPE));
    await flush();
    view.rerender(tree({ ...SCOPE, area: 'cashier' }));
    await flush();
    vi.setSystemTime(new Date(2026, 11, 25, 8, 0, 0));
    act(() => setVisibility('visible'));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(3);
    expect(api.post.mock.calls[2][1].area).toBe('cashier');
  });

  it('stays silent on a failing call and does not repeat it', async () => {
    api.post.mockRejectedValue(new Error('429'));
    const view = render(tree(SCOPE));
    await flush();
    view.rerender(tree({ ...SCOPE }));
    view.unmount();
    render(tree(SCOPE));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('stays silent when the token call fails', async () => {
    api.ensureCsrfToken.mockRejectedValue(new Error('offline'));
    render(tree(SCOPE));
    await flush();
    expect(api.post).not.toHaveBeenCalled();
    cleanup();
    render(tree(SCOPE));
    await flush();
    expect(api.ensureCsrfToken).toHaveBeenCalledTimes(1);
  });

  it('falls back to memory when the storage throws', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied'); });
    const scope = { ...SCOPE, objectId: 4711 };
    const view = render(tree(scope));
    await flush();
    view.rerender(tree({ ...scope }));
    await flush();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('writes the mark into the window storage before the call finishes', async () => {
    let release;
    api.post.mockReturnValue(new Promise((r) => { release = r; }));
    render(tree(SCOPE));
    await flush();
    expect(window.sessionStorage.length).toBeGreaterThan(0);
    release({ status: 204 });
    await flush();
    expect(api.post).toHaveBeenCalledTimes(1);
  });
});
