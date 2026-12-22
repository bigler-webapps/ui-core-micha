import React, { useEffect, useState } from 'react';
import { Alert, Button, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';

export const ATTEMPT_KEY = 'ucm.billing.checkoutAttempt';
const TERMINAL_STATUSES = ['paid', 'failed', 'expired', 'cancelled'];
const STATUSES = ['open', ...TERMINAL_STATUSES];

// Storage may be missing or blocked; the reference in the return URL still works then.
function rememberedReference() {
  try {
    return window.sessionStorage.getItem(ATTEMPT_KEY);
  } catch (_) {
    return null;
  }
}

function forgetReference() {
  try {
    window.sessionStorage.removeItem(ATTEMPT_KEY);
  } catch (_) {
    // Nothing was remembered.
  }
}

function returnReference(checkoutAttempt) {
  if (typeof checkoutAttempt === 'string') return checkoutAttempt;
  if (checkoutAttempt && typeof checkoutAttempt.reference === 'string') return checkoutAttempt.reference;
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get('checkout_attempt');
}

export function CheckoutStatus({ api, checkoutAttempt, onPaid }) {
  const { t } = useTranslation();
  // Read once: the key is removed when the attempt is over, and the result must stay visible.
  const [remembered] = useState(rememberedReference);
  const reference = returnReference(checkoutAttempt) || remembered;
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
        if (attempt?.reference !== reference || !STATUSES.includes(attempt.status)) throw new Error('invalid_attempt');
        if (attempt.status === 'paid') {
          const fresh = await onPaid?.();
          if (!live) return;
          if (!fresh) throw new Error('refresh_failed');
        }
        if (TERMINAL_STATUSES.includes(attempt.status)) forgetReference();
        setSnapshot({ api, reference, onPaid, state: attempt.status });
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
    <Alert severity={severity}>{t(labels[state])}</Alert>
    {state !== 'paid' && <Button disabled={state === 'loading'} onClick={() => setRetry((value) => value + 1)}>{t('Billing.RETRY')}</Button>}
  </Stack>;
}

export default CheckoutStatus;
