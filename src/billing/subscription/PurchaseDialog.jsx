import React, { useEffect, useId, useRef, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { BillingNotice } from '../BillingCard';
import { ATTEMPT_KEY } from '../CheckoutStatus';
import { priceOf } from '../billingState';
import { errorCode, errorStatus } from '../errors';
import { formatCount, formatMoney } from '../format';
import { isTrustedPaymentUrl } from '../safeUrl';
import { PURCHASE_KINDS } from '../wire';
import { subscriptionName } from './SubscriptionCard';

// 409 answers that no repetition can change; the page reports them and reloads.
const REFUSALS = {
  already_subscribed: 'Billing.SUB_ERR_ALREADY',
  already_in_team: 'Billing.SUB_ERR_IN_TEAM',
};

const rememberAttempt = (reference) => {
  if (!reference) return;
  try {
    window.sessionStorage.setItem(ATTEMPT_KEY, reference);
  } catch {
    // Without storage the return page still has the reference of the query parameter.
  }
};

/** Confirms one product and hands over to the payment page. */
export function PurchaseDialog({ api, offer, currency, navigate, allowedHosts, onStart, onRefused, onClose }) {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  // 'leaving': the browser is on its way to the payment page, so only "Zurück" stays usable.
  const [phase, setPhase] = useState('idle');
  const [failed, setFailed] = useState(false);
  // A late checkout answer must not redirect after the dialog is gone (leaving the page, another account).
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const isPackage = offer.kind === PURCHASE_KINDS.PACKAGE;
  const count = (value) => formatCount(value, i18n.language);
  const money = formatMoney(priceOf(offer, currency), currency, i18n.language);
  const title = isPackage
    ? t('Billing.BUY_PACKAGE_TITLE', { tokens: count(offer.tokens) })
    : t('Billing.BUY_SUBSCRIBE_TITLE', { name: subscriptionName(t, { kind: offer.kind, product: offer }) });
  const summary = isPackage ? money : [
    t('Billing.PRICE_PER_MONTH', { price: money }),
    Number.isFinite(offer.tokens) ? t('Billing.TOKENS_MONTHLY', { tokens: count(offer.tokens) }) : null,
    offer.kind === PURCHASE_KINDS.TEAM && Number.isFinite(offer.max_members)
      ? t('Billing.OFFER_MAX_MEMBERS', { max: count(offer.max_members) })
      : null,
  ].filter(Boolean).join(' · ');

  const proceed = async () => {
    onStart?.();
    setFailed(false);
    setPhase('pending');
    try {
      const result = await api.startCheckout({ productId: offer.id, currency, locale: i18n.language });
      if (!mounted.current) return;
      if (!isTrustedPaymentUrl(result?.url, allowedHosts)) throw new Error('The checkout answer carries no trusted payment link.');
      rememberAttempt(result.attempt?.reference);
      navigate(result.url);
      setPhase('leaving');
    } catch (error) {
      if (!mounted.current) return;
      const refusal = errorStatus(error) === 409 ? REFUSALS[errorCode(error)] : undefined;
      if (refusal) {
        onRefused(refusal);
        return;
      }
      setFailed(true);
      setPhase('idle');
    }
  };

  return (
    <Dialog open maxWidth="xs" fullWidth aria-labelledby={titleId} onClose={phase === 'pending' ? undefined : onClose}>
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5}>
          <Typography variant="body2">{summary}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t('Billing.PAY_IN_CURRENCY', { currency: currency.toUpperCase() })}
          </Typography>
          {failed ? <BillingNotice severity="error">{t('Billing.SUB_ERR_CHECKOUT')}</BillingNotice> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" disabled={phase === 'pending'} onClick={onClose}>{t('Billing.BACK')}</Button>
        <Button variant="contained" disabled={phase !== 'idle'} onClick={proceed}>{t('Billing.BUY_CONTINUE')}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default PurchaseDialog;
