// Shared mocks and fixtures of the billing tests (not a test file). The fixtures are answers of the core's app API.
import React from 'react';
import { expect, vi } from 'vitest';
import SoftChip from '../src/components/SoftChip';
import { createBillingApi } from '../src/billing/api';
import { billingTranslations } from '../src/i18n/billingTranslations';

const translate = (key, values) => String(billingTranslations[key]?.de ?? key)
  .replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name) => (values && Object.hasOwn(values, name) ? String(values[name]) : match));
const translation = { t: translate, i18n: { language: 'de-CH' } };

/** For `vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock)`. */
export const reactI18nextMock = { useTranslation: () => translation };

// Far in the future or in the past, so that no fixture changes its meaning with the calendar.
export const PERIOD_END = '2099-01-03T00:00:00Z';
export const TRIAL_END = '2099-01-05T00:00:00Z';
export const PAST_PERIOD_END = '2026-11-03T00:00:00Z';

// Minor units, as the core delivers them: 900 is 9.00.
const price = (chf, usd, eur) => ({ chf, usd, eur });
const row = (id, kind, name, prices, tokens, durationDays = null) => ({
  id, kind, name, prices, tokens, features: [], duration_days: durationDays,
});

const catalogueFixture = () => [
  row('trial', 'trial', 'Testphase', price(0, 0, 0), 30, 14),
  row('personal-monthly', 'personal_monthly', 'Monatsabo', price(900, 1100, 900), 300),
  row('team-monthly', 'team_monthly', 'Monatsabo Team', price(3900, 4800, 3900), 2000),
  row('tokens-500', 'token_package', '500 Token', price(800, 1000, 800), 500),
  row('tokens-2000', 'token_package', '2000 Token', price(2800, 3400, 2800), 2000),
];

const priceCardFixture = () => ({
  'text-standard': { usd_per_million_input: 3, usd_per_million_output: 15, tokens_per_million_input: 300, tokens_per_million_output: 1500 },
  'text-small': { usd_per_million_input: 0.25, usd_per_million_output: 1.25, tokens_per_million_input: 25, tokens_per_million_output: 125 },
  'audio-transcribe': null,
});

const usageState = (group, cap = 0, used = 0, paysWithTokens = false) => ({
  group, cap_usd: cap, used_usd: used, remaining_usd: cap - used, pays_with_tokens: paysWithTokens,
});

/** A signed-in `user` in an app with offers; overrides replace top-level keys. */
export function meFixture(overrides = {}) {
  return {
    usage_state: usageState('user', 0, 0, true),
    balance: 0,
    purchases: [],
    trial: { state: 'available' },
    catalogue: catalogueFixture(),
    price_card: priceCardFixture(),
    tokens: { balance: 0, grants: [] },
    ...overrides,
  };
}

const withBalance = (balance, expiresAt) => ({
  balance,
  tokens: { balance, grants: [{ remaining: balance, expires_at: expiresAt }] },
});

const subscribed = (status, periodEnd, extra) => meFixture({
  purchases: [{ id: 11, kind: 'personal_monthly', status, period_end: periodEnd, product_id: 'personal-monthly' }],
  trial: { state: 'used' },
  ...extra,
});

export const personalSubscriptionMe = (overrides = {}) => subscribed('active', PERIOD_END, { ...withBalance(300, PERIOD_END), ...overrides });
/**
 * A running subscription whose renewal could not be collected: the period has ended, the access runs until
 * `access_until` (default far ahead). `fields` replace fields of the purchase; `overrides` replace top-level keys.
 */
export const failedRenewalMe = (fields = {}, overrides = {}) => {
  const base = personalSubscriptionMe(overrides);
  return {
    ...base,
    purchases: [{
      ...base.purchases[0], period_end: PAST_PERIOD_END, renewal_failed_at: '2026-11-03T01:00:00Z', access_until: PERIOD_END, ...fields,
    }],
  };
};
/** The same answer with its subscription purchases turned into team purchases. */
export const asTeamSubscription = (answer) => ({
  ...answer,
  purchases: answer.purchases.map((row) => ({ ...row, kind: 'team_monthly', product_id: 'team-monthly' })),
});
/** The same answer with the purchases as a core without failed-renewal values delivers them: the two keys are absent. */
export const withoutRenewalKeys = (answer) => ({
  ...answer,
  purchases: answer.purchases.map((row) => Object.fromEntries(
    Object.entries(row).filter(([key]) => key !== 'renewal_failed_at' && key !== 'access_until'),
  )),
});
export const cancelScheduledMe = (overrides = {}) => subscribed('cancel_scheduled', PERIOD_END, { ...withBalance(300, PERIOD_END), ...overrides });
export const endedMe = (overrides = {}) => subscribed('ended', PAST_PERIOD_END, overrides);
export const refundedMe = (overrides = {}) => subscribed('refunded', PAST_PERIOD_END, overrides);

export const trialActiveMe = (overrides = {}) => meFixture({
  trial: { state: 'active', ends_at: TRIAL_END, tokens_remaining: 18 },
  ...withBalance(18, TRIAL_END),
  ...overrides,
});
export const trialUsedMe = (overrides = {}) => meFixture({ trial: { state: 'used' }, ...overrides });

export const privilegedMe = (overrides = {}) => meFixture({ usage_state: usageState('privileged', 20, 4.5), ...overrides });
export const operatorMe = (overrides = {}) => meFixture({ usage_state: usageState('operator', 50, 12.25), ...overrides });
export const noOffersMe = (overrides = {}) => meFixture({ usage_state: usageState('user', 5, 1.25), catalogue: [], ...overrides });

/** A team member: own tokens that do not expire; the team pool is part of the team answer only. */
export const memberMe = (overrides = {}) => meFixture({
  trial: { state: 'used' },
  balance: 40,
  tokens: { balance: 40, grants: [{ remaining: 40, expires_at: null }] },
  ...overrides,
});

export function teamBodyFixture(overrides = {}) {
  return {
    role: 'payer',
    name: 'Team Muster',
    payer_name: 'Maria Muster',
    pool_balance: 1450,
    max_members: 5,
    members: [{ user_id: 7, name: 'Jonas Beispiel', email: 'jonas@example.test' }],
    invitations: [{ id: 31, email: 'lea@example.test', created_at: '2026-12-20T09:00:00Z' }],
    projects: ['project/17'],
    ...overrides,
  };
}

export function memberTeamFixture(overrides = {}) {
  return {
    role: 'member',
    name: 'Team Muster',
    payer_name: 'Maria Muster',
    pool_balance: 1450,
    projects: ['project/17'],
    ...overrides,
  };
}

export function receivedInvitationFixture(overrides = {}) {
  return { id: 41, team_name: 'Team Muster', payer_name: 'Maria Muster', can_accept: true, ...overrides };
}

/** Asserts that the chip around `element` wears the tint of `SoftChip tone="warning"`, not the grey of a plain chip. */
export async function expectWarningTone(element) {
  // Loaded here because the node-environment tests import this kit as well.
  const { render } = await import('@testing-library/react');
  const chip = element.closest('.MuiChip-root');
  expect(chip).not.toBeNull();
  const actual = getComputedStyle(chip);
  const shown = { background: actual.backgroundColor, color: actual.color, border: actual.borderColor };
  const reference = render(<SoftChip tone="warning" icon={false} label="reference" />);
  const styled = getComputedStyle(reference.getByText('reference').closest('.MuiChip-root'));
  const expected = { background: styled.backgroundColor, color: styled.color, border: styled.borderColor };
  reference.unmount();
  expect(expected.background).not.toBe('');
  expect(shown).toEqual(expected);
}

/** Every method of the billing API as a mock that fails loudly unless overridden. */
export function makeApi(overrides = {}) {
  const methods = Object.keys(createBillingApi()).map((name) => [
    name, vi.fn(() => Promise.reject(new Error(`billing API method "${name}" is not mocked`))),
  ]);
  return { ...Object.fromEntries(methods), ...overrides };
}

export const httpError = (status, detail) => ({ response: { status, data: { detail } } });

/** The rows of label and value of an open purchase, as `[label, value]` pairs in their order. */
export const purchaseFacts = (dialog) => Array.from(dialog.querySelectorAll('dl > div'), (row) => [
  row.querySelector('dt').textContent, row.querySelector('dd').textContent,
]);

/**
 * Stubs `window.matchMedia` for a viewport width in px (min-width and max-width queries). Returns a function that
 * changes the width and tells every listener, as a turned phone or a resized browser does. The caller deletes
 * `window.matchMedia` afterwards.
 */
export function mockViewport(width) {
  let current = width;
  const lists = [];
  const matches = (query) => {
    const max = /max-width:\s*([\d.]+)px/.exec(query);
    const min = /min-width:\s*([\d.]+)px/.exec(query);
    return (!max || current <= Number(max[1])) && (!min || current >= Number(min[1]));
  };
  window.matchMedia = (query) => {
    const listeners = new Set();
    const list = {
      media: query,
      get matches() { return matches(query); },
      addListener: (listener) => listeners.add(listener),
      removeListener: (listener) => listeners.delete(listener),
      addEventListener: (type, listener) => listeners.add(listener),
      removeEventListener: (type, listener) => listeners.delete(listener),
      notify: () => listeners.forEach((listener) => listener({ matches: matches(query), media: query })),
    };
    lists.push(list);
    return list;
  };
  return (next) => {
    current = next;
    lists.forEach((list) => list.notify());
  };
}
