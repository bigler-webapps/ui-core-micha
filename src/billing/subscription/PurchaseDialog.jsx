import React, { useEffect, useRef, useState } from 'react';
import { Button, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { PeopleSidePanel } from '../../people/PeopleSidePanel';
import { BillingNotice } from '../BillingCard';
import { ATTEMPT_KEY } from '../CheckoutStatus';
import { priceOf } from '../billingState';
import { errorCode, errorStatus } from '../errors';
import { formatCount, formatMoney } from '../format';
import { isTrustedPaymentUrl } from '../safeUrl';
import { PURCHASE_KINDS } from '../wire';
import { LegalFooter } from './LegalFooter';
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

/**
 * Confirms one product in a side panel and hands over to the payment page. Before the payment stand price, tokens,
 * seats, notice period, tax and seller. `accessHint` says that tokens alone give no access.
 */
export function PurchaseDialog({
  api, offer, currency, legal = {}, byOwner = false, accessHint = null, navigate, allowedHosts, onStart, onRefused, onClose,
}) {
  const { t, i18n } = useTranslation();
  // 'leaving': the browser is on its way to the payment page, so only "Zurück" stays usable.
  const [phase, setPhase] = useState('idle');
  const [failed, setFailed] = useState(false);
  // A late checkout answer must not redirect after the panel is gone (leaving the page, another account).
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const isPackage = offer.kind === PURCHASE_KINDS.PACKAGE;
  const isTeam = offer.kind === PURCHASE_KINDS.TEAM;
  const count = (value) => formatCount(value, i18n.language);
  const money = formatMoney(priceOf(offer, currency), currency, i18n.language);
  const seats = isTeam && Number.isFinite(offer.max_members) ? count(offer.max_members) : null;
  const title = isPackage
    ? t('Billing.BUY_PACKAGE_TITLE', { tokens: count(offer.tokens) })
    : t('Billing.BUY_SUBSCRIBE_TITLE', { name: subscriptionName(t, { kind: offer.kind, product: offer }) });
  const summary = isPackage ? money : [
    t('Billing.PRICE_PER_MONTH', { price: money }),
    Number.isFinite(offer.tokens) ? t('Billing.TOKENS_MONTHLY', { tokens: count(offer.tokens) }) : null,
    seats !== null && !byOwner ? t('Billing.OFFER_MAX_MEMBERS', { max: seats }) : null,
  ].filter(Boolean).join(' · ');
  const lines = [
    isPackage ? t('Billing.BUY_CREDIT_TO') : null,
    seats !== null && byOwner ? t('Billing.BUY_SEATS', { max: seats }) : null,
    isPackage ? null : legal.notice || t('Billing.BUY_NOTICE'),
  ].filter(Boolean);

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
    <PeopleSidePanel
      open
      title={title}
      onClose={phase === 'pending' ? undefined : onClose}
      actions={(
        <>
          <Button variant="contained" disabled={phase !== 'idle'} onClick={proceed}>{t('Billing.BUY_CONTINUE')}</Button>
          <Button variant="outlined" disabled={phase === 'pending'} onClick={onClose}>{t('Billing.BACK')}</Button>
        </>
      )}
    >
      <Stack spacing={1.5}>
        <Typography variant="body1">{summary}</Typography>
        {lines.map((line) => <Typography key={line} variant="body2">{line}</Typography>)}
        {accessHint ? <Typography variant="body2">{accessHint}</Typography> : null}
        <Typography variant="body2" color="text.secondary">
          {t('Billing.PAY_IN_CURRENCY', { currency: currency.toUpperCase() })}
        </Typography>
        <Typography variant="body2" color="text.secondary">{t('Billing.BUY_PAYMENT_NOTE')}</Typography>
        <LegalFooter currency={currency} legal={legal} />
        {failed ? <BillingNotice severity="error">{t('Billing.SUB_ERR_CHECKOUT')}</BillingNotice> : null}
      </Stack>
    </PeopleSidePanel>
  );
}

export default PurchaseDialog;
