import { useCallback, useRef } from 'react';
import { errorCode, errorStatus } from './errors';
import { useLoad } from './useBilling';

// The group routes are for superusers; apps and readers without access simply see no group control.
const HIDDEN_STATUSES = [401, 403, 404];
const NONE = {};

const without = (map, key) => {
  const { [key]: removed, ...rest } = map;
  return rest;
};

/** The billing group per user id, saved at once by `setGroup`. */
export function useUserGroups(api, { enabled = true } = {}) {
  const load = useCallback(async () => (
    enabled ? { groups: await api.listGroups(), saving: NONE, errors: NONE } : null
  ), [api, enabled]);
  const { state, data, error, refresh, update } = useLoad(load);
  const reload = useCallback(() => { void refresh(); }, [refresh]);
  const pending = useRef(new Set());

  const setGroup = useCallback(async (userId, group) => {
    // One write per user at a time, so that an older one cannot overtake a newer one.
    const id = String(userId);
    if (pending.current.has(id)) return;
    pending.current.add(id);
    update((current) => ({ ...current, saving: { ...current.saving, [id]: true }, errors: without(current.errors, id) }));
    try {
      const answer = await api.setGroup(userId, group);
      update((current) => ({
        ...current,
        groups: { ...current.groups, [id]: answer?.group ?? group },
        saving: without(current.saving, id),
      }));
    } catch (failure) {
      update((current) => ({
        ...current,
        saving: without(current.saving, id),
        errors: { ...current.errors, [id]: errorCode(failure) || 'failed' },
      }));
    } finally {
      pending.current.delete(id);
    }
  }, [api, update]);

  const hidden = !enabled || HIDDEN_STATUSES.includes(errorStatus(error));
  return {
    state: hidden ? 'hidden' : state,
    groups: hidden ? NONE : data?.groups ?? NONE,
    setGroup,
    saving: data?.saving ?? NONE,
    errors: data?.errors ?? NONE,
    reload,
  };
}
