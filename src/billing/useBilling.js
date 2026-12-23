import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AuthContext } from '../auth/AuthContext';

const initial = (identity) => ({ identity, loaded: false, data: null, error: null });
const NO_INVITATIONS = [];

/**
 * Loading state of the billing hooks. A new `load` identity or another signed-in user starts empty, a failed
 * reload keeps the loaded data, and an answer that is outdated by a newer request or an unmount is ignored.
 * `update` changes the loaded data of the current identity only.
 */
export function useLoad(load) {
  const userId = useContext(AuthContext)?.user?.id ?? null;
  const identity = useMemo(() => ({ load, userId }), [load, userId]);
  const [snapshot, setSnapshot] = useState(() => initial(identity));
  const sequence = useRef(0);
  const currentIdentity = useRef(identity);
  currentIdentity.current = identity;

  const refresh = useCallback(async () => {
    // A reload captured for an outdated identity must not disturb the request of the current one.
    if (currentIdentity.current !== identity) return null;
    const request = ++sequence.current;
    setSnapshot((current) => (current.identity === identity && current.loaded ? current : initial(identity)));
    try {
      const data = await identity.load();
      if (request !== sequence.current) return null;
      setSnapshot({ identity, loaded: true, data, error: null });
      return data;
    } catch (error) {
      if (request === sequence.current) setSnapshot((current) => ({ ...current, error }));
      return null;
    }
  }, [identity]);

  const update = useCallback((change) => {
    setSnapshot((current) => (current.identity === identity && current.loaded ? { ...current, data: change(current.data) } : current));
  }, [identity]);

  useEffect(() => {
    void refresh();
    return () => { sequence.current += 1; };
  }, [refresh]);

  const visible = snapshot.identity === identity ? snapshot : initial(identity);
  const state = visible.loaded ? 'ready' : visible.error ? 'error' : 'loading';
  return { state, data: visible.data, error: visible.error, refresh, update };
}

/** The signed-in user's `me/` answer. */
export function useBilling(api) {
  const load = useCallback(() => api.getMe(), [api]);
  const { state, data, error, refresh } = useLoad(load);
  const reload = useCallback(() => { void refresh(); }, [refresh]);
  return { state, me: data, reload, refresh, refreshError: error };
}

/**
 * As `useTeam`, for the billing surfaces: `reload` resolves once the answer is in, `error` keeps a failed reload.
 * `projectsByOwner` is true when the core counts projects by their owner; it then offers seats instead of a team.
 */
export function useTeamData(api) {
  const load = useCallback(() => api.getTeam(), [api]);
  const { state, data, error, refresh } = useLoad(load);
  return {
    state,
    team: data?.team ?? null,
    invitations: data?.invitations ?? NO_INVITATIONS,
    projectsByOwner: data?.projects_by_owner === true,
    reload: refresh,
    error,
  };
}
