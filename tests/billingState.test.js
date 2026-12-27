import { describe, expect, it } from 'vitest';
import {
  expiringOf, groupOf, hasOffers, monthResetDate, offersOf, paysWithTokens, priceCardRows, priceOf,
  soleTeamProductName, speechPriceRows, subscriptionBlocksPurchase, subscriptionOf, trialOf, usageOf,
} from '../src/billing/billingState';
import { errorCode, errorStatus } from '../src/billing/errors';
import { formatCount, formatDate, formatMoney } from '../src/billing/format';
import {
  PERIOD_END, TRIAL_END, cancelScheduledMe, endedMe, failedRenewalMe, httpError, meFixture, noOffersMe, privilegedMe,
  refundedMe, trialActiveMe, trialUsedMe,
} from './billingTestKit';

const purchase = (id, status, kind = 'personal_monthly') => ({ id, kind, status, period_end: PERIOD_END, product_id: 'personal-monthly' });

describe('billing state selectors', () => {
  it('returns neutral values for a missing or partial answer', () => {
    for (const me of [undefined, null, {}, { purchases: null, catalogue: {}, tokens: {}, usage_state: {} }]) {
      expect(groupOf(me)).toBe('user');
      expect(paysWithTokens(me)).toBe(false);
      expect(hasOffers(me)).toBe(false);
      expect(offersOf(me)).toEqual({ personal: null, team: null, packages: [], trial: null });
      expect(subscriptionOf(me)).toBeNull();
      expect(subscriptionBlocksPurchase(me)).toBe(false);
      expect(trialOf(me)).toBeNull();
      expect(expiringOf(me)).toEqual([]);
      expect(usageOf(me)).toEqual({ group: 'user', capUsd: 0, usedUsd: 0, remainingUsd: 0 });
      expect(priceCardRows(me)).toEqual([]);
    }
    expect(priceOf(null, 'chf')).toBeNull();
  });

  it('reads the group, the usage and the offers', () => {
    expect(paysWithTokens(meFixture())).toBe(true);
    expect(usageOf(privilegedMe())).toEqual({ group: 'privileged', capUsd: 20, usedUsd: 4.5, remainingUsd: 15.5 });
    expect(hasOffers(meFixture())).toBe(true);
    expect(hasOffers(noOffersMe())).toBe(false);
    expect(hasOffers({ catalogue: [{ kind: 'trial' }] })).toBe(false);
    const offers = offersOf(meFixture());
    expect([offers.personal.id, offers.team.id, offers.trial.id]).toEqual(['personal-monthly', 'team-monthly', 'trial']);
    expect(offers.packages.map((row) => row.id)).toEqual(['tokens-500', 'tokens-2000']);
    expect(priceOf(offers.personal, 'usd')).toBe(11);
    expect(priceOf(offers.personal, 'gbp')).toBeNull();
  });

  it('shows the newest running subscription before any ended one', () => {
    const me = meFixture({ purchases: [purchase(4, 'pending'), purchase(3, 'ended'), purchase(2, 'active'), purchase(1, 'active')] });
    expect(subscriptionOf(me)).toMatchObject({
      id: 2, kind: 'personal_monthly', status: 'active', periodEnd: PERIOD_END, productId: 'personal-monthly',
      product: { id: 'personal-monthly' },
    });
    expect(subscriptionBlocksPurchase(me)).toBe(true);
    expect(subscriptionOf(cancelScheduledMe()).status).toBe('cancel_scheduled');
    expect(subscriptionBlocksPurchase(cancelScheduledMe())).toBe(true);
  });

  it('marks a failed renewal only by renewal_failed_at and tells whether the access runs or is over', () => {
    const now = new Date('2026-12-27T12:00:00Z');
    const failed = (fields) => subscriptionOf(failedRenewalMe(fields), now);

    expect(failed({ access_until: '2026-12-30T00:00:00Z' })).toMatchObject({
      renewalFailed: true, accessAhead: true, accessOver: false, periodAhead: false,
    });
    expect(failed({ access_until: '2026-12-26T00:00:00Z' })).toMatchObject({ renewalFailed: true, accessAhead: false, accessOver: true });
    expect(failed({ access_until: null })).toMatchObject({ renewalFailed: true, accessOver: false, accessUntil: null });
    // A past period end alone is a healthy renewal that is still being collected.
    expect(failed({ renewal_failed_at: null })).toMatchObject({ renewalFailed: false, accessOver: false, periodAhead: false });
    expect(subscriptionOf(cancelScheduledMe(), now)).toMatchObject({ renewalFailed: false, periodAhead: true });
    // A core without the two values.
    const plain = purchase(1, 'active');
    expect(subscriptionOf(meFixture({ purchases: [plain] }), now)).toMatchObject({ renewalFailed: false, accessUntil: null, accessOver: false });
    expect(subscriptionBlocksPurchase(failedRenewalMe({ access_until: '2026-12-26T00:00:00Z' }))).toBe(true);
  });

  it('does not count a cancel_scheduled purchase with renewal_failed_at as a failed renewal', () => {
    const now = new Date('2026-12-27T12:00:00Z');
    const cancelled = cancelScheduledMe();
    cancelled.purchases = [{ ...cancelled.purchases[0], renewal_failed_at: '2026-11-03T01:00:00Z', access_until: PERIOD_END }];

    expect(subscriptionOf(cancelled, now)).toMatchObject({
      status: 'cancel_scheduled', renewalFailed: false, accessUntil: null, accessAhead: false, accessOver: false, periodAhead: true,
    });
  });

  it('falls back to the newest ended or refunded subscription and ignores pending ones and packages', () => {
    for (const me of [endedMe(), refundedMe()]) {
      expect(subscriptionOf(me).status).toBe(me.purchases[0].status);
      expect(subscriptionBlocksPurchase(me)).toBe(false);
    }
    const me = meFixture({ purchases: [purchase(2, 'pending'), purchase(1, 'active', 'token_package')] });
    expect(subscriptionOf(me)).toBeNull();
    expect(subscriptionBlocksPurchase(me)).toBe(false);
    expect(subscriptionOf(meFixture({ purchases: [purchase(1, 'active')], catalogue: [] })).product).toBeNull();
  });

  it('derives the trial section', () => {
    expect(trialOf(meFixture())).toEqual({ state: 'available', endsAt: null, tokensRemaining: null });
    expect(trialOf(trialActiveMe())).toEqual({ state: 'active', endsAt: TRIAL_END, tokensRemaining: 18 });
    expect(trialOf(trialUsedMe()).state).toBe('used');
    expect(trialOf(meFixture({ catalogue: [] }))).toBeNull();
    expect(trialOf(meFixture({ trial: undefined }))).toBeNull();
  });

  it('sums the expiring tokens per future date, earliest first', () => {
    const grants = [
      { remaining: 100, expires_at: '2027-03-01T00:00:00Z' },
      { remaining: 30, expires_at: '2027-01-01T00:00:00Z' },
      { remaining: 20, expires_at: '2027-03-01T00:00:00Z' },
      { remaining: 5, expires_at: '2026-01-01T00:00:00Z' },
      { remaining: 0, expires_at: '2027-05-01T00:00:00Z' },
      { remaining: 500, expires_at: null },
    ];
    expect(expiringOf({ tokens: { grants } }, new Date('2026-12-22T00:00:00Z'))).toEqual([
      { amount: 30, date: '2027-01-01T00:00:00Z' },
      { amount: 120, date: '2027-03-01T00:00:00Z' },
    ]);
  });

  it('starts the next month in UTC and lists only priced models', () => {
    expect(monthResetDate(new Date('2026-12-31T23:30:00Z')).toISOString()).toBe('2027-01-01T00:00:00.000Z');
    expect(priceCardRows(meFixture())).toEqual([
      { modelId: 'text-standard', tokensPerMillionInput: 300, tokensPerMillionOutput: 1500 },
      { modelId: 'text-small', tokensPerMillionInput: 25, tokensPerMillionOutput: 125 },
    ]);
  });

  it('reads the paid amount and the refund date, and null from a core without them', () => {
    const [row] = refundedMe().purchases;
    const paid = { ...row, currency: 'chf', amount_minor: 900, refunded_at: '2026-12-05T00:00:00Z' };
    expect(subscriptionOf(refundedMe({ purchases: [paid] }))).toMatchObject({
      currency: 'chf', amountMinor: 900, refundedAt: '2026-12-05T00:00:00Z',
    });
    expect(subscriptionOf(refundedMe())).toMatchObject({ currency: null, amountMinor: null, refundedAt: null });
  });

  it('prices speech for 30 minutes and names a team product only when it is the only one', () => {
    const price_card_audio = { speechmatics: { tokens_per_audio_second: 0.05 }, unpriced: null };
    const [speech, ...rest] = speechPriceRows({ price_card_audio });
    expect(speech.route).toBe('speechmatics');
    expect(speech.tokens).toBeCloseTo(90);
    expect(rest).toEqual([]);
    expect(speechPriceRows(meFixture())).toEqual([]);
    expect(speechPriceRows({ price_card_audio: {} })).toEqual([]);
    expect(soleTeamProductName(meFixture())).toBe('Monatsabo Team');
    expect(soleTeamProductName(noOffersMe())).toBeNull();
  });
});

describe('billing errors and formats', () => {
  it('reads the error code and status', () => {
    expect(errorCode(httpError(409, 'already_subscribed'))).toBe('already_subscribed');
    expect(errorStatus(httpError(409, 'already_subscribed'))).toBe(409);
    expect(errorCode(httpError(400, { email: ['invalid'] }))).toBeNull();
    expect(errorCode(new Error('network'))).toBeNull();
    expect(errorStatus(new Error('network'))).toBeNull();
  });

  it('formats money, dates and counts by locale', () => {
    expect(formatMoney(9, 'chf', 'de-CH')).toMatch(/^CHF\s9\.00$/);
    expect(formatMoney(undefined, 'chf', 'de-CH')).toBe('');
    expect(formatDate(PERIOD_END, 'de-CH')).toBe('3. Januar 2099');
    expect(formatDate('not a date', 'de-CH')).toBe('');
    expect(formatCount(2000, 'de-CH')).toMatch(/^2[’']000$/);
  });
});
