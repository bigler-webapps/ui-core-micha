import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

// The page shares one copy of each server state between a row and its content, so the two can never disagree.
// A topic used on its own loads its own copy.
export const AccountResourcesContext = createContext(null);

/**
 * Calls `load` when the window gets focus or becomes visible again. Coming back fires both events, so no second load
 * is started while one of them is in flight.
 */
export function useLoadOnReturn(load) {
  useEffect(() => {
    if (!load) return undefined;
    let pending = false;
    const refresh = async () => {
      if (pending || document.visibilityState === 'hidden') return;
      pending = true;
      try {
        await load();
      } catch {
        // What is on screen stays; the next return reads again.
      } finally {
        pending = false;
      }
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load]);
}

/**
 * `status`: 'idle' (no loader), 'loading', 'ready' or 'error'. `reload()` resolves to the fresh data, or to
 * `undefined` when it could not be loaded. The state is read again when the window gets focus, so a change made in
 * a second tab shows up.
 */
export function useResource(loader) {
  const [state, setState] = useState({ status: loader ? 'loading' : 'idle', data: null });
  const sequence = useRef(0);

  const reload = useCallback(async () => {
    if (!loader) return undefined;
    sequence.current += 1;
    const current = sequence.current;
    setState((previous) => (previous.status === 'ready' ? previous : { status: 'loading', data: null }));
    try {
      const data = await loader();
      if (current === sequence.current) setState({ status: 'ready', data });
      return data;
    } catch {
      // A state that could not be read is not shown as the previous or an empty one.
      if (current === sequence.current) setState({ status: 'error', data: null });
      return undefined;
    }
  }, [loader]);

  useEffect(() => {
    if (!loader) return undefined;
    reload();
    return () => {
      sequence.current += 1;
    };
  }, [loader, reload]);

  useLoadOnReturn(loader ? reload : null);

  return useMemo(() => ({ ...state, reload }), [state, reload]);
}

export function useAccountResource(key, loader) {
  const shared = useContext(AccountResourcesContext);
  const own = useResource(shared ? null : loader);
  return shared ? shared[key] : own;
}
