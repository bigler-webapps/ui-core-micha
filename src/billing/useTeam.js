import { useCallback } from 'react';
import { useLoad } from './useBilling';

const NO_INVITATIONS = [];

/** The user's own team (or null) and the invitations they received. */
export function useTeam(api) {
  const load = useCallback(() => api.getTeam(), [api]);
  const { state, data, refresh } = useLoad(load);
  const reload = useCallback(() => { void refresh(); }, [refresh]);
  return { state, team: data?.team ?? null, invitations: data?.invitations ?? NO_INVITATIONS, reload };
}
