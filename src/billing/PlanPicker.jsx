import React, { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Button, Card, FormControlLabel, Radio, RadioGroup, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { formatPrice, formatTokens } from './format';
import { createCheckoutIdempotencyKey, defaultBillingApi, hasProjectEndpoint } from './api';
import { DEFAULT_PAYMENT_HOSTS, isTrustedPaymentUrl } from './safeUrl';
import { TeamSubscription } from './TeamSubscription';
import { AuthContext } from '../auth/AuthContext';
import { checkoutCurrency, isPublishedOffer, isStalePublishedCatalogue, publishedIdentity, publishedPrice, publishedTerm, validatePublishedSelection } from './publishedOffers';

export const PLAN_PICKER_CARD_SX = { width: { xs: '100%', sm: 'calc(50% - 8px)' } };
export const PLAN_PICKER_SELECTED_CARD_SX = { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 1 };
export const PLAN_PICKER_ALERT_SX = { width: '100%' };
export const PLAN_PICKER_LABEL_SX = { m: 0, p: 2, width: '100%', height: '100%', alignItems: 'flex-start' };
const identity = (plan) => isPublishedOffer(plan) ? publishedIdentity(plan) + ':' + plan.offer_revision : JSON.stringify([plan?.kind, plan?.key, plan?.interval]);
const families = ['offers', 'packages'];
const emptyPlans = [];

export function PlanPicker(props) {
  if (props.teamSubscriptions === true) return <Stack spacing={2}>
    <TeamSubscription {...props} />
    {(props.me?.plans ?? props.plans)?.some((plan) => plan?.kind !== 'team_subscription') && <LegacyPlanPicker {...props} />}
  </Stack>;
  return <LegacyPlanPicker {...props} />;
}

function LegacyPlanPicker(props) {
  const userId = useContext(AuthContext)?.user?.id;
  const scope = useRef({});
  const { api, scopeKey } = props;
  const previous = scope.current;
  if (previous.api !== api || previous.key !== scopeKey || previous.userId !== userId) {
    scope.current = { api, key: scopeKey, userId, generation: (previous.generation ?? 0) + 1 };
  }
  return <ScopedPicker key={scope.current.generation} {...props} />;
}

function ScopedPicker({ plans = emptyPlans, kinds = ['subscription', 'team_package'], api = defaultBillingApi, redirect = (url) => window.location.assign(url), allowedHosts = DEFAULT_PAYMENT_HOSTS, describePlan, onError, me, scopeKey, checkoutContext, onRefresh, disabled = false }) {
  const { t, i18n } = useTranslation();
  const [selected, setSelected] = useState(null);
  const [interval, setInterval] = useState('month');
  const [currency, setCurrency] = useState('chf');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [freshMe, setFreshMe] = useState(me || null);
  const [catalogue, setCatalogue] = useState(me?.plans || plans);
  const current = useRef({ catalogue: me?.plans || plans, locked: false, generation: 0, mounted: true });
  const internal = ['operator', 'internal'].includes(freshMe?.effective?.group);
  useLayoutEffect(() => {
    current.current.mounted = true;
    return () => { current.current.mounted = false; current.current.generation += 1; };
  }, []);

  const accept = (next) => {
    if (!Array.isArray(next?.plans) || families.some((family) => isStalePublishedCatalogue(current.current.catalogue, next.plans, family))) {
      setSelected(null);
      return false;
    }
    setSelected((id) => next.plans.some((row) => identity(row) === id) ? id : null);
    current.current.catalogue = next.plans;
    setCatalogue(next.plans); setFreshMe(next); return true;
  };
  // A successful preflight replaces me even when the price and rights are identical.
  // Keep the purchase lock until the original checkout request has settled.
  useEffect(() => {
    if (me) {
      if (!accept(me)) setError(true);
      return;
    }
    if (!plans.some(isPublishedOffer) && !current.current.catalogue.some(isPublishedOffer)) {
      current.current.catalogue = plans;
      setCatalogue(plans);
      return;
    }
    if (families.some((family) => isStalePublishedCatalogue(current.current.catalogue, plans, family))) {
      setSelected(null); setError(true); return;
    }
    current.current.catalogue = plans;
    setCatalogue(plans);
    setSelected((id) => plans.some((row) => identity(row) === id) ? id : null);
    let live = true;
    Promise.resolve().then(() => api.getMe()).then((next) => {
      if (live && !accept(next)) setError(true);
    }).catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [api, me, me ? null : plans]);

  const rows = catalogue;
  const subscriptions = rows.filter((row) => kinds.includes(row?.kind) && ['subscription', 'object_subscription'].includes(row.kind));
  const intervals = [...new Set(subscriptions.map((row) => row.interval).filter((value) => value === 'month' || value === 'year'))];
  const filtered = rows.filter((row) => row?.kind !== 'team_subscription' && kinds.includes(row?.kind) && (!['subscription', 'object_subscription'].includes(row.kind) || intervals.length < 2 || row.interval === interval));
  const chosen = filtered.find((row) => identity(row) === selected) || null;
  const published = chosen && isPublishedOffer(chosen);
  const rights = (data) => ({
    objectPurchaseAllowed: data?.object_permissions?.purchase_allowed === true
      && hasProjectEndpoint(api.startCheckout),
  });
  const eligible = !published || validatePublishedSelection(freshMe, chosen, currency, rights(freshMe));
  const runOnce = async (action) => {
    const guard = current.current;
    if (guard.locked) return;
    guard.locked = true;
    const generation = guard.generation;
    const live = () => guard.mounted && generation === guard.generation;
    setBusy(true);
    setError(false);
    try { await action(live); }
    catch (cause) {
      if (live()) {
        setError(true);
        onError?.(cause);
      }
    } finally {
      if (live()) {
        guard.locked = false;
        setBusy(false);
      }
    }
  };
  const refresh = async () => {
    const g = current.current.generation;
    const next = onRefresh ? await onRefresh() : await api.getMe();
    if (!current.current.mounted || g !== current.current.generation) throw new Error('scope_changed');
    if (!next || !accept(next)) throw new Error('stale_catalogue');
    return next;
  };
  const retry = () => runOnce(async (live) => {
    await refresh();
    if (live()) setSelected(null);
  });
  const continueToPayment = () => {
    if (disabled || internal || !chosen || !eligible) return;
    return runOnce(async (live) => {
      let options;
      if (published) {
        const next = await refresh();
        if (!live()) return;
        if (!validatePublishedSelection(next, chosen, currency, rights(next))) { setSelected(null); throw new Error('stale_selection'); }
        const language = i18n.language?.split(/[-_]/)[0];
        options = { offerRevision: chosen.offer_revision, term: publishedTerm(chosen), currency, locale: ['de', 'en', 'fr'].includes(language) ? language : 'en' };
        if (checkoutContext != null) Object.assign(options, { context: checkoutContext, idempotencyKey: createCheckoutIdempotencyKey() });
      }
      const result = options ? await api.startCheckout(chosen.key, options) : await api.startCheckout(chosen.key);
      if (!live()) return;
      if (!isTrustedPaymentUrl(result?.url, allowedHosts)) throw new Error('invalid_checkout_url');
      if (published && result.attempt) {
        if (result.attempt.status !== 'open' || (result.attempt.plan_key && result.attempt.plan_key !== chosen.key)
          || (result.attempt.currency != null && result.attempt.currency !== currency)) throw new Error('unexpected_attempt');
        checkoutCurrency(result.attempt, currency);
      }
      redirect(result.url);
    });
  };
  return <Stack spacing={2}>
    {intervals.length > 1 && (
      <ToggleButtonGroup exclusive disabled={busy || disabled} value={interval}
        onChange={(_, value) => { if (value) { setSelected(null); setInterval(value); } }}
        aria-label={t('Billing.PLAN_INTERVAL')}>
        <ToggleButton value="month">{t('Billing.MONTHLY')}</ToggleButton>
        <ToggleButton value="year">{t('Billing.YEARLY')}</ToggleButton>
      </ToggleButtonGroup>
    )}
    {filtered.some(isPublishedOffer) && (
      <ToggleButtonGroup exclusive disabled={busy || disabled} value={currency}
        onChange={(_, value) => { if (value) { setSelected(null); setCurrency(value); } }}
        aria-label={t('Billing.CURRENCY')}>
        <ToggleButton value="chf">CHF</ToggleButton>
        <ToggleButton value="eur">EUR</ToggleButton>
      </ToggleButtonGroup>
    )}
    <RadioGroup row value={chosen ? identity(chosen) : ''} onChange={(event) => setSelected(event.target.value)}
      aria-label={t('Billing.PLANS')} sx={{ gap: 2 }}>
      {filtered.map((plan) => {
        const id = identity(plan);
        const isPublished = isPublishedOffer(plan);
        const amount = isPublished ? publishedPrice(plan, currency) : plan.amount_cents;
        const suffix = ['subscription', 'object_subscription'].includes(plan.kind) ? (plan.interval === 'year' ? t('Billing.PER_YEAR') : t('Billing.PER_MONTH')) : '';
        const included = isPublished && suffix ? plan.credit_per_month ?? plan.token_allowance : plan.token_allowance;
        const continuation = plan.continuation;
        return <Card key={id} variant="outlined" sx={[PLAN_PICKER_CARD_SX, chosen && identity(chosen) === id && PLAN_PICKER_SELECTED_CARD_SX]}>
          <FormControlLabel value={id} control={<Radio />} disabled={disabled || busy || amount === null}
            sx={PLAN_PICKER_LABEL_SX} label={<Stack spacing={1} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography variant="h6">{plan.name}</Typography>
              <Typography>{amount === null ? t('Billing.CURRENCY_UNAVAILABLE') : formatPrice(amount, i18n.language, isPublished ? currency : undefined)}{suffix}</Typography>
              {plan.kind === 'team_package' && <Typography>
                {t('Billing.SEATS', { count: plan.seats })} · {t('Billing.TERM_MONTHS', { count: plan.term_months })}
              </Typography>}
              {Number.isFinite(included) && included > 0 && <Typography>
                {t(isPublished && suffix ? 'Billing.TOKENS_MONTHLY' : 'Billing.TOKENS_INCLUDED', { tokens: formatTokens(included, i18n.language) })}
              </Typography>}
              {plan.kind === 'token_package' && Number.isFinite(plan.tokens) && <Typography>
                {t('Billing.PACKAGE_TOKENS', { tokens: formatTokens(plan.tokens, i18n.language) })}
              </Typography>}
              {!isPublished && Number.isFinite(continuation?.amount_cents) && Number.isFinite(continuation.token_allowance) && <Typography>
                {t('Billing.PLAN_CONTINUATION', { amount: formatPrice(continuation.amount_cents, i18n.language), tokens: formatTokens(continuation.token_allowance, i18n.language) })}
              </Typography>}
              {describePlan?.(plan)}
            </Stack>} />
        </Card>;
      })}
    </RadioGroup>
    {published && publishedPrice(chosen, currency) !== null && <Typography sx={{ overflowWrap: 'anywhere' }}>{t('Billing.SELECTED_PRICE', { name: chosen.name, amount: formatPrice(publishedPrice(chosen, currency), i18n.language, currency), currency: currency.toUpperCase() })}</Typography>}
    {error && <Alert severity="error" sx={PLAN_PICKER_ALERT_SX}>{t('Billing.ERROR_CHECKOUT')}{(published || rows.some(isPublishedOffer)) && <Button disabled={busy} onClick={retry}>{t('Billing.RETRY')}</Button>}</Alert>}
    {!internal && <Button variant="contained" disabled={disabled || !chosen || !eligible || busy} onClick={continueToPayment}>{t('Billing.CONTINUE_TO_PAYMENT')}</Button>}
  </Stack>;
}
export default PlanPicker;
