import React, { useEffect, useState } from 'react';
import { Alert, Button, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { checkoutCurrency } from './publishedOffers';

function fulfilled(me, attempt) {
  const plan = me.plans?.find((row) => row.key === attempt.plan_key);
  if (plan?.kind === 'subscription' || plan?.kind === 'object_subscription') {
    return me.subscription?.plan_key === attempt.plan_key
      && ['active', 'trialing'].includes(me.subscription.status) && me.access?.status === 'active';
  }
  if (plan?.kind === 'team_package') return me.team?.plan_key === attempt.plan_key;
  // The authenticated app commits package credit and paid status together. A user
  // can already have spent the credit by the time the return is opened again.
  return plan?.kind === 'token_package' || !me.plans?.some((row) => row.offer_revision != null)
    || me.contract?.plan_key === attempt.plan_key;
}

function returnReference(checkoutAttempt) {
  if (typeof checkoutAttempt === 'string') return checkoutAttempt;
  if (checkoutAttempt && typeof checkoutAttempt.reference === 'string') return checkoutAttempt.reference;
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get('checkout_attempt');
}

export function CheckoutStatus({ api, checkoutAttempt, onPaid }) {
  const { t } = useTranslation();
  const reference = returnReference(checkoutAttempt);
  const [snapshot, setSnapshot] = useState(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    if (!reference) return () => { live = false; };
    setSnapshot({ api, reference, onPaid, state: 'loading' });
    (async () => {
      try {
        if (typeof api?.resolveCheckoutAttempt !== 'function') throw new Error('unavailable');
        const result = await api.resolveCheckoutAttempt(reference);
        if (!live) return;
        const attempt = result?.attempt;
        if (attempt?.reference !== reference || !['open', 'paid', 'failed', 'expired', 'cancelled'].includes(attempt.status)) throw new Error('invalid_attempt');
        let state = attempt.status;
        if (attempt.status === 'paid') {
          const fresh = await onPaid?.();
          if (!live) return;
          if (!fresh) throw new Error('refresh_failed');
          if (!fulfilled(fresh, attempt)) state = 'open';
        }
        if (live) setSnapshot({ api, reference, onPaid, state, currency: checkoutCurrency(attempt) });
      } catch (_) { if (live) setSnapshot({ api, reference, onPaid, state: 'unavailable' }); }
    })();
    return () => { live = false; };
  }, [api, reference, onPaid, retry]);
  const cancelled = typeof window !== 'undefined' && ['cancel', 'cancelled'].includes(new URLSearchParams(window.location.search).get('checkout'));
  if (!reference) return cancelled ? <Alert severity="info">{t('Billing.CHECKOUT_CANCELLED')}</Alert> : null;
  const current = snapshot?.api === api && snapshot?.reference === reference && snapshot?.onPaid === onPaid;
  const state = current ? snapshot.state : 'loading';
  const labels = {
    loading: 'Billing.CHECKOUT_PENDING', open: cancelled ? 'Billing.CHECKOUT_CANCELLED' : 'Billing.CHECKOUT_PENDING',
    paid: 'Billing.CHECKOUT_CONFIRMED', failed: 'Billing.CHECKOUT_FAILED', cancelled: 'Billing.CHECKOUT_CANCELLED',
    expired: 'Billing.CHECKOUT_EXPIRED', unavailable: 'Billing.CHECKOUT_UNAVAILABLE',
  };
  const severity = state === 'paid' ? 'success' : ['loading', 'open', 'cancelled'].includes(state) ? 'info' : 'warning';
  return <Stack spacing={1}>
    <Alert severity={severity}>{t(labels[state])}{current && snapshot.currency && ` · ${snapshot.currency.toUpperCase()}`}</Alert>
    {state !== 'paid' && <Button disabled={state === 'loading'} onClick={() => setRetry((value) => value + 1)}>{t('Billing.RETRY')}</Button>}
  </Stack>;
}

export default CheckoutStatus;
