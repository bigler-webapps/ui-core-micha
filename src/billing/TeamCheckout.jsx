import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { hasProjectEndpoint } from './api';
import { PlanPicker } from './PlanPicker';
import { isPublishedOffer } from './publishedOffers';

// The host attests these fields for this scoped endpoint; they confer no server authority.
const matches = (value, scope) => Boolean(scope?.app && scope?.team_uuid
  && value?.app === scope.app && value?.team_uuid === scope.team_uuid);

export function TeamCheckout({ api, team, teamScope, purchase, refresh, refreshError, redirect, allowedHosts, describePlan }) {
  const { t } = useTranslation();
  const [statusSnapshot, setStatusSnapshot] = useState(null);
  const binding = JSON.stringify([team.app, team.team_uuid, team.package_id, team.revision, team.term_revision, team.available, team.reason]);
  const status = statusSnapshot?.binding === binding ? statusSnapshot.value : null;
  const setStatus = (value) => setStatusSnapshot({ binding, value });
  const [retry, setRetry] = useState(0);
  const offer = purchase?.offer;
  const metadata = JSON.stringify([teamScope, purchase]);
  const latestMetadata = useRef(metadata);
  latestMetadata.current = metadata;
  const usable = (value) => (value?.available === false && value.reason === 'team_unbound' && value.firstPurchase === true && value.app == null && value.team_uuid == null && matches(purchase, teamScope)) || (matches(value, teamScope) && value.available === true && value.reason === null && Number.isFinite(Date.parse(value.ends_at)) && Date.parse(value.ends_at) > Date.now());
  const authorized = !refreshError && usable(team) && matches(purchase, teamScope) && purchase.purchase_allowed === true
    && typeof purchase.context === 'string' && !!purchase.context.trim()
    && offer?.kind === 'team_package' && isPublishedOffer(offer)
    && hasProjectEndpoint(api.startCheckout);
  const attempt = purchase?.attempt;
  const matchingAttempt = authorized && matches(attempt, teamScope) && attempt?.context === purchase?.context
    && attempt?.plan_key === offer?.key && typeof attempt?.reference === 'string'
    && !!attempt.reference && hasProjectEndpoint(api.resolveCheckoutAttempt);
  const checkoutApi = useMemo(() => ({ ...api, startCheckout: async (...args) => {
    const result = await api.startCheckout(...args);
    const created = result?.attempt;
    if (!created || !matches(created, teamScope) || created.context !== purchase.context || created.plan_key !== offer.key || created.status !== 'open' || typeof created.reference !== 'string' || !created.reference) throw new Error('invalid_attempt');
    return result;
  } }), [api, teamScope?.app, teamScope?.team_uuid, purchase?.context, offer?.key]);
  const pickerMe = useMemo(() => ({ plans: authorized ? [offer] : [], effective: { group: 'user', purchase_allowed: true } }), [authorized, offer]);
  const preflight = useCallback(async () => {
    const fresh = await refresh();
    const actual = fresh?.team_billing;
    if (latestMetadata.current !== metadata || !fresh || !usable(actual)) return null;
    return pickerMe;
  }, [refresh, teamScope?.app, teamScope?.team_uuid, pickerMe, metadata]);
  useEffect(() => {
    let live = true;
    if (!matchingAttempt) { setStatus(null); return () => { live = false; }; }
    setStatus('loading');
    (async () => {
      try {
        const result = await api.resolveCheckoutAttempt(attempt.reference);
        if (!live) return;
        const found = result?.attempt;
        if (!matches(found, teamScope) || found?.reference !== attempt.reference || found.context !== attempt.context || found.plan_key !== attempt.plan_key || (found.package_id != null && found.package_id !== attempt.package_id) || (attempt.status != null && found.status !== attempt.status && !(attempt.status === 'open' && found.status === 'paid'))
          || !['open', 'paid', 'failed', 'expired', 'cancelled'].includes(found.status)) throw new Error('invalid_attempt');
        let next = found.status;
        if (next === 'paid') {
          const fresh = await refresh();
          if (!live) return;
          const bound = fresh?.team_billing;
          if (!matches(bound, teamScope) || !Number.isSafeInteger(attempt.package_id)
            || bound.package_id !== attempt.package_id || !usable(bound)) next = 'unavailable';
        }
        if (live) setStatus(next);
      } catch (_) { if (live) setStatus('unavailable'); }
    })();
    return () => { live = false; };
  }, [api, attempt?.reference, attempt?.context, attempt?.plan_key, attempt?.package_id, matchingAttempt, refresh, retry, teamScope?.app, teamScope?.team_uuid, team.package_id, team.revision, team.term_revision, team.available, team.reason]);
  const labels = { loading: 'Billing.CHECKOUT_PENDING', open: 'Billing.CHECKOUT_PENDING', paid: 'Billing.CHECKOUT_CONFIRMED', failed: 'Billing.CHECKOUT_FAILED', expired: 'Billing.CHECKOUT_EXPIRED', cancelled: 'Billing.CHECKOUT_CANCELLED', unavailable: 'Billing.CHECKOUT_UNAVAILABLE' };
  return <Stack spacing={1}>
    {authorized && !purchase?.attempt && <PlanPicker plans={pickerMe.plans} me={pickerMe} kinds={['team_package']} api={checkoutApi} redirect={redirect} allowedHosts={allowedHosts} describePlan={describePlan} checkoutContext={purchase.context} onRefresh={preflight} />}
    {status && <><Alert severity={status === 'paid' ? 'success' : ['open', 'loading'].includes(status) ? 'info' : 'warning'}>{t(labels[status])}</Alert>{status !== 'paid' && <Button disabled={status === 'loading'} onClick={() => setRetry((value) => value + 1)}>{t('Billing.RETRY')}</Button>}</>}
  </Stack>;
}

