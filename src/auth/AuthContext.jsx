// src/auth/AuthContext.jsx
import React, {
  createContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { ensureCsrfToken } from './apiClient'; // <--- IMPORT ADDED
import {
  isSessionRefusal,
  registerOfflineSessionProbe,
  reportOfflineAccount,
  reportOfflineAccountEnded,
} from '../offline/data/sessionHook';
import {
  fetchAuthMethods,
  fetchCurrentUser,
  fetchBootstrap,
  logoutSession,
} from './authApi';
import { ReauthModal } from './ReauthModal';
import { endPushOnSignOut, reconcilePushOnSignIn } from '../notifications/pushSession';
import {
  clearPendingSignOut,
  hasPendingSignOut,
  isPendingSignOut,
  markPendingSignOut,
  sendPendingSignOut,
} from './pendingSignOut';

export const AuthContext = createContext(null);

const DEFAULT_AUTH_METHODS = {
  password_login: true,
  password_reset: true,
  signup: true,
  signup_modes: ['self_signup_access_code'],
  turnstile_site_key: '',
  password_change: true,
  social_login: true,
  social_providers: ['google', 'microsoft'],
  passkey_login: true,
  passkeys_manage: true,
  mfa_totp: true,
  mfa_recovery_codes: true,
  mfa_enabled: true,
  required_auth_factor_count: 1,
  two_factor_required: false,
  qr_signup_enabled: false,
};

const mapUserFromApi = (data) => {
  const profile = data?.profile || {};
  return {
    ...data,
    id: data?.id,
    username: data?.username,
    email: data?.email,
    first_name: data?.first_name,
    last_name: data?.last_name,
    role: data?.role ?? profile?.role ?? null,
    language: data?.language ?? profile?.language ?? 'en',
    is_superuser: Boolean(data?.is_superuser),
    is_new: Boolean(data?.is_new ?? profile?.is_new),
    is_invited: Boolean(data?.is_invited ?? profile?.is_invited),
    accepted_privacy_statement: Boolean(
      data?.accepted_privacy_statement ?? profile?.accepted_privacy_statement
    ),
    accepted_convenience_cookies: Boolean(
      data?.accepted_convenience_cookies ?? profile?.accepted_convenience_cookies
    ),
    is_support_agent: Boolean(data?.is_support_agent ?? profile?.is_support_agent),
    support_contact_id: data?.support_contact_id ?? profile?.support_contact_id ?? null,
    security_state: data?.security_state,
    // A server that does not say so has no accounts without a password.
    has_password: data?.has_password ?? true,
    available_roles: data?.available_roles || [],
    ui_permissions: data?.ui_permissions || {},
    can_manage_support_agents: Boolean(data?.can_manage_support_agents),
    can_manage: Boolean(data?.can_manage),
    is_active: data?.is_active,
    successful_login: Boolean(data?.successful_login ?? data?.last_login),
    last_login: data?.last_login,
    date_joined: data?.date_joined,
  };
};

// Why the question "who is signed in" stayed open, or `null` when the server answered it with a refusal.
const uncheckedReason = (error) => {
  const status = error?.response?.status;
  if (status === 401 || status === 403) return null;
  return status === 429 ? 'rate_limited' : 'unreachable';
};

/**
 * `logo` (a URL or a React node) is shown on the card of the shared sign-in pages; without it their title
 * stands alone.
 */
export const AuthProvider = ({ children, bootstrap = false, logo = null }) => {
  const [user, setUser] = useState(null);
  const [authMethods, setAuthMethods] = useState(DEFAULT_AUTH_METHODS);
  const [loading, setLoading] = useState(true);
  const [notificationSeed, setNotificationSeed] = useState(null);
  const [bootstrapExtensions, setBootstrapExtensions] = useState({});
  // Counts the sign-ins of this window, so that signing in again as the same person looks at push again.
  const [signIns, setSignIns] = useState(0);
  // `null`, or why it is not known who is signed in: 'rate_limited' or 'unreachable'. `user` is `null` then.
  const [sessionUnchecked, setSessionUnchecked] = useState(null);
  // Counts the successful `refreshUser` answers: an older failed question must not undo one.
  const refreshCount = useRef(0);
  const isProviderMounted = useRef(false);
  const runningRecheck = useRef(null);

  // Counts the sign-ins and sign-outs of this window. An answer about the current user that was requested under
  // an older count is outdated: a later sign-in or sign-out is the newer state and the answer must not undo it.
  const sessionEpoch = useRef(0);
  // Counts the `login` calls of this window, so a sign-out can tell that a sign-in happened while it ran.
  const loginCount = useRef(0);

  const consumeBootstrapNotificationSeed = useCallback(() => {
    setNotificationSeed(null);
  }, []);

  // Bootstrap data belongs to the person it was loaded for; drop it when the session changes hands.
  const clearBootstrapData = useCallback(() => {
    setBootstrapExtensions({});
    setNotificationSeed(null);
  }, []);

  // Asks who is signed in: at the start and again on request (`recheckSession`). `since` is the sign-in count at
  // the press of a new attempt; without it each request counts from when it is sent. Resolves with 'signed_in',
  // 'signed_out', 'unchecked' or 'outdated'.
  const askSeparately = useCallback(async (isMounted, since) => {
    let refreshesAtStart = refreshCount.current;
    try {
      // 1) Ensure CSRF cookie exists using the specific client
      await ensureCsrfToken();

      // 2) Both calls depend on CSRF, but not on each other. Await both settlements
      // so loading stays true until the complete auth bootstrap has finished.
      const requestedAt = since ?? sessionEpoch.current;
      refreshesAtStart = refreshCount.current;
      const [methodsResult, userResult] = await Promise.allSettled([
        fetchAuthMethods(),
        fetchCurrentUser(),
      ]);

      // Keep defaults when the public auth-methods request fails.
      if (methodsResult.status === 'fulfilled') {
        const methods = methodsResult.value;
        if (isMounted() && methods && typeof methods === 'object') {
          setAuthMethods((prev) => ({ ...prev, ...methods }));
        }
      }

      // A sign-in or sign-out happened while the request ran: its answer is outdated, of any kind.
      if (requestedAt !== sessionEpoch.current) return 'outdated';

      if (userResult.status === 'rejected') {
        throw userResult.reason;
      }

      const data = userResult.value;
      if (isMounted()) {
        setSessionUnchecked(null);
        setUser(mapUserFromApi(data));
        if (data?.id != null) reportOfflineAccount(data.id);
      }
      return 'signed_in';
    } catch (err) {
      const reason = uncheckedReason(err);
      if (reason && refreshesAtStart !== refreshCount.current) return 'outdated';
      // Silent failure on 401/403 is expected (user not logged in). Only that answer, never a missing
      // network, a timeout or a server error, means that saved content has no owner any more.
      if (isMounted()) {
        if (isSessionRefusal(err)) reportOfflineAccountEnded();
        setUser(null);
        setSessionUnchecked(reason);
      }
      return reason ? 'unchecked' : 'signed_out';
    } finally {
      if (isMounted()) setLoading(false);
    }
  }, []);

  const startSession = useCallback(async (isMounted, since) => {
    // A sign-out that never reached the server goes first; until it is confirmed nobody is signed in.
    if (hasPendingSignOut()) {
      // Removing the saved data needs no network and may have been cut off by closing the browser.
      await reportOfflineAccountEnded();
      const result = await sendPendingSignOut();
      if (!isMounted()) return 'outdated';
      if (result === 'pending') {
        clearBootstrapData();
        setUser(null);
        setSessionUnchecked(null);
        setLoading(false);
        return 'signed_out';
      }
    }

    if (!bootstrap) return askSeparately(isMounted, since);

    const requestedAt = since ?? sessionEpoch.current;
    try {
      const data = await fetchBootstrap(bootstrap === true ? '/api/bootstrap/' : bootstrap);
      if (!isMounted()) return 'outdated';
      const mappedUser = data?.user ? mapUserFromApi(data.user) : null;
      const methods = data?.auth_methods;
      if (methods && typeof methods === 'object') {
        setAuthMethods((prev) => ({ ...prev, ...methods }));
      }
      // Outdated by a sign-in or sign-out: the methods above do not depend on the person, the rest does.
      if (requestedAt !== sessionEpoch.current) {
        setLoading(false);
        return 'outdated';
      }
      setSessionUnchecked(null);
      setUser(mappedUser);
      // An answer without a user is the server saying that nobody is signed in.
      if (!mappedUser) reportOfflineAccountEnded();
      else if (mappedUser.id != null) reportOfflineAccount(mappedUser.id);
      setBootstrapExtensions(data?.extensions && typeof data.extensions === 'object'
        ? data.extensions : {});
      setNotificationSeed(mappedUser && data?.notifications
        ? { userId: mappedUser.id, notifications: data.notifications }
        : null);
      setLoading(false);
      return mappedUser ? 'signed_in' : 'signed_out';
    } catch (error) {
      if (!isMounted()) return 'outdated';
      // A new attempt overtaken by a sign-in or sign-out asks nothing further.
      if (since !== undefined && since !== sessionEpoch.current) return 'outdated';
      setBootstrapExtensions({});
      setNotificationSeed(null);
      return askSeparately(isMounted, since);
    }
  }, [bootstrap, askSeparately, clearBootstrapData]);

  useEffect(() => {
    let isMounted = true;
    startSession(() => isMounted);
    return () => { isMounted = false; };
  }, [startSession]);

  useEffect(() => {
    isProviderMounted.current = true;
    return () => { isProviderMounted.current = false; };
  }, []);

  // One attempt at a time; it never repeats by itself.
  const recheckSession = useCallback(() => {
    if (!runningRecheck.current) {
      runningRecheck.current = startSession(() => isProviderMounted.current, sessionEpoch.current)
        .finally(() => { runningRecheck.current = null; });
    }
    return runningRecheck.current;
  }, [startSession]);

  // Whoever is signed in owns push on this device: a subscription of somebody else is dropped and the person who had
  // push on at the last sign-out gets it back. A user that merely disappears (expired session) changes nothing.
  const signedInId = user?.id ?? null;
  useEffect(() => {
    if (signedInId !== null) reconcilePushOnSignIn(signedInId);
  }, [signedInId, signIns]);

  // Lets the offline queue ask the server who is signed in before it sends. It only touches `user` to sign the
  // window out while a sign-out is pending.
  useEffect(() => {
    let isMounted = true;
    const unregister = registerOfflineSessionProbe(async () => {
      try {
        if (hasPendingSignOut()) {
          await reportOfflineAccountEnded();
          const result = await sendPendingSignOut();
          // A completed sign-out counts like any other: older answers must not restore the person.
          if (result !== 'none') sessionEpoch.current += 1;
          if (result !== 'none' && isMounted) {
            clearBootstrapData();
            setUser(null);
            setSessionUnchecked(null);
          }
          // The account stays unconfirmed (the probe rejects) until the pending sign-out has reached the server.
          if (result === 'pending') throw new Error('Sign-out pending');
        }
        const data = await fetchCurrentUser();
        // A sign-out may have become pending while the request ran: that person must not be reported.
        if (hasPendingSignOut()) throw new Error('Sign-out pending');
        if (data?.id != null) await reportOfflineAccount(data.id);
      } catch (err) {
        if (isSessionRefusal(err)) await reportOfflineAccountEnded();
        else throw err;
      }
    });
    return () => {
      isMounted = false;
      unregister?.();
    };
  }, [clearBootstrapData]);

  // The network returns while the app is open: send a pending sign-out, and show nobody as signed in.
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    let isMounted = true;
    const onOnline = async () => {
      if (!hasPendingSignOut()) return;
      await reportOfflineAccountEnded();
      const result = await sendPendingSignOut();
      // "none": a new sign-in removed the mark meanwhile; that session stays.
      if (result === 'none') return;
      // A completed sign-out counts like any other: older answers must not restore the person.
      sessionEpoch.current += 1;
      if (!isMounted) return;
      clearBootstrapData();
      setUser(null);
      setSessionUnchecked(null);
    };
    window.addEventListener('online', onOnline);
    return () => {
      isMounted = false;
      window.removeEventListener('online', onOnline);
    };
  }, [clearBootstrapData]);

  const login = (userData) => {
    // A new sign-in must never be ended by an older, still pending sign-out.
    clearPendingSignOut();
    loginCount.current += 1;
    sessionEpoch.current += 1;
    setSignIns((count) => count + 1);
    const mapped = mapUserFromApi(userData);
    if (user && mapped.id !== user.id) clearBootstrapData();
    // Another person signing in removes what the previous one left on the device.
    if (mapped.id != null) reportOfflineAccount(mapped.id);
    setSessionUnchecked(null);
    setUser((prev) => ({
      ...prev,
      ...mapped,
    }));
  };

  const refreshUser = async () => {
    if (hasPendingSignOut()) {
      await reportOfflineAccountEnded();
      // "none": a new sign-in removed the mark meanwhile; that session is read below.
      if ((await sendPendingSignOut()) !== 'none') {
        // A completed sign-out counts like any other: older answers must not restore the person.
        sessionEpoch.current += 1;
        clearBootstrapData();
        setUser(null);
        setSessionUnchecked(null);
        return;
      }
    }
    const requestedAt = sessionEpoch.current;
    const data = await fetchCurrentUser();
    // A sign-out may have become pending while the request ran: that person must not be restored.
    if (hasPendingSignOut()) return;
    // A sign-in or sign-out happened while the request ran: the answer is outdated.
    if (requestedAt !== sessionEpoch.current) return;
    if (data) {
      refreshCount.current += 1;
      setSessionUnchecked(null);
      setUser(mapUserFromApi(data));
      if (data.id != null) reportOfflineAccount(data.id);
    }
  };

  // `accountDeleted`: the account is gone, so nothing is kept on the device for it and no device is removed.
  const logout = async (options) => {
    const accountDeleted = options?.accountDeleted === true;
    const accountId = user?.id;
    sessionEpoch.current += 1;
    setSessionUnchecked(null);
    // Starts at once and needs no network; the sign-out request runs beside it.
    const dataRemoved = reportOfflineAccountEnded();
    // The mark is set before the request so that closing the browser meanwhile cannot lose the sign-out.
    const markId = markPendingSignOut();
    const loginsAtStart = loginCount.current;
    try {
      // Push ends while the session still exists. It never fails and takes at most 1.5 seconds; a sign-in meanwhile
      // (which removes the mark) stops the steps that have not begun.
      await endPushOnSignOut({
        accountId,
        accountDeleted,
        isCurrent: () => isPendingSignOut(markId),
      });
      // A mark that is gone was removed by a newer sign-in (never end that session); a mark that is no longer ours
      // belongs to a newer sign-out, which sends the request itself.
      if (isPendingSignOut(markId)) {
        // Only "not reached" (no answer, server error) keeps the mark, so the next contact sends it again;
        // with any other answer the sign-out is over, as before.
        if ((await logoutSession()) !== 'not_reached') clearPendingSignOut(markId);
      }
    } catch (error) {
      // `logoutSession` always resolves; should it ever throw, the mark stays and the person is signed out.
      // eslint-disable-next-line no-console
      console.error('Error during logout:', error);
    } finally {
      await dataRemoved;
      // A sign-in in this window since this sign-out began is the newer state: it stays.
      if (loginCount.current === loginsAtStart) {
        // Requests sent while the sign-out ran are outdated too.
        sessionEpoch.current += 1;
        clearBootstrapData();
        setUser(null);
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authMethods,
        loading,
        login,
        logout,
        refreshUser,
        sessionUnchecked,
        recheckSession,
        bootstrapNotificationSeed: notificationSeed,
        consumeBootstrapNotificationSeed,
        bootstrapExtensions,
        logo,
      }}
    >
      {children}
      <ReauthModal accountEmail={user?.email} />
    </AuthContext.Provider>
  );
};

export function useBootstrapExtension(name) {
  const context = React.useContext(AuthContext);
  const payload = context?.bootstrapExtensions?.[name];
  return payload == null ? undefined : payload;
}
