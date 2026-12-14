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

const histories = new WeakMap();
const teamFields = ['team_uuid', 'app', 'package_id', 'revision', 'term_revision', 'ends_at',
  'team_remaining_chf', 'member_limit_tokens', 'member_remaining_chf', 'available', 'reason'];

function historyFor(api, userId) {
  let users = histories.get(api);
  if (!users) { users = new Map(); histories.set(api, users); }
  if (!users.has(userId)) users.set(userId, new Map());
  return users.get(userId);
}

function denied(reason = 'team_unavailable') {
  return { team_billing: { available: false, reason } };
}

export function useBilling(api, scopeKey, teamScope) {
  const userId = useContext(AuthContext)?.user?.id;
  const scope = useRef(null);
  if (!scope.current || scope.current.api !== api || scope.current.key !== scopeKey || scope.current.userId !== userId || scope.current.app !== teamScope?.app || scope.current.team !== teamScope?.team_uuid) {
    scope.current = { api, key: scopeKey, userId, app: teamScope?.app, team: teamScope?.team_uuid, explicit: teamScope != null, me: null, sequence: 0, live: false, histories: historyFor(api, userId) };
  }
  const current = scope.current;
  const [snapshot, setSnapshot] = useState({ scope: current, state: 'loading', me: null, refreshError: null });

  const refresh = useCallback(async () => {
    const request = ++current.sequence;
    try {
      const result = await current.api.getMe();
      if (!current.live || scope.current !== current) return null;
      if (request !== current.sequence) return null;
      const team = result?.team_billing;
      const bareDenial = team && typeof team === 'object' && !Array.isArray(team)
        && team.available === false && typeof team.reason === 'string' && team.revision == null;
      // A current denial invalidates requests already in flight.
      if (bareDenial) {
        current.sequence += 1;
        const firstPurchase = team.reason === 'team_unbound' && current.explicit && current.app && current.team && (!current.teamSeen || current.unboundEligible);
        current.unboundEligible = Boolean(firstPurchase);
        current.teamSeen = true;
        current.me = { team_billing: { ...denied(team.reason).team_billing, ...(firstPurchase && team.app == null && team.team_uuid == null ? { firstPurchase: true } : {}), ...(typeof team.app === 'string' ? { app: team.app } : {}), ...(typeof team.team_uuid === 'string' ? { team_uuid: team.team_uuid } : {}) } };
        setSnapshot({ scope: current, state: 'ready', me: current.me, refreshError: null });
        return current.me;
      }
      if (request !== current.sequence) return null;
      if (team != null) {
        current.unboundEligible = false;
        current.teamSeen = true;
        if (typeof team !== 'object' || Array.isArray(team) || typeof team.team_uuid !== 'string' || !team.team_uuid
          || typeof team.app !== 'string' || !team.app || !Number.isSafeInteger(team.package_id)
          || !Number.isSafeInteger(team.revision) || !Number.isSafeInteger(team.term_revision)
          || typeof team.ends_at !== 'string' || !Number.isFinite(Date.parse(team.ends_at))
          || typeof team.available !== 'boolean' || !(team.reason === null || typeof team.reason === 'string')
          || (current.explicit && (team.app !== current.app || team.team_uuid !== current.team))) throw Object.assign(new Error('Invalid team billing response'), { invalidBilling: true });
        const key = JSON.stringify([team.app, team.team_uuid]);
        const prior = current.histories.get(key);
        if (prior && (team.revision < prior.revision
          || (team.revision === prior.revision && team.package_id !== prior.package_id)
          || (team.package_id === prior.package_id && (team.term_revision < prior.term_revision
            || (team.term_revision === prior.term_revision && team.ends_at !== prior.ends_at))))) throw Object.assign(new Error('Stale team billing response'), { invalidBilling: true });
        current.histories.set(key, { revision: team.revision, package_id: team.package_id, term_revision: team.term_revision, ends_at: team.ends_at });
        if (!team.available && !['team_exhausted', 'member_limit'].includes(team.reason)) {
          current.me = { team_billing: { ...denied(team.reason || 'team_unavailable').team_billing, app: team.app, team_uuid: team.team_uuid } };
          setSnapshot({ scope: current, state: 'ready', me: current.me, refreshError: null });
          return current.me;
        }
        const safeTeam = Object.fromEntries(teamFields.filter((field) => Object.hasOwn(team, field)).map((field) => [field, team[field]]));
        current.me = Date.parse(team.ends_at) <= Date.now() ? denied('team_expired') : { team_billing: safeTeam };
        setSnapshot({ scope: current, state: 'ready', me: current.me, refreshError: null });
        return current.me;
      }
      if (current.explicit || current.teamSeen) throw Object.assign(new Error('Missing team billing response'), { invalidBilling: true });
      const catalogues = validMe(result) && nextCatalogues(current.catalogues, result.plans);
      if (!catalogues) throw new Error('Invalid or stale billing response');
      current.catalogues = catalogues;
      current.me = result;
      setSnapshot({ scope: current, state: 'ready', me: result, refreshError: null });
      return result;
    } catch (error) {
      if (current.live && scope.current === current && request === current.sequence) {
        if ((current.explicit || current.teamSeen) && (error?.invalidBilling || error?.response?.status < 500)) current.me = denied();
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

  useEffect(() => {
    const endsAt = snapshot.scope === current && snapshot.me?.team_billing?.ends_at;
    if (!endsAt) return undefined;
    const expire = () => {
      const remaining = Date.parse(endsAt) - Date.now();
      if (remaining > 0) { timer = setTimeout(expire, Math.min(remaining, 2147483647)); return; }
      current.sequence += 1;
      current.me = denied('team_expired');
      setSnapshot({ scope: current, state: 'ready', me: current.me, refreshError: null });
    };
    let timer;
    expire();
    return () => clearTimeout(timer);
  }, [current, snapshot]);

  const visible = snapshot.scope === current ? snapshot : { state: 'loading', me: null, refreshError: null };
  return { state: visible.state, me: visible.me, reload, refresh, refreshError: visible.refreshError };
}
