// @vitest-environment jsdom
import React, { useContext } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';

const apiClient = vi.hoisted(() => ({
  ensureCsrfToken: vi.fn().mockResolvedValue(undefined),
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));
const authApi = vi.hoisted(() => ({
  fetchAuthMethods: vi.fn().mockResolvedValue({}),
  fetchCurrentUser: vi.fn(),
  fetchBootstrap: vi.fn(),
  logoutSession: vi.fn(),
}));
const sessionHook = vi.hoisted(() => ({
  isSessionRefusal: vi.fn((err) => [401, 403].includes(err?.response?.status)),
  registerOfflineSessionProbe: vi.fn(() => () => {}),
  reportOfflineAccount: vi.fn(() => Promise.resolve()),
  reportOfflineAccountEnded: vi.fn(() => Promise.resolve()),
}));

vi.mock('../src/auth/apiClient', () => apiClient);
vi.mock('../src/auth/authApi', () => authApi);
vi.mock('../src/offline/data/sessionHook', () => sessionHook);
vi.mock('../src/auth/ReauthModal', () => ({ ReauthModal: () => null }));

import { AuthContext, AuthProvider } from '../src/auth/AuthContext';

function Probe() {
  const { user, loading, refreshUser } = useContext(AuthContext);
  return (
    <div>
      <span data-testid="first-name">{user?.first_name || ''}</span>
      <span data-testid="loading">{String(loading)}</span>
      <button type="button" onClick={() => refreshUser()}>refresh</button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('re-fetches the current user and updates context state', async () => {
    authApi.fetchCurrentUser
      .mockResolvedValueOnce({ id: 1, first_name: 'Ada' })
      .mockResolvedValueOnce({ id: 1, first_name: 'Grace' });

    render(<AuthProvider><Probe /></AuthProvider>);

    await waitFor(() => expect(screen.getByTestId('first-name').textContent).toBe('Ada'));

    screen.getByRole('button', { name: 'refresh' }).click();

    await waitFor(() => expect(screen.getByTestId('first-name').textContent).toBe('Grace'));
    expect(authApi.fetchCurrentUser).toHaveBeenCalledTimes(2);
  });

  it('starts auth methods and current user together after CSRF, then waits for both', async () => {
    let resolveCsrf;
    let resolveMethods;
    let resolveUser;
    const callOrder = [];

    apiClient.ensureCsrfToken.mockImplementation(() => new Promise((resolve) => {
      resolveCsrf = resolve;
    }));
    authApi.fetchAuthMethods.mockImplementation(() => {
      callOrder.push('auth-methods');
      return new Promise((resolve) => {
        resolveMethods = resolve;
      });
    });
    authApi.fetchCurrentUser.mockImplementation(() => {
      callOrder.push('current-user');
      return new Promise((resolve) => {
        resolveUser = resolve;
      });
    });

    render(<AuthProvider><Probe /></AuthProvider>);

    expect(callOrder).toEqual([]);
    resolveCsrf();

    await waitFor(() => expect(callOrder).toEqual(['auth-methods', 'current-user']));
    expect(screen.getByTestId('loading').textContent).toBe('true');

    resolveUser({ id: 1, first_name: 'Ada' });
    await Promise.resolve();
    expect(screen.getByTestId('loading').textContent).toBe('true');

    resolveMethods({ password_login: false });
    await waitFor(() => expect(screen.getByTestId('loading').textContent).toBe('false'));
    expect(screen.getByTestId('first-name').textContent).toBe('Ada');
  });

  it('still sets the user when auth-methods fails but current-user succeeds', async () => {
    let resolveUser;

    apiClient.ensureCsrfToken.mockResolvedValue(undefined);
    authApi.fetchAuthMethods.mockRejectedValue(new Error('auth-methods unavailable'));
    authApi.fetchCurrentUser.mockImplementation(() => new Promise((resolve) => {
      resolveUser = resolve;
    }));

    render(<AuthProvider><Probe /></AuthProvider>);

    await waitFor(() => expect(authApi.fetchAuthMethods).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('loading').textContent).toBe('true');

    resolveUser({ id: 1, first_name: 'Ada' });
    await waitFor(() => expect(screen.getByTestId('loading').textContent).toBe('false'));
    expect(screen.getByTestId('first-name').textContent).toBe('Ada');
  });

  it('preserves the unauthenticated state after a current-user failure', async () => {
    let resolveMethods;

    apiClient.ensureCsrfToken.mockResolvedValue(undefined);
    authApi.fetchAuthMethods.mockImplementation(() => new Promise((resolve) => {
      resolveMethods = resolve;
    }));
    authApi.fetchCurrentUser.mockRejectedValue(new Error('Unauthenticated'));

    render(<AuthProvider><Probe /></AuthProvider>);

    await waitFor(() => expect(authApi.fetchCurrentUser).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('loading').textContent).toBe('true');

    resolveMethods({ password_login: false });
    await waitFor(() => expect(screen.getByTestId('loading').textContent).toBe('false'));
    expect(screen.getByTestId('first-name').textContent).toBe('');
  });

  describe('pending sign-out', () => {
    const MARK_KEY = 'ucm-auth-signout-pending';
    let probe;

    function Actions() {
      const { user, loading, logout, login, refreshUser } = useContext(AuthContext);
      return (
        <div>
          <span data-testid="first-name">{user?.first_name || ''}</span>
          <span data-testid="loading">{String(loading)}</span>
          <button type="button" onClick={() => logout()}>logout</button>
          <button type="button" onClick={() => login({ id: 2, first_name: 'Linus' })}>login</button>
          <button type="button" onClick={() => refreshUser()}>refresh</button>
        </div>
      );
    }

    const httpError = (status) => Object.assign(new Error(`HTTP ${status}`), {
      response: status ? { status } : undefined,
    });
    const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    const firstName = () => screen.getByTestId('first-name').textContent;
    const mark = () => window.localStorage.getItem(MARK_KEY);
    function deferred() {
      let resolve;
      const promise = new Promise((res) => { resolve = res; });
      return { promise, resolve };
    }

    beforeEach(() => {
      window.localStorage.clear();
      probe = undefined;
      apiClient.ensureCsrfToken.mockReset().mockResolvedValue(undefined);
      apiClient.default.get.mockReset();
      apiClient.default.post.mockReset();
      apiClient.default.delete.mockReset();
      authApi.fetchAuthMethods.mockReset().mockResolvedValue({});
      authApi.fetchCurrentUser.mockReset().mockRejectedValue(new Error('Unauthenticated'));
      authApi.fetchBootstrap.mockReset();
      authApi.logoutSession.mockReset().mockResolvedValue('confirmed');
      sessionHook.reportOfflineAccount.mockReset().mockResolvedValue(undefined);
      sessionHook.reportOfflineAccountEnded.mockReset().mockResolvedValue(undefined);
      sessionHook.registerOfflineSessionProbe.mockReset().mockImplementation((fn) => {
        probe = fn;
        return () => {};
      });
    });

    async function signedIn() {
      authApi.fetchCurrentUser.mockResolvedValue({ id: 1, first_name: 'Ada' });
      render(<AuthProvider><Actions /></AuthProvider>);
      await waitFor(() => expect(firstName()).toBe('Ada'));
    }

    async function signedInThenLogout() {
      await signedIn();
      screen.getByRole('button', { name: 'logout' }).click();
      await waitFor(() => expect(firstName()).toBe(''));
    }

    it.each([
      [401, 'confirmed'],
      [404, 'confirmed'],
      [410, 'confirmed'],
      [500, 'not_reached'],
      [503, 'not_reached'],
      [0, 'not_reached'],
      [403, 'refused'],
    ])('logoutSession resolves with the outcome for status %i', async (status, outcome) => {
      const { logoutSession } = await vi.importActual('../src/auth/authApi');
      apiClient.default.delete.mockRejectedValue(httpError(status));
      await expect(logoutSession()).resolves.toBe(outcome);
    });

    it('logoutSession resolves "confirmed" on success', async () => {
      const { logoutSession } = await vi.importActual('../src/auth/authApi');
      apiClient.default.delete.mockResolvedValue({ status: 204 });
      await expect(logoutSession()).resolves.toBe('confirmed');
    });

    it('leaves a mark without personal data when the sign-out gets no answer, and none when it succeeds', async () => {
      authApi.logoutSession.mockResolvedValueOnce('not_reached');
      await signedInThenLogout();
      expect(mark()).toMatch(/^[a-z0-9-]+$/);
      expect(mark()).not.toMatch(/Ada/);

      cleanup();
      window.localStorage.clear();
      await signedInThenLogout();
      expect(authApi.logoutSession).toHaveBeenCalledTimes(2);
      expect(mark()).toBeNull();
    });

    it.each([
      ['not_reached', true],
      ['refused', false],
      ['confirmed', false],
    ])('after a sign-out answered "%s" the mark stands: %s', async (outcome, stands) => {
      authApi.logoutSession.mockResolvedValueOnce(outcome);
      await signedInThenLogout();
      expect(mark() !== null).toBe(stands);
    });

    it('has the mark set while the sign-out request is still pending', async () => {
      const request = deferred();
      authApi.logoutSession.mockReturnValueOnce(request.promise);
      await signedIn();
      screen.getByRole('button', { name: 'logout' }).click();

      await waitFor(() => expect(mark()).not.toBeNull());
      request.resolve('confirmed');
      await waitFor(() => expect(mark()).toBeNull());
    });

    it('sends the pending sign-out after a reload, reports the saved data first, and reads the user afterwards', async () => {
      window.localStorage.setItem(MARK_KEY, 'earlier');
      const order = [];
      sessionHook.reportOfflineAccountEnded.mockImplementation(async () => { order.push('ended'); });
      authApi.logoutSession.mockImplementation(async () => {
        order.push('logout');
        return 'confirmed';
      });
      authApi.fetchCurrentUser.mockImplementation(async () => {
        order.push('current-user');
        return { id: 1, first_name: 'Ada' };
      });

      render(<AuthProvider><Actions /></AuthProvider>);

      await waitFor(() => expect(screen.getByTestId('loading').textContent).toBe('false'));
      expect(order.slice(0, 3)).toEqual(['ended', 'logout', 'current-user']);
      expect(mark()).toBeNull();
    });

    it('reads bootstrap data only after the sign-out was confirmed', async () => {
      window.localStorage.setItem(MARK_KEY, 'earlier');
      const request = deferred();
      authApi.logoutSession.mockReturnValueOnce(request.promise);
      authApi.fetchBootstrap.mockResolvedValue({ user: { id: 1, first_name: 'Ada' }, extensions: {} });

      render(<AuthProvider bootstrap><Actions /></AuthProvider>);

      await waitFor(() => expect(authApi.logoutSession).toHaveBeenCalledTimes(1));
      await flush();
      expect(authApi.fetchBootstrap).not.toHaveBeenCalled();

      request.resolve('confirmed');
      await waitFor(() => expect(firstName()).toBe('Ada'));
      expect(authApi.fetchBootstrap).toHaveBeenCalledTimes(1);
    });

    it('keeps nobody signed in while the retry fails, and sends again when the network returns', async () => {
      window.localStorage.setItem(MARK_KEY, 'earlier');
      authApi.logoutSession.mockResolvedValueOnce('not_reached');
      authApi.fetchCurrentUser.mockResolvedValue({ id: 1, first_name: 'Ada' });

      render(<AuthProvider><Actions /></AuthProvider>);

      await waitFor(() => expect(screen.getByTestId('loading').textContent).toBe('false'));
      expect(firstName()).toBe('');
      expect(authApi.fetchCurrentUser).not.toHaveBeenCalled();
      expect(mark()).toBe('earlier');

      window.dispatchEvent(new Event('online'));
      await waitFor(() => expect(mark()).toBeNull());
      expect(authApi.logoutSession).toHaveBeenCalledTimes(2);
      expect(firstName()).toBe('');
    });

    it('clears a signed-in user and reports the saved data as ended when the network returns', async () => {
      await signedIn();
      sessionHook.reportOfflineAccountEnded.mockClear();
      window.localStorage.setItem(MARK_KEY, 'other-window');

      window.dispatchEvent(new Event('online'));

      await waitFor(() => expect(firstName()).toBe(''));
      expect(sessionHook.reportOfflineAccountEnded).toHaveBeenCalled();
      expect(authApi.logoutSession).toHaveBeenCalledTimes(1);
      expect(mark()).toBeNull();
    });

    it('does not wipe a session opened while the pending send is in flight', async () => {
      window.localStorage.setItem(MARK_KEY, 'earlier');
      authApi.logoutSession.mockResolvedValueOnce('not_reached');
      render(<AuthProvider><Actions /></AuthProvider>);
      await waitFor(() => expect(screen.getByTestId('loading').textContent).toBe('false'));

      const request = deferred();
      authApi.logoutSession.mockReturnValueOnce(request.promise);
      window.dispatchEvent(new Event('online'));
      await waitFor(() => expect(authApi.logoutSession).toHaveBeenCalledTimes(2));

      screen.getByRole('button', { name: 'login' }).click();
      await waitFor(() => expect(firstName()).toBe('Linus'));
      expect(mark()).toBeNull();
      sessionHook.reportOfflineAccountEnded.mockClear();

      request.resolve('confirmed');
      await flush();
      expect(firstName()).toBe('Linus');
      expect(sessionHook.reportOfflineAccountEnded).not.toHaveBeenCalled();
      expect(authApi.logoutSession).toHaveBeenCalledTimes(2);
    });

    it('removes the mark on a new sign-in so it never ends the newer session', async () => {
      window.localStorage.setItem(MARK_KEY, 'earlier');
      authApi.logoutSession.mockResolvedValue('not_reached');

      render(<AuthProvider><Actions /></AuthProvider>);
      await waitFor(() => expect(screen.getByTestId('loading').textContent).toBe('false'));

      screen.getByRole('button', { name: 'login' }).click();
      await waitFor(() => expect(firstName()).toBe('Linus'));
      expect(mark()).toBeNull();

      authApi.logoutSession.mockClear();
      window.dispatchEvent(new Event('online'));
      await flush();
      expect(authApi.logoutSession).not.toHaveBeenCalled();
      expect(firstName()).toBe('Linus');
    });

    it('does not let the answer of an older sign-out clear the mark of a newer one', async () => {
      const older = deferred();
      authApi.logoutSession.mockReturnValueOnce(older.promise).mockResolvedValueOnce('not_reached');
      await signedIn();

      screen.getByRole('button', { name: 'logout' }).click();
      await waitFor(() => expect(mark()).not.toBeNull());
      const olderMark = mark();

      screen.getByRole('button', { name: 'logout' }).click();
      await waitFor(() => expect(authApi.logoutSession).toHaveBeenCalledTimes(2));
      await flush();
      const newerMark = mark();
      expect(newerMark).not.toBeNull();
      expect(newerMark).not.toBe(olderMark);

      older.resolve('confirmed');
      await flush();
      expect(mark()).toBe(newerMark);
    });

    it('keeps the sign-out pending for the page lifetime when the storage cannot be written', async () => {
      const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('QuotaExceededError');
      });
      try {
        authApi.logoutSession.mockResolvedValueOnce('not_reached');
        await signedInThenLogout();
        expect(mark()).toBeNull();

        window.dispatchEvent(new Event('online'));
        await waitFor(() => expect(authApi.logoutSession).toHaveBeenCalledTimes(2));
        await flush();

        // Confirmed: the memory value is reset too, so nothing is sent again.
        window.dispatchEvent(new Event('online'));
        await flush();
        expect(authApi.logoutSession).toHaveBeenCalledTimes(2);
      } finally {
        setItem.mockRestore();
      }
    });

    describe('offline session probe', () => {
      it('rejects and reads nobody while the sign-out stays pending', async () => {
        await signedIn();
        window.localStorage.setItem(MARK_KEY, 'earlier');
        authApi.logoutSession.mockResolvedValueOnce('not_reached');
        authApi.fetchCurrentUser.mockClear();
        sessionHook.reportOfflineAccountEnded.mockClear();

        await expect(probe()).rejects.toThrow('Sign-out pending');
        expect(authApi.fetchCurrentUser).not.toHaveBeenCalled();
        expect(sessionHook.reportOfflineAccountEnded).toHaveBeenCalled();
        await waitFor(() => expect(firstName()).toBe(''));
      });

      it('sends the pending sign-out before it reads the current user', async () => {
        await signedIn();
        window.localStorage.setItem(MARK_KEY, 'earlier');
        const order = [];
        authApi.logoutSession.mockImplementation(async () => {
          order.push('logout');
          return 'confirmed';
        });
        authApi.fetchCurrentUser.mockImplementation(async () => {
          order.push('current-user');
          return { id: 1, first_name: 'Ada' };
        });

        await probe();
        expect(order).toEqual(['logout', 'current-user']);
      });

      it('does not report a user when a sign-out became pending meanwhile', async () => {
        await signedIn();
        sessionHook.reportOfflineAccount.mockClear();
        authApi.fetchCurrentUser.mockImplementation(async () => {
          window.localStorage.setItem(MARK_KEY, 'newer');
          return { id: 1, first_name: 'Ada' };
        });

        await expect(probe()).rejects.toThrow('Sign-out pending');
        expect(sessionHook.reportOfflineAccount).not.toHaveBeenCalled();
      });
    });

    describe('refreshUser', () => {
      it('signs the window out and reads no user while the sign-out stays pending', async () => {
        await signedIn();
        window.localStorage.setItem(MARK_KEY, 'earlier');
        authApi.logoutSession.mockResolvedValueOnce('not_reached');
        authApi.fetchCurrentUser.mockClear();
        sessionHook.reportOfflineAccountEnded.mockClear();

        screen.getByRole('button', { name: 'refresh' }).click();

        await waitFor(() => expect(firstName()).toBe(''));
        expect(authApi.fetchCurrentUser).not.toHaveBeenCalled();
        expect(sessionHook.reportOfflineAccountEnded).toHaveBeenCalled();
        expect(mark()).toBe('earlier');
      });

      it('does not restore a user when a sign-out became pending while it was read', async () => {
        await signedIn();
        const request = deferred();
        authApi.fetchCurrentUser.mockReturnValueOnce(request.promise);

        screen.getByRole('button', { name: 'refresh' }).click();
        await waitFor(() => expect(authApi.fetchCurrentUser).toHaveBeenCalledTimes(2));
        window.localStorage.setItem(MARK_KEY, 'newer');
        request.resolve({ id: 1, first_name: 'Grace' });
        await flush();

        expect(firstName()).toBe('Ada');
      });
    });

    describe('sign-in entry points', () => {
      it('does not hand back the current user on 409 while the sign-out stays pending', async () => {
        const { loginWithPassword } = await vi.importActual('../src/auth/authApi');
        window.localStorage.setItem(MARK_KEY, 'earlier');
        authApi.logoutSession.mockResolvedValueOnce('not_reached');
        apiClient.default.post.mockRejectedValue(httpError(409));
        apiClient.default.get.mockResolvedValue({ data: { id: 1 } });

        await expect(loginWithPassword('a@example.org', 'secret')).rejects.toBeTruthy();
        expect(apiClient.default.get).not.toHaveBeenCalled();
      });

      it('sends the pending sign-out first and then answers 409 as before', async () => {
        const { loginWithPassword } = await vi.importActual('../src/auth/authApi');
        window.localStorage.setItem(MARK_KEY, 'earlier');
        apiClient.default.post.mockRejectedValue(httpError(409));
        apiClient.default.get.mockResolvedValue({ data: { id: 1 } });

        await expect(loginWithPassword('a@example.org', 'secret'))
          .resolves.toEqual({ user: { id: 1 }, needsMfa: false });
        expect(authApi.logoutSession).toHaveBeenCalledTimes(1);
        expect(mark()).toBeNull();
      });

      it('does not redirect to a social provider while the sign-out stays pending', async () => {
        const { startSocialLogin } = await vi.importActual('../src/utils/authService');
        window.localStorage.setItem(MARK_KEY, 'earlier');
        authApi.logoutSession.mockResolvedValueOnce('not_reached');

        await expect(startSocialLogin('google')).rejects.toBeTruthy();
        expect(document.querySelector('form')).toBeNull();
        expect(apiClient.default.get).not.toHaveBeenCalled();
      });
    });
  });

  describe('when it could not be checked who is signed in', () => {
    let auth;
    function Capture() {
      auth = useContext(AuthContext);
      return null;
    }

    const failure = (status, data) => Object.assign(new Error(`HTTP ${status}`), {
      response: status ? { status, data } : undefined,
    });
    const run = (work) => act(async () => { await work(); });

    beforeEach(() => {
      window.localStorage.clear();
      auth = undefined;
      apiClient.ensureCsrfToken.mockReset().mockResolvedValue(undefined);
      authApi.fetchAuthMethods.mockReset().mockResolvedValue({});
      authApi.fetchCurrentUser.mockReset().mockRejectedValue(failure(0));
      authApi.logoutSession.mockReset().mockResolvedValue('confirmed');
    });

    async function started() {
      render(<AuthProvider><Capture /></AuthProvider>);
      await waitFor(() => expect(auth.loading).toBe(false));
    }

    it.each([
      [401, { code: 'not_authenticated' }],
      [401, undefined],
      [403, { code: 'not_authenticated' }],
      [403, { detail: 'no' }],
    ])('counts %i with body %o as signed out', async (status, data) => {
      authApi.fetchCurrentUser.mockRejectedValue(failure(status, data));
      await started();
      expect(auth.user).toBeNull();
      expect(auth.sessionUnchecked).toBeNull();
    });

    it.each([
      [0, 'unreachable'],
      [429, 'rate_limited'],
      [404, 'unreachable'],
      [500, 'unreachable'],
      [503, 'unreachable'],
    ])('counts status %i as not known and reports no end of the saved data', async (status, reason) => {
      authApi.fetchCurrentUser.mockRejectedValue(failure(status));
      await started();
      expect(auth.user).toBeNull();
      expect(auth.sessionUnchecked).toBe(reason);
      expect(sessionHook.reportOfflineAccountEnded).not.toHaveBeenCalled();
    });

    it.each([
      ['a success', () => Promise.resolve({ id: 1, first_name: 'Ada' }), 'signed_in', null, 'Ada'],
      ['a refusal', () => Promise.reject(failure(401)), 'signed_out', null, undefined],
      ['a renewed failure', () => Promise.reject(failure(429)), 'unchecked', 'rate_limited', undefined],
    ])('tries again once, with %s', async (_label, respond, outcome, reason, name) => {
      await started();
      authApi.fetchCurrentUser.mockReset().mockImplementation(respond);
      authApi.fetchAuthMethods.mockResolvedValue({ password_login: false });
      let outcomes;

      await run(async () => { outcomes = await Promise.all([auth.recheckSession(), auth.recheckSession()]); });

      expect(outcomes).toEqual([outcome, outcome]);
      expect(authApi.fetchCurrentUser).toHaveBeenCalledOnce();
      expect(auth.sessionUnchecked).toBe(reason);
      expect(auth.user?.first_name).toBe(name);
      expect(auth.authMethods.password_login).toBe(false);
    });

    it.each([
      ['a sign-in', () => auth.login({ id: 2, first_name: 'Linus' })],
      ['a sign-out', () => auth.logout()],
      ['a successful refreshUser', () => {
        authApi.fetchCurrentUser.mockResolvedValueOnce({ id: 1, first_name: 'Ada' });
        return auth.refreshUser();
      }],
    ])('ends "not known" with %s', async (_label, next) => {
      await started();
      await run(next);
      expect(auth.sessionUnchecked).toBeNull();
    });

    it.each([
      ['sign-in', () => auth.login({ id: 2, first_name: 'Linus' }), 'Linus'],
      ['sign-out', () => auth.logout(), undefined],
    ])('changes nothing with an answer that arrives after a %s', async (_label, next, name) => {
      await started();
      let reject;
      authApi.fetchCurrentUser.mockReturnValueOnce(new Promise((_resolve, rej) => { reject = rej; }));
      let attempt;
      await run(() => { attempt = auth.recheckSession(); });
      await run(next);

      let outcome;
      await run(async () => {
        reject(failure(500));
        outcome = await attempt;
      });

      expect(outcome).toBe('outdated');
      expect(auth.user?.first_name).toBe(name);
      expect(auth.sessionUnchecked).toBeNull();
    });

    it('ends "not known" with a sign-out still waiting for the server', async () => {
      await started();
      expect(auth.sessionUnchecked).toBe('unreachable');
      window.localStorage.setItem('ucm-auth-signout-pending', 'earlier');
      authApi.logoutSession.mockResolvedValue('not_reached');

      await run(() => auth.recheckSession());

      expect(authApi.logoutSession).toHaveBeenCalledOnce();
      expect(auth.sessionUnchecked).toBeNull();
      expect(auth.user).toBeNull();
      expect(auth.loading).toBe(false);
    });

    it('keeps a successful refreshUser when an older pending attempt then fails', async () => {
      await started();
      let reject;
      authApi.fetchCurrentUser.mockReturnValueOnce(new Promise((_resolve, rej) => { reject = rej; }));
      let attempt;
      await run(() => { attempt = auth.recheckSession(); });
      expect(authApi.fetchCurrentUser).toHaveBeenCalledTimes(2);
      authApi.fetchCurrentUser.mockResolvedValueOnce({ id: 1, first_name: 'Ada' });
      await run(() => auth.refreshUser());

      let outcome;
      await run(async () => {
        reject(failure(500));
        outcome = await attempt;
      });

      expect(outcome).toBe('outdated');
      expect(auth.user?.first_name).toBe('Ada');
      expect(auth.sessionUnchecked).toBeNull();
    });
  });

  describe('answers that arrive after a sign-in or sign-out', () => {
    function Actions() {
      const { user, loading, logout, login, refreshUser } = useContext(AuthContext);
      return (
        <div>
          <span data-testid="first-name">{user?.first_name || ''}</span>
          <span data-testid="loading">{String(loading)}</span>
          <button type="button" onClick={() => logout()}>logout</button>
          <button type="button" onClick={() => login({ id: 2, first_name: 'Linus' })}>login</button>
          <button type="button" onClick={() => refreshUser().catch(() => {})}>refresh</button>
        </div>
      );
    }

    const httpError = (status) => Object.assign(new Error(`HTTP ${status}`), { response: { status } });
    const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    const firstName = () => screen.getByTestId('first-name').textContent;
    const loadingText = () => screen.getByTestId('loading').textContent;
    function deferred() {
      let resolve;
      let reject;
      const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
      return { promise, resolve, reject };
    }

    beforeEach(() => {
      window.localStorage.clear();
      apiClient.ensureCsrfToken.mockReset().mockResolvedValue(undefined);
      authApi.fetchAuthMethods.mockReset().mockResolvedValue({});
      authApi.fetchCurrentUser.mockReset().mockRejectedValue(new Error('Unauthenticated'));
      authApi.fetchBootstrap.mockReset();
      authApi.logoutSession.mockReset().mockResolvedValue('confirmed');
      sessionHook.reportOfflineAccount.mockReset().mockResolvedValue(undefined);
      sessionHook.reportOfflineAccountEnded.mockReset().mockResolvedValue(undefined);
      sessionHook.registerOfflineSessionProbe.mockReset().mockImplementation(() => () => {});
    });

    async function startUpHeldBack() {
      const request = deferred();
      authApi.fetchCurrentUser.mockReturnValueOnce(request.promise);
      render(<AuthProvider><Actions /></AuthProvider>);
      await waitFor(() => expect(authApi.fetchCurrentUser).toHaveBeenCalledTimes(1));
      return request;
    }

    it.each([
      ['nobody', (request) => request.resolve(null)],
      ['a 401', (request) => request.reject(httpError(401))],
      ['a failed request', (request) => request.reject(new Error('network'))],
    ])('keeps a sign-in that happened before the older start-up answer "%s"', async (_label, answer) => {
      const request = await startUpHeldBack();

      screen.getByRole('button', { name: 'login' }).click();
      await waitFor(() => expect(firstName()).toBe('Linus'));
      sessionHook.reportOfflineAccountEnded.mockClear();

      answer(request);
      await waitFor(() => expect(loadingText()).toBe('false'));
      await flush();
      expect(firstName()).toBe('Linus');
      expect(sessionHook.reportOfflineAccountEnded).not.toHaveBeenCalled();
    });

    it('does not apply or report an older start-up answer that names another person', async () => {
      const request = await startUpHeldBack();

      screen.getByRole('button', { name: 'login' }).click();
      await waitFor(() => expect(firstName()).toBe('Linus'));

      request.resolve({ id: 9, first_name: 'Ada' });
      await waitFor(() => expect(loadingText()).toBe('false'));
      await flush();
      expect(firstName()).toBe('Linus');
      expect(sessionHook.reportOfflineAccount).not.toHaveBeenCalledWith(9);
    });

    it('does not restore a person who signed out when an older start-up answer names them', async () => {
      const request = await startUpHeldBack();

      screen.getByRole('button', { name: 'logout' }).click();
      await waitFor(() => expect(authApi.logoutSession).toHaveBeenCalledTimes(1));
      await flush();

      request.resolve({ id: 1, first_name: 'Ada' });
      await waitFor(() => expect(loadingText()).toBe('false'));
      await flush();
      expect(firstName()).toBe('');
      expect(sessionHook.reportOfflineAccount).not.toHaveBeenCalledWith(1);
    });

    async function refreshHeldBack() {
      authApi.fetchCurrentUser.mockResolvedValueOnce({ id: 1, first_name: 'Ada' });
      render(<AuthProvider><Actions /></AuthProvider>);
      await waitFor(() => expect(firstName()).toBe('Ada'));
      const request = deferred();
      authApi.fetchCurrentUser.mockReturnValueOnce(request.promise);
      screen.getByRole('button', { name: 'refresh' }).click();
      await waitFor(() => expect(authApi.fetchCurrentUser).toHaveBeenCalledTimes(2));
      return request;
    }

    it('ignores an older refreshUser answer after a sign-in', async () => {
      const request = await refreshHeldBack();

      screen.getByRole('button', { name: 'login' }).click();
      await waitFor(() => expect(firstName()).toBe('Linus'));

      request.resolve({ id: 9, first_name: 'Grace' });
      await flush();
      expect(firstName()).toBe('Linus');
      expect(sessionHook.reportOfflineAccount).not.toHaveBeenCalledWith(9);
    });

    it('does not restore a person who signed out when an older refreshUser answer names them', async () => {
      const request = await refreshHeldBack();

      screen.getByRole('button', { name: 'logout' }).click();
      await waitFor(() => expect(firstName()).toBe(''));
      sessionHook.reportOfflineAccount.mockClear();

      request.resolve({ id: 1, first_name: 'Ada' });
      await flush();
      expect(firstName()).toBe('');
      expect(sessionHook.reportOfflineAccount).not.toHaveBeenCalled();
    });

    it('does not restore a person named by a current-user request sent while the sign-out was in flight', async () => {
      const csrf = deferred();
      const signOut = deferred();
      const answer = deferred();
      apiClient.ensureCsrfToken.mockReturnValueOnce(csrf.promise);
      authApi.logoutSession.mockReturnValueOnce(signOut.promise);
      authApi.fetchCurrentUser.mockReturnValueOnce(answer.promise);
      render(<AuthProvider><Actions /></AuthProvider>);
      await waitFor(() => expect(apiClient.ensureCsrfToken).toHaveBeenCalledTimes(1));

      screen.getByRole('button', { name: 'logout' }).click();
      await waitFor(() => expect(authApi.logoutSession).toHaveBeenCalledTimes(1));

      csrf.resolve();
      await waitFor(() => expect(authApi.fetchCurrentUser).toHaveBeenCalledTimes(1));
      signOut.resolve('confirmed');
      await flush();

      answer.resolve({ id: 1, first_name: 'Ada' });
      await waitFor(() => expect(loadingText()).toBe('false'));
      await flush();
      expect(firstName()).toBe('');
      expect(sessionHook.reportOfflineAccount).not.toHaveBeenCalledWith(1);
    });

    describe('sign-outs that complete a pending sign-out', () => {
      const MARK_KEY = 'ucm-auth-signout-pending';

      it('does not restore a person when the online handler signed out before an older start-up answer', async () => {
        const request = await startUpHeldBack();
        window.localStorage.setItem(MARK_KEY, 'other-window');

        window.dispatchEvent(new Event('online'));
        await waitFor(() => expect(window.localStorage.getItem(MARK_KEY)).toBeNull());
        await flush();

        request.resolve({ id: 1, first_name: 'Ada' });
        await waitFor(() => expect(loadingText()).toBe('false'));
        await flush();
        expect(firstName()).toBe('');
        expect(sessionHook.reportOfflineAccount).not.toHaveBeenCalledWith(1);
      });

      it('does not restore a person when the offline session probe signed out before an older start-up answer', async () => {
        let probe;
        sessionHook.registerOfflineSessionProbe.mockReset().mockImplementation((fn) => {
          probe = fn;
          return () => {};
        });
        const request = await startUpHeldBack();
        window.localStorage.setItem(MARK_KEY, 'other-window');
        authApi.fetchCurrentUser.mockRejectedValue(httpError(401));

        await probe();
        await flush();

        request.resolve({ id: 1, first_name: 'Ada' });
        await waitFor(() => expect(loadingText()).toBe('false'));
        await flush();
        expect(firstName()).toBe('');
        expect(sessionHook.reportOfflineAccount).not.toHaveBeenCalledWith(1);
      });

      it('does not restore a person when refreshUser signed out before an older refreshUser answer', async () => {
        const request = await refreshHeldBack();
        window.localStorage.setItem(MARK_KEY, 'other-window');

        screen.getByRole('button', { name: 'refresh' }).click();
        await waitFor(() => expect(window.localStorage.getItem(MARK_KEY)).toBeNull());
        await waitFor(() => expect(firstName()).toBe(''));
        sessionHook.reportOfflineAccount.mockClear();

        request.resolve({ id: 1, first_name: 'Grace' });
        await flush();
        expect(firstName()).toBe('');
        expect(sessionHook.reportOfflineAccount).not.toHaveBeenCalled();
      });
    });
  });
});
