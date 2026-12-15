import React, { useContext, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Button, CircularProgress, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { AuthContext } from '../auth/AuthContext';
import { createCheckoutIdempotencyKey, isTeamUuid } from './api';
import { DEFAULT_PAYMENT_HOSTS, isTrustedPaymentUrl } from './safeUrl';
import { CancellationDialog } from './CancellationDialog';
import { TeamContractView, TeamOfferView } from './TeamSubscriptionView';

const positive = (v) => Number.isSafeInteger(v) && v > 0;
const text = (v) => typeof v === 'string' && !!v.trim();
const term = (v) => ['month', 'year'].includes(v.interval) && positive(v.seats) && positive(v.credit_per_month);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function snapshot(me, uuid) {
  const state = me?.team_subscription;
  if (!state || state.team_uuid !== uuid || typeof state.can_purchase !== 'boolean'
    || typeof state.pending !== 'boolean') return null;
  const c = state.contract;
  if (state.pending) return !state.can_purchase && c === null ? { pending: true } : null;
  if (c === null) {
    if (!state.can_purchase || !Array.isArray(me.plans)) return null;
    const offers = me.plans.filter((p) => p?.kind === 'team_subscription' && text(p.key) && text(p.name)
      && p.available !== false && term(p) && positive(p.offer_revision) && positive(p.prices?.chf)
      && me.plans.filter((other) => other?.key === p.key && other.interval === p.interval).length === 1)
      .map((p) => ({
        id: p.key, name: p.name, interval: p.interval, seats: p.seats, monthlyTokens: p.credit_per_month,
        prices: { chf: p.prices.chf, eur: positive(p.prices.eur) ? p.prices.eur : null }, revision: p.offer_revision,
      }));
    return { offers };
  }
  if (state.can_purchase || !c || !text(c.reference) || !/^[A-Za-z0-9_-]+$/.test(c.reference)
    || !text(c.plan_key) || !term(c) || !positive(c.amount_cents) || !['chf', 'eur'].includes(c.currency)
    || !text(c.current_period_start) || !text(c.current_period_end)
    || !(Date.parse(c.current_period_start) < Date.parse(c.current_period_end))
    || typeof c.renews !== 'boolean' || c.cancel_at_period_end !== !c.renews
    || typeof c.can_cancel !== 'boolean' || typeof c.can_portal !== 'boolean'
    || (c.can_cancel && !c.renews)) return null;
  return { contract: c, planName: me.plans?.find?.((p) => p?.kind === 'team_subscription'
    && p.key === c.plan_key && p.interval === c.interval)?.name || c.plan_key };
}

// Explicit team-only mode. The host supplies its app-scoped billing client and current team.
export function TeamSubscription(props) {
  const user = useContext(AuthContext)?.user?.id;
  const { recurringTeamScope: teamScope, teamName, api, scopeKey, checkoutContext, disabled } = props;
  const conflict = props.teamScope && (props.teamScope.app !== teamScope?.app
    || props.teamScope.team_uuid !== teamScope?.team_uuid);
  const { t } = useTranslation();
  const uuid = teamScope?.team_uuid;
  const scope = useRef({});
  const key = JSON.stringify([user, teamScope?.app, uuid, teamName, scopeKey]);
  if (scope.current.api !== api || scope.current.key !== key) {
    scope.current = { api, key, version: (scope.current.version || 0) + 1 };
  }
  if (!(positive(user) || text(user)) || !text(teamScope?.app) || !isTeamUuid(uuid) || !text(teamName)
    || conflict || checkoutContext != null || disabled || typeof api?.getTeamSubscription !== 'function') {
    return <Alert severity="info">{t('Billing.TEAM_UNAVAILABLE')}</Alert>;
  }
  return <Session key={scope.current.version} {...props} uuid={uuid} contextId={key} />;
}

function Session({ api, uuid, teamName, contextId, allowedHosts = DEFAULT_PAYMENT_HOSTS,
  redirect = (url) => window.location.assign(url), initialTeamOffer, initialInterval }) {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const generation = useRef(0);
  const locked = useRef(false);
  const attempts = useRef(new Map());
  const awaitingContract = useRef(false);

  async function load() {
    const id = ++generation.current;
    setError(null);
    setData(undefined);
    setConfirm(false);
    try {
      const result = snapshot(await api.getTeamSubscription(), uuid);
      if (id !== generation.current) return;
      if (result?.contract) awaitingContract.current = false;
      setData(awaitingContract.current && result?.offers ? { pending: true } : result);
    } catch {
      if (id === generation.current) setError('Billing.ERROR_LOAD');
    }
  }
  useLayoutEffect(() => {
    load();
    return () => { generation.current += 1; };
  }, [api, uuid]);

  async function perform(action, selection) {
    if (locked.current) throw new Error('busy');
    locked.current = true;
    setBusy(true);
    setError(null);
    const id = generation.current;
    try {
      const fresh = snapshot(await api.getTeamSubscription(), uuid);
      if (id !== generation.current) return;
      if (!fresh || !same(fresh, data)) {
        setConfirm(false);
        setData(fresh);
        return;
      }
      const c = fresh.contract;
      let result;
      if (action === 'checkout') {
        const offer = fresh.offers?.find((p) => p.id === selection.id && p.interval === selection.interval);
        if (!offer || selection.contextId !== contextId || !positive(offer.prices[selection.currency])) throw new Error('selection');
        const language = i18n.language.split(/[-_]/)[0];
        const identity = JSON.stringify([offer, selection.currency]);
        if (!attempts.current.has(identity)) {
          attempts.current.set(identity, {
            idempotencyKey: createCheckoutIdempotencyKey(),
            locale: ['de', 'fr'].includes(language) ? language : 'en',
          });
        }
        result = await api.startTeamSubscription({
          key: offer.id, interval: offer.interval, currency: selection.currency, offer_revision: offer.revision,
          team_uuid: uuid, ...attempts.current.get(identity),
        });
      } else if (action === 'portal' && c?.can_portal) {
        result = await api.openPortal(c.reference);
      } else if (action === 'cancel' && c?.can_cancel && confirm) {
        result = await api.cancelContract(c.reference, { cancellation_type: 'ordinary' });
        if (id === generation.current) await load();
        return result;
      } else throw new Error('unavailable');
      if (id !== generation.current) return;
      if (!isTrustedPaymentUrl(result?.url, allowedHosts)) throw new Error('invalid_url');
      if (action === 'checkout') {
        awaitingContract.current = true;
        setData({ pending: true });
      }
      redirect(result.url);
    } catch {
      if (id === generation.current) {
        setConfirm(false);
        setError({ checkout: 'Billing.ERROR_CHECKOUT', portal: 'Billing.ERROR_PORTAL', cancel: 'Billing.CANCEL_ERROR' }[action]);
      }
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  if (error === 'Billing.ERROR_LOAD' || data === null || data?.pending) return <Stack spacing={1}>
    <Alert severity={error ? 'error' : 'info'}>{t(error || (data?.pending ? 'Billing.CHECKOUT_PENDING' : 'Billing.TEAM_UNAVAILABLE'))}</Alert>
    <Button onClick={load}>{t('Billing.RETRY')}</Button>
  </Stack>;
  if (!data) return <CircularProgress aria-label={t('Billing.LOADING')} />;
  const c = data.contract;
  if (!c) return <Stack spacing={1}>
    {error && <Alert severity="error">{t(error)}</Alert>}
    <TeamOfferView view={{
      teamName, contextId, busy, offers: data.offers, initialInterval, initialTeamOffer,
      authorized: true, eligible: typeof api.startTeamSubscription === 'function',
    }} onCheckout={(selection) => perform('checkout', selection)} />
  </Stack>;
  return <>
    {error && <Alert severity="error">{t(error)}</Alert>}
    <TeamContractView view={{
      teamName, planName: data.planName, status: c.renews ? 'active' : 'ending',
      interval: c.interval, currency: c.currency, amount: c.amount_cents, seats: c.seats,
      monthlyTokens: c.credit_per_month, endDate: c.current_period_end, renewalDate: c.current_period_end,
      authorized: true, busy,
    }} onManage={c.can_portal && typeof api.openPortal === 'function' ? () => perform('portal') : undefined}
      onCancel={c.can_cancel && typeof api.cancelContract === 'function' ? () => setConfirm(true) : undefined} />
    {confirm && <CancellationDialog open termEndOnly contract={{ ...c, plan_name: data.planName }}
      api={{ cancelContract: () => perform('cancel') }} onClose={() => setConfirm(false)} />}
  </>;
}

