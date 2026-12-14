import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AuthContext } from '../auth/AuthContext';
import { isPublishedOffer, isStalePublishedCatalogue } from './publishedOffers';
import { BILLING_SOURCES, BILLING_STATUSES } from './wire';

const validMe = (me) => {
  const access = me?.access;
  const published = Array.isArray(me?.plans) && me.plans.some(isPublishedOffer);
  return Boolean(access && typeof access === 'object' && !Array.isArray(access)
    && [BILLING_STATUSES.ACTIVE, BILLING_STATUSES.READ_ONLY].includes(access.status)
    && [BILLING_SOURCES.SUBSCRIPTION, BILLING_SOURCES.TEAM, BILLING_SOURCES.FREE, BILLING_SOURCES.NONE].includes(access.source)
    && (access.ends_at === null || (typeof access.ends_at === 'string' && Number.isFinite(new Date(access.ends_at).getTime())))
    && (published || me.tokens?.fractional === true || me.effective != null ? Number.isFinite(me.tokens?.balance) : Number.isInteger(me.tokens?.balance)) && me.tokens.balance >= 0);
};

const families = { offers: ['subscription', 'object_subscription'], packages: ['team_package', 'token_package'] };
// An empty family has no revision. Hide it immediately, but retain its last
// server-issued snapshot so an older response cannot re-enable a withdrawn offer.
function nextCatalogues(previous = {}, plans = []) {
  if (!Array.isArray(plans)) return null;
  const next = {};
  for (const [family, kinds] of Object.entries(families)) {
    const rows = plans.filter((row) => kinds.includes(row?.kind));
    const prior = previous[family];
    if (!rows.length) {
      if (prior) next[family] = { ...prior, withdrawn: true };
      continue;
    }
    if (!rows.some(isPublishedOffer) && !prior) continue;
    if (isStalePublishedCatalogue(prior?.rows ?? [], rows, family)) return null;
    const revision = rows.find(isPublishedOffer)?.offer_revision;
    if (prior?.withdrawn && revision === prior.revision) return null;
    next[family] = { rows, revision };
  }
  return next;
}

export function useBilling(api, scopeKey) {
  const userId = useContext(AuthContext)?.user?.id;
  const scope = useRef(null);
  if (!scope.current || scope.current.api !== api || scope.current.key !== scopeKey || scope.current.userId !== userId) {
    scope.current = { api, key: scopeKey, userId, me: null, sequence: 0, live: false };
  }
  const current = scope.current;
  const [snapshot, setSnapshot] = useState({ scope: current, state: 'loading', me: null, refreshError: null });

  const refresh = useCallback(async () => {
    const request = ++current.sequence;
    try {
      const result = await current.api.getMe();
      if (!current.live || scope.current !== current || request !== current.sequence) return null;
      const catalogues = validMe(result) && nextCatalogues(current.catalogues, result.plans);
      if (!catalogues) throw new Error('Invalid or stale billing response');
      current.catalogues = catalogues;
      current.me = result;
      setSnapshot({ scope: current, state: 'ready', me: result, refreshError: null });
      return result;
    } catch (error) {
      if (current.live && scope.current === current && request === current.sequence) {
        setSnapshot({ scope: current, state: current.me ? 'ready' : 'error', me: current.me, refreshError: error });
      }
      return null;
    }
  }, [current]);
  const reload = useCallback(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    current.live = true;
    void refresh();
    return () => { current.live = false; current.sequence += 1; };
  }, [current, refresh]);

  const visible = snapshot.scope === current ? snapshot : { state: 'loading', me: null, refreshError: null };
  return { state: visible.state, me: visible.me, reload, refresh, refreshError: visible.refreshError };
}
