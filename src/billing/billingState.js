// Pure selectors over the `me/` answer. This module is the only place that knows its keys.
// Every selector accepts a missing or partial `me` and then returns the neutral value.
import { BILLING_GROUPS, PURCHASE_KINDS, PURCHASE_STATUSES } from './wire';

const TRIAL_KIND = 'trial';
const TRIAL_STATES = ['available', 'used', 'active'];
const SUBSCRIPTION_KINDS = [PURCHASE_KINDS.PERSONAL, PURCHASE_KINDS.TEAM];
const RUNNING = [PURCHASE_STATUSES.ACTIVE, PURCHASE_STATUSES.CANCEL_SCHEDULED];
const OVER = [PURCHASE_STATUSES.ENDED, PURCHASE_STATUSES.REFUNDED];

const rows = (value) => (Array.isArray(value) ? value.filter((row) => row && typeof row === 'object') : []);
const catalogueOf = (me) => rows(me?.catalogue);
const subscriptionPurchases = (me) => rows(me?.purchases).filter((row) => SUBSCRIPTION_KINDS.includes(row.kind));
const positive = (value) => Number.isInteger(value) && value > 0;
const amount = (value) => (Number.isFinite(value) ? value : 0);

export const groupOf = (me) => me?.usage_state?.group ?? BILLING_GROUPS.USER;

export const paysWithTokens = (me) => me?.usage_state?.pays_with_tokens === true;

export const hasOffers = (me) => catalogueOf(me).some((row) => Object.values(PURCHASE_KINDS).includes(row.kind));

export function offersOf(me) {
  const catalogue = catalogueOf(me);
  const first = (kind) => catalogue.find((row) => row.kind === kind) ?? null;
  return {
    personal: first(PURCHASE_KINDS.PERSONAL),
    team: first(PURCHASE_KINDS.TEAM),
    packages: catalogue.filter((row) => row.kind === PURCHASE_KINDS.PACKAGE),
    trial: first(TRIAL_KIND),
  };
}

/** The name of the team product, only when the catalogue holds exactly one. */
export function soleTeamProductName(me) {
  const products = catalogueOf(me).filter((row) => row.kind === PURCHASE_KINDS.TEAM);
  return products.length === 1 ? products[0].name || null : null;
}

/** The catalogue price in major units; `prices` holds minor units (1000 is 10.00). */
export function priceOf(row, currency) {
  const price = row?.prices?.[currency];
  return Number.isFinite(price) ? price / 100 : null;
}

const isAhead = (iso, now) => typeof iso === 'string' && Date.parse(iso) > now.getTime();

/**
 * The purchase behind the subscription card; `purchases` arrive newest first.
 * Only `renewal_failed_at` marks a failed renewal: a past `period_end` alone is a renewal that is still being collected.
 * `periodAhead` and `accessAhead` say whether the date still lies ahead; `accessOver` is set once the access of a
 * failed renewal has ended. A core without the two values yields no failed renewal.
 */
export function subscriptionOf(me, now = new Date()) {
  const subscriptions = subscriptionPurchases(me);
  const purchase = subscriptions.find((row) => RUNNING.includes(row.status))
    ?? subscriptions.find((row) => OVER.includes(row.status));
  if (!purchase) return null;
  const renewalFailed = purchase.status === PURCHASE_STATUSES.ACTIVE && Boolean(purchase.renewal_failed_at);
  const accessUntil = renewalFailed ? purchase.access_until ?? null : null;
  const accessAhead = isAhead(accessUntil, now);
  return {
    id: purchase.id,
    kind: purchase.kind,
    status: purchase.status,
    periodEnd: purchase.period_end ?? null,
    periodAhead: isAhead(purchase.period_end, now),
    renewalFailed,
    accessUntil,
    accessAhead,
    accessOver: renewalFailed && typeof accessUntil === 'string' && !accessAhead && Number.isFinite(Date.parse(accessUntil)),
    refundedAt: purchase.refunded_at ?? null,
    currency: purchase.currency ?? null,
    amountMinor: purchase.amount_minor ?? null,
    productId: purchase.product_id ?? null,
    product: catalogueOf(me).find((row) => row.id === purchase.product_id) ?? null,
  };
}

export const subscriptionBlocksPurchase = (me) => subscriptionPurchases(me).some((row) => RUNNING.includes(row.status));

/** Null means that there is no trial section. */
export function trialOf(me) {
  const trial = me?.trial;
  if (!TRIAL_STATES.includes(trial?.state)) return null;
  if (trial.state === 'available' && !offersOf(me).trial) return null;
  return { state: trial.state, endsAt: trial.ends_at ?? null, tokensRemaining: trial.tokens_remaining ?? null };
}

// Expiry source (confirmed by the core): `me.tokens.grants[]` with `remaining` and `expires_at`.
// The team pool has no expiry in `me/`; its balance comes from `team/`.

/** Expiring own tokens, one entry per future expiry date, earliest first. */
export function expiringOf(me, now = new Date()) {
  const totals = new Map();
  for (const { remaining, expires_at: date } of rows(me?.tokens?.grants)) {
    if (!positive(remaining) || typeof date !== 'string' || !(Date.parse(date) > now.getTime())) continue;
    totals.set(date, (totals.get(date) ?? 0) + remaining);
  }
  return Array.from(totals, ([date, total]) => ({ amount: total, date }))
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}

export function usageOf(me) {
  const usage = me?.usage_state;
  return {
    group: groupOf(me),
    capUsd: amount(usage?.cap_usd),
    usedUsd: amount(usage?.used_usd),
    remainingUsd: amount(usage?.remaining_usd),
  };
}

export const monthResetDate = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

/**
 * The half hours of transcription that `tokens` are at least good for, at the most expensive speech route.
 * Null without a speech price or below half an hour.
 */
export function transcriptionHours(me, tokens) {
  const rates = Object.values(me?.price_card_audio ?? {})
    .map((price) => price?.tokens_per_audio_second)
    .filter((rate) => Number.isFinite(rate) && rate > 0);
  if (rates.length === 0 || !Number.isFinite(tokens)) return null;
  // The small addend keeps an exact multiple of half an hour from being rounded down by floating point.
  const halves = Math.floor((tokens / (Math.max(...rates) * 3600)) * 2 + 1e-9);
  return halves >= 1 ? halves / 2 : null;
}

const SPEECH_PRICE_SECONDS = 30 * 60;

/** The speech routes with their price for 30 minutes of audio; none from a core without speech prices. */
export function speechPriceRows(me) {
  return Object.entries(me?.price_card_audio ?? {})
    .filter(([, price]) => Number.isFinite(price?.tokens_per_audio_second))
    .map(([route, price]) => ({ route, tokens: price.tokens_per_audio_second * SPEECH_PRICE_SECONDS }));
}

export function priceCardRows(me) {
  return Object.entries(me?.price_card ?? {})
    .filter(([, price]) => price)
    .map(([modelId, price]) => ({
      modelId,
      tokensPerMillionInput: price.tokens_per_million_input ?? null,
      tokensPerMillionOutput: price.tokens_per_million_output ?? null,
    }));
}
