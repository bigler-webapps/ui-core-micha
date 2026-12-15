// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, values) => {
  const labels = {
    'Billing.TEAM_ROW_RENEWAL': 'Next renewal',
    'Billing.TEAM_ROW_SEATS': 'Seats',
    'Billing.TEAM_ROW_PAYMENT': 'Payment',
    'Billing.TEAM_ROW_CREDIT': 'Monthly credit',
    'Billing.TEAM_PAY_YEAR': '{{amount}} per year',
    'Billing.TEAM_CREDIT_VALUE': '{{tokens}} tokens',
    'Billing.TEAM_ACTIVE_UNTIL': 'If cancelled until {{date}}',
    'Billing.TEAM_ROW_END': 'Available until',
    'Billing.TEAM_ENDING_STATUS': 'Ending',
    'Billing.CANCEL_SUCCESS_EFFECTIVE': 'Effective {{date}}',
    'Billing.MONTHLY_CAP': 'Month {{amount}}', 'Billing.REQUEST_CAP': 'Request {{amount}}', 'Billing.ERROR_LOAD': 'Load error', 'Billing.RETRY': 'Retry', 'Billing.LOADING': 'Loading', 'Billing.HEADING': 'Abo', 'Billing.SOURCE_SUBSCRIPTION': 'Personal plan', 'Billing.SOURCE_TEAM': 'Team seat', 'Billing.SOURCE_FREE': 'Free access', 'Billing.ACTIVE_UNTIL': 'Active until {{date}}', 'Billing.MANAGE': 'Manage', 'Billing.MANAGE_DETAILS': 'Cancel, payment method, receipts', 'Billing.ERROR_PORTAL': 'Portal error', 'Billing.BALANCE_LABEL': 'Token balance', 'Billing.BALANCE': 'Balance {{tokens}} tokens', 'Billing.BUY_PACKAGE': 'Buy token package', 'Billing.PACKAGE_BUY': 'Buy package', 'Billing.PACKAGE_TOKENS': '{{tokens}} tokens', 'Billing.SEATS_ADD': 'Add seat', 'Billing.SEAT_USER': 'Email address or user ID', 'Billing.SEAT_REMOVE': 'Remove', 'Billing.ERROR_SEAT_LIMIT': 'Seat limit', 'Billing.ERROR_SEAT_USER': 'Invalid user', 'Billing.TEAM_SEATS': 'Team seats', 'Billing.ERROR_CHECKOUT': 'Checkout error', 'Billing.CONTINUE_TO_PAYMENT': 'Continue', 'Billing.MONTHLY': 'Monthly', 'Billing.YEARLY': 'Yearly', 'Billing.PER_MONTH': '/ month', 'Billing.PER_YEAR': '/ year', 'Billing.TOKENS_INCLUDED': '{{tokens}} tokens included', 'Billing.ENDED_TITLE': 'Ended; read only', 'Billing.ENDED_ON': 'Ended on {{date}}', 'Billing.RENEW': 'Renew' };
  return Object.entries(values || {}).reduce((text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)), labels[key] || key);
}, i18n: { language: 'en' } }) }));

import { SubscriptionSection } from '../src/billing/SubscriptionSection';
import { CancellationDialog } from '../src/billing/CancellationDialog';
import { formatTeamInstant } from '../src/billing/format';
import { createBillingApi } from '../src/billing/api';

describe('published account controls', () => {
  const plan = { key: 'basic', kind: 'subscription', interval: 'month', name: 'Basic', offer_revision: 4, prices: { chf: 800, eur: 700 } };
  const free = () => me('active', 'free', { plans: [plan], tokens: { balance: 0 }, effective: { group: 'user', purchase_allowed: true } });

  it('keeps project operations off personal endpoints and exposes only the payer portal', async () => {
    const project = me('active', 'subscription', {
      plans: [{ ...plan, kind: 'object_subscription' }], contract: { reference: 'project-contract', plan_key: plan.key },
      object_permissions: { purchase_allowed: false, portal_allowed: true },
    });
    const personal = createBillingApi({ getMe: async () => project, listContracts: async () => ({ contracts: [] }) });
    const { rerender } = render(<SubscriptionSection api={personal} withdrawal={false} />);
    await screen.findByText('Billing.SOURCE_PROJECT');
    expect(screen.queryByRole('button', { name: 'Manage' })).toBeNull();
    const payer = apiFor(project);
    const redirect = vi.fn();
    rerender(<SubscriptionSection api={payer} scopeKey="project" redirect={redirect} withdrawal={false} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Manage' }));
    await waitFor(() => expect(redirect).toHaveBeenCalledWith('https://billing.stripe.com/session'));
    expect(payer.openPortal).toHaveBeenCalledWith('project-contract');
    expect(payer.startCheckout).not.toHaveBeenCalled();
  });

  it('ignores a forged success query and keeps the trial balance on a cancelled return', async () => {
    const original = window.location.href;
    const api = apiFor({ ...free(), tokens: { balance: 1.25, grants: [{ origin: 'trial', source: 'plan', amount: 2, remaining: 1.25 }] } });
    try {
      window.history.replaceState({}, '', '?checkout=success');
      const { rerender } = render(<SubscriptionSection api={api} withdrawal={false} />);
      expect(await screen.findAllByText('Balance 1.25 tokens')).toHaveLength(2);
      expect(screen.queryByText('Billing.CHECKOUT_CONFIRMED')).toBeNull();
      window.history.replaceState({}, '', '?checkout=cancel');
      rerender(<SubscriptionSection api={api} withdrawal={false} />);
      expect(screen.getByText('Billing.CHECKOUT_CANCELLED')).toBeTruthy();
      expect(screen.getAllByText('Balance 1.25 tokens')).toHaveLength(2);
      expect(api.startCheckout).not.toHaveBeenCalled();
    } finally { window.history.replaceState({}, '', original); }
  });

  it('keeps the lock and selected currency through a fresh account object and delayed checkout', async () => {
    const reference = 'purchase_1234567890';
    let resolve;
    const api = apiFor(free(), {
      getMe: vi.fn(async () => free()),
      startCheckout: vi.fn(() => new Promise((done) => { resolve = done; })),
      resolveCheckoutAttempt: vi.fn(async () => ({ attempt: { reference, status: 'open', plan_key: 'basic' } })),
    });
    const redirect = vi.fn();
    const { rerender } = render(<SubscriptionSection api={api} withdrawal={false} redirect={redirect} checkoutContext="account" />);
    fireEvent.click(await screen.findByRole('button', { name: 'EUR' }));
    fireEvent.click(screen.getByRole('radio'));
    const buy = screen.getByRole('button', { name: 'Continue' });
    expect(api.startCheckout).not.toHaveBeenCalled();
    fireEvent.click(buy);
    await waitFor(() => expect(api.startCheckout).toHaveBeenCalledWith('basic', expect.objectContaining({ context: 'account', currency: 'eur', offerRevision: 4 })));
    expect(buy.disabled).toBe(true);
    fireEvent.click(buy);
    resolve({ url: 'https://checkout.stripe.com/session', attempt: { reference, status: 'open', plan_key: 'basic' } });
    await waitFor(() => expect(redirect).toHaveBeenCalledOnce());
    rerender(<SubscriptionSection api={api} withdrawal={false} checkoutAttempt={reference} />);
    expect(await screen.findByText('Billing.CHECKOUT_PENDING · EUR')).toBeTruthy();
    expect(api.startCheckout).toHaveBeenCalledOnce();
    sessionStorage.removeItem('billing.currency.' + reference);
  });

  it('waits for the matching local subscription and only re-reads the same attempt', async () => {
    const paid = me('active', 'subscription', { plans: [plan], subscription: { plan_key: 'basic', status: 'active' } });
    const api = apiFor(free(), {
      getMe: vi.fn().mockResolvedValueOnce(free()).mockResolvedValueOnce(free()).mockResolvedValue(paid),
      resolveCheckoutAttempt: vi.fn(async () => ({ attempt: { reference: 'receipt', status: 'paid', plan_key: 'basic' } })),
    });
    render(<SubscriptionSection api={api} withdrawal={false} checkoutAttempt="receipt" />);
    await waitFor(() => expect(api.getMe).toHaveBeenCalledTimes(2));
    expect(screen.getByText('Billing.CHECKOUT_PENDING')).toBeTruthy();
    expect(screen.queryByText('Billing.CHECKOUT_CONFIRMED')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Billing.CHECKOUT_CONFIRMED')).toBeTruthy();
    expect(api.resolveCheckoutAttempt.mock.calls).toEqual([['receipt'], ['receipt']]);
    expect(api.startCheckout).not.toHaveBeenCalled();
  });

  it('preserves legacy team renewal and gives project buyers keyboard focus without a payer portal', async () => {
    const legacy = me('read_only', null, { plans: [{ kind: 'team_package', key: 'team', name: 'Old team', amount_cents: 100, seats: 2, term_months: 2 }] });
    const { rerender } = render(<SubscriptionSection api={apiFor(legacy)} withdrawal={false} />);
    expect(await screen.findByRole('radio', { name: /Old team/ })).toBeTruthy();
    const project = me('read_only', null, { plans: [{ ...plan, kind: 'object_subscription' }], object_permissions: { purchase_allowed: true, portal_allowed: false } });
    const buyer = apiFor(project);
    const redirect = vi.fn();
    rerender(<SubscriptionSection api={buyer} scopeKey="project-a" withdrawal={false} redirect={redirect} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Renew' }));
    const radio = screen.getByRole('radio');
    expect(document.activeElement).toBe(radio);
    fireEvent.click(radio);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(redirect).toHaveBeenCalledOnce());
    expect(buyer.openPortal).not.toHaveBeenCalled();
    const denied = apiFor({ ...project, object_permissions: { purchase_allowed: false, portal_allowed: false } });
    rerender(<SubscriptionSection api={denied} scopeKey="project-b" withdrawal={false} />);
    await screen.findByText('Ended; read only');
    expect(screen.queryByRole('button', { name: 'Renew' })).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
  });
});

afterEach(cleanup);
const me = (status = 'active', source = 'subscription', extra = {}) => ({ access: { status, source, ends_at: '2026-12-15T00:00:00Z' }, tokens: { balance: 1153 }, plans: [], ...extra });
const apiFor = (result, extra = {}) => ({ getMe: vi.fn().mockResolvedValue(result), openPortal: vi.fn().mockResolvedValue({ url: 'https://billing.stripe.com/session' }), listSeats: vi.fn().mockRejectedValue({ response: { status: 404 } }), addSeat: vi.fn(), removeSeat: vi.fn(), startCheckout: vi.fn().mockResolvedValue({ url: 'https://checkout.stripe.com/session' }), ...extra });

describe('SubscriptionSection state rendering', () => {
  it('shows loading then a retryable error and retries getMe', async () => {
    let finish;
    const api = apiFor(null, { getMe: vi.fn().mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; })).mockRejectedValueOnce(new Error('offline')) });
    render(<SubscriptionSection api={api} />);
    expect(screen.getByText('Loading')).toBeTruthy();
    await waitFor(() => expect(finish).toBeTypeOf('function'));
    finish(null);
    expect(await screen.findByText('Load error')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(api.getMe).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Load error')).toBeTruthy();
  });
  it('renders subscription end date and safely opens the portal', async () => {
    const api = apiFor(me()); const redirect = vi.fn();
    render(<SubscriptionSection api={api} redirect={redirect} />);
    expect(await screen.findByText('Personal plan')).toBeTruthy();
    expect(screen.getByText(/Active until/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
    await waitFor(() => expect(redirect).toHaveBeenCalledWith('https://billing.stripe.com/session'));
    expect(api.openPortal).toHaveBeenCalledOnce();
  });
  it('shows portal failure when the account has no Stripe customer', async () => {
    render(<SubscriptionSection api={apiFor(me(), { openPortal: vi.fn().mockRejectedValue({ response: { status: 404, data: { detail: 'no_customer' } } }) })} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Manage' }));
    expect(await screen.findByText('Portal error')).toBeTruthy();
  });
  it('shows the team payer seat list and supports add/remove plus server errors', async () => {
    const api = apiFor(me('active', 'team'), { listSeats: vi.fn().mockResolvedValue({ seats: [{ user_id: 22 }] }), addSeat: vi.fn().mockRejectedValueOnce({ response: { status: 409 } }).mockRejectedValueOnce({ response: { status: 400 } }), removeSeat: vi.fn().mockResolvedValue({ removed: true }) });
    render(<SubscriptionSection api={api} />);
    expect(await screen.findByText('22')).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox', { name: 'Email address or user ID' }), { target: { value: 'a@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add seat' }));
    expect(await screen.findByText('Seat limit')).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox', { name: 'Email address or user ID' }), { target: { value: 'bad@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add seat' }));
    expect(await screen.findByText('Invalid user')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(api.removeSeat).toHaveBeenCalledWith({ userId: 22 }));
  });
  it('renders a team member on 404 without payer controls', async () => {
    render(<SubscriptionSection api={apiFor(me('active', 'team'))} />);
    expect(await screen.findByText('Team seat')).toBeTruthy();
    expect(screen.getByText('Active until December 15, 2026')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add seat' })).toBeNull();
  });
  it('renders free access without an end date or portal action', async () => {
    render(<SubscriptionSection api={apiFor(me('active', 'free', { access: { status: 'active', source: 'free', ends_at: null } }))} />);
    expect(await screen.findByText('Free access')).toBeTruthy();
    expect(screen.queryByText(/Active until/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Manage' })).toBeNull();
  });
  it('renders ended access with a renewal picker and calls onRenew when supplied', async () => {
    const onRenew = vi.fn();
    const ended = me('read_only', null, { plans: [{ key: 'renew', kind: 'subscription', interval: 'month', name: 'Renewal plan', amount_cents: 1000 }] });
    render(<SubscriptionSection api={apiFor(ended)} onRenew={onRenew} />);
    expect(await screen.findByText('Ended; read only')).toBeTruthy();
    expect(screen.getByText(/Ended on/)).toBeTruthy();
    expect(screen.getByText('Renewal plan')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Renew' }));
    expect(onRenew).toHaveBeenCalledOnce();
  });
  it('treats missing or unknown access as an error state', async () => {
    const { rerender } = render(<SubscriptionSection api={apiFor({ tokens: { balance: 2 } })} />);
    expect(await screen.findByText('Load error')).toBeTruthy();
    rerender(<SubscriptionSection api={apiFor({ access: { status: 'mystery', source: 'free', ends_at: null }, tokens: { balance: 2 } })} />);
    expect(await screen.findByText('Load error')).toBeTruthy();
    expect(screen.queryByText('Free access')).toBeNull();
  });
  it('buys token packages through guarded checkout', async () => {
    const api = apiFor(me('active', 'free', { access: { status: 'active', source: 'free', ends_at: null }, plans: [{ key: 'pack', kind: 'token_package', amount_cents: 900, tokens: 500 }] }));
    const redirect = vi.fn();
    render(<SubscriptionSection api={api} redirect={redirect} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Buy package' }));
    await waitFor(() => expect(redirect).toHaveBeenCalledWith('https://checkout.stripe.com/session'));
    expect(api.startCheckout).toHaveBeenCalledWith('pack');
  });
  it('confirms a paid return through the attempt API before refreshing local billing data', async () => {
    const first = me('active', 'free', { access: { status: 'active', source: 'free', ends_at: null }, tokens: { balance: 0 } });
    const confirmed = { ...first, tokens: { balance: 500 } };
    const api = apiFor(first, { getMe: vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(confirmed), resolveCheckoutAttempt: vi.fn().mockResolvedValue({ attempt: { reference: 'attempt-1', status: 'paid', plan_key: 'pack', context: {} }, url: 'https://checkout.stripe.com/ignored' }) });
    render(<SubscriptionSection api={api} checkoutAttempt="attempt-1" />);
    expect(await screen.findByText('Billing.CHECKOUT_CONFIRMED')).toBeTruthy();
    await waitFor(() => expect(api.getMe).toHaveBeenCalledTimes(2));
    expect(screen.getAllByText('Balance 500 tokens')).toHaveLength(2);
  });
  it('retries an unavailable return status on the same reference without starting checkout', async () => {
    const resolveCheckoutAttempt = vi.fn().mockRejectedValueOnce(new Error('bco offline')).mockResolvedValue({ attempt: { reference: 'attempt-2', status: 'expired', plan_key: 'pack', context: {} } });
    const api = apiFor(me('active', 'free', { access: { status: 'active', source: 'free', ends_at: null } }), { resolveCheckoutAttempt });
    render(<SubscriptionSection api={api} checkoutAttempt="attempt-2" />);
    expect(await screen.findByText('Billing.CHECKOUT_UNAVAILABLE')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Billing.CHECKOUT_EXPIRED')).toBeTruthy();
    expect(resolveCheckoutAttempt).toHaveBeenLastCalledWith('attempt-2');
    expect(api.startCheckout).not.toHaveBeenCalled();
  });
  it('keeps project portal permission separate from purchase permission', async () => {
    const published = { key: 'project-plan', kind: 'subscription', name: 'Project plan', interval: 'month', offer_revision: 1, prices: { chf: 1000 }, token_allowance: 10 };
    const account = me('active', 'subscription', { plans: [published], contract: { reference: 'contract-1', plan_key: 'project-plan' }, effective: { group: 'user', purchase_allowed: true }, object_permissions: { purchase_allowed: true, portal_allowed: false } });
    const api = apiFor(account);
    render(<SubscriptionSection api={api} />);
    await screen.findByText('Billing.SOURCE_PROJECT');
    expect(screen.queryByRole('button', { name: 'Manage' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  });
  it('shows residual credit after access ends and disables published purchases for internal accounts', async () => {
    const published = { key: 'pack', kind: 'token_package', name: 'Tokens', offer_revision: 1, prices: { chf: 900 }, tokens: 500 };
    const account = me('read_only', null, { tokens: { balance: 12.5, fractional: true, grants: [{ source: 'package', origin: 'package', amount: 15, remaining: 12.5 }] }, plans: [published], effective: { group: 'operator', purchase_allowed: true } });
    render(<SubscriptionSection api={apiFor(account)} />);
    expect(await screen.findByText('Billing.RESIDUAL_TOKENS')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  });
  it('shows remaining fractional trial credit without a catalogue or a claim of purchase', async () => {
    const tokens = { balance: 0.125, fractional: true, grants: [{ origin: 'trial', source: 'plan', amount: 1, remaining: 0.125 }] };
    render(<SubscriptionSection api={apiFor(me('read_only', null, { tokens }))} withdrawal={false} />);
    expect(await screen.findAllByText('Balance 0.125 tokens')).toHaveLength(2);
    expect(screen.queryByText('Billing.RESIDUAL_TOKENS')).toBeNull();
  });

  it('rejects a forged paid attempt and retries until local confirmation succeeds', async () => {
    const account = me('active', 'free');
    const resolveCheckoutAttempt = vi.fn().mockResolvedValueOnce({ attempt: { reference: 'other', status: 'paid' } }).mockResolvedValue({ attempt: { reference: 'attempt', status: 'paid' } });
    const api = apiFor(account, { getMe: vi.fn().mockResolvedValueOnce(account).mockRejectedValueOnce(new Error('offline')).mockResolvedValue(account), resolveCheckoutAttempt });
    const redirect = vi.fn();
    render(<SubscriptionSection api={api} checkoutAttempt="attempt" redirect={redirect} withdrawal={false} />);
    expect(await screen.findByText('Billing.CHECKOUT_UNAVAILABLE')).toBeTruthy();
    expect(api.getMe).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(api.getMe).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Billing.CHECKOUT_UNAVAILABLE')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Billing.CHECKOUT_CONFIRMED')).toBeTruthy();
    expect(resolveCheckoutAttempt).toHaveBeenCalledTimes(3);
    expect(api.startCheckout).not.toHaveBeenCalled(); expect(redirect).not.toHaveBeenCalled();
  });
  it('uses a retired contract reference and shows fractional credits and zero limits', async () => {
    const account = me('active', 'subscription', { contract: { reference: 'retired', plan_key: 'old' }, tokens: { balance: 1.123456789012, fractional: true }, plans: [{ key: 'new', kind: 'subscription', interval: 'month', offer_revision: 2, prices: { chf: 100 } }], effective: { group: 'user', purchase_allowed: true, monthly_tokens: 10, monthly_chf: 0, request_chf: 0 } });
    const api = apiFor(account); render(<SubscriptionSection api={api} withdrawal={false} />);
    expect(await screen.findAllByText('Balance 1.123456789012 tokens')).toHaveLength(2);
    expect(screen.getByText(/Month CHF\s*0\.00/)).toBeTruthy();
    expect(screen.getByText(/Request CHF\s*0\.00/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
    await waitFor(() => expect(api.openPortal).toHaveBeenCalledWith('retired'));
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  });

});

import { AuthContext } from '../src/auth/AuthContext';

const scope = { app: 'maana', team_uuid: '11111111-1111-4111-8111-111111111111' };
describe('verified paid team term', () => {
  const contract = { reference: 'demo_team_5', plan_key: 'team_5', interval: 'year', currency: 'chf',
    amount_cents: 120000, seats: 5, credit_per_month: 10000,
    current_period_start: '2026-01-31T00:00:00Z', current_period_end: '2027-01-31T00:00:00Z',
    renews: true, cancel_at_period_end: false, can_cancel: true, can_portal: true };
  const response = (current) => ({ team_subscription: {
    team_uuid: scope.team_uuid, can_purchase: false, pending: !current, contract: current,
  } });
  const show = (api, redirect = vi.fn()) => render(<AuthContext.Provider value={{ user: { id: 1 } }}>
    <SubscriptionSection teamSubscriptions teamName="Team Nord" api={api} recurringTeamScope={scope} redirect={redirect} />
  </AuthContext.Provider>);

  it.each([
    ['Europe/Zurich', '2028-01-01T00:00:00Z', '1. Januar 2028, 01:00 Uhr MEZ'],
    ['Europe/Zurich', '2026-06-30T22:15:00.500Z', '1. Juli 2026, 00:15:00,5 Uhr MESZ'],
    ['Europe/Zurich', '2026-06-30T22:15:00.000025Z', '1. Juli 2026, 00:15:00,000025 Uhr MESZ'],
    ['Europe/Zurich', '2026-10-25T00:30:00Z', '25. Oktober 2026, 02:30 Uhr MESZ'],
    ['Europe/Zurich', '2026-10-25T01:30:00Z', '25. Oktober 2026, 02:30 Uhr MEZ'],
    ['Asia/Kathmandu', '2026-06-30T22:15:37Z', '1. Juli 2026, 04:00:37 Uhr GMT+5:45'],
  ])('formats the viewer zone %s at %s', (timeZone, instant, expected) => {
    const zone = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone });
    try {
      expect(formatTeamInstant(instant, 'de_informal')).toBe(expected);
    } finally {
      zone.mockRestore();
    }
  });

  it('displays the returned effective instant in the term-end confirmation', async () => {
    const zone = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: 'Europe/Zurich' });
    try {
      const api = { cancelContract: async () => ({ declaration: { effective_at: '2026-06-30T22:15:37Z' } }) };
      render(<CancellationDialog open termEndOnly contract={contract} api={api} />);
      fireEvent.click(screen.getByText('Billing.CANCEL_SUBMIT'));
      const status = await screen.findByText(/^Effective /);
      expect(status.textContent.replace(/\s+/g, ' ')).toMatch(/July 1, 2026.*12:15:37 AM GMT\+2/);
    } finally {
      zone.mockRestore();
    }
  });

  it.each([
    ['2026-06-30T22:15:37Z', 'July 1, 2026', '12:15:37 AM', 'GMT+2'],
    ['2026-03-29T00:59:59Z', 'March 29, 2026', '01:59:59 AM', 'GMT+1'],
    ['2026-03-29T01:00:00Z', 'March 29, 2026', '03:00 AM', 'GMT+2'],
    ['2026-10-25T02:30:00+02:00', 'October 25, 2026', '02:30 AM', 'GMT+2'],
    ['2026-10-25T02:30:00+01:00', 'October 25, 2026', '02:30 AM', 'GMT+1'],
  ])('uses the exact local instant for renewal, cancellation and access end at %s', async (end, day, time, offset) => {
    const zone = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: 'Europe/Zurich' });
    try {
      const active = { ...contract, current_period_end: end, seats: 8, amount_cents: 187500, credit_per_month: 16200 };
      const api = { getTeamSubscription: vi.fn().mockResolvedValue(response(active)),
        cancelContract: vi.fn(async () => {
          api.getTeamSubscription.mockResolvedValue(response({ ...active, renews: false, can_cancel: false, cancel_at_period_end: true }));
          return {};
        }) };
      show(api);
      const checkInstant = (node) => {
        const value = node.textContent.replace(/\s+/g, ' ');
        for (const part of [day, time, offset]) expect(value).toContain(part);
      };
      const renewal = await screen.findByText('Next renewal');
      expect(renewal.closest('dl').querySelectorAll('dt')).toHaveLength(4);
      const checkRows = () => {
        expect(screen.getByText('Seats').nextElementSibling.textContent).toBe('8');
        expect(screen.getByText('Payment').nextElementSibling.textContent).toMatch(/CHF\s*1,875\.00 per year/);
        expect(screen.getByText('Monthly credit').nextElementSibling.textContent).toBe('16,200 tokens');
      };
      checkRows();
      expect(screen.getAllByText(new RegExp(day))).toHaveLength(1);
      checkInstant(renewal.nextElementSibling);
      expect(screen.getByText('Billing.TEAM_CONTINUED_CREDIT')).toBeTruthy();
      fireEvent.click(screen.getByText('Billing.TEAM_CANCEL_END'));
      checkInstant(await screen.findByText(/^If cancelled until /, { selector: '[role="dialog"] p' }));
      fireEvent.click(screen.getByText('Billing.CANCEL_SUBMIT'));
      checkInstant((await screen.findByText('Available until')).nextElementSibling);
      checkRows();
      expect(screen.getAllByText(new RegExp(day))).toHaveLength(1);
      expect(screen.getByText('Ending')).toBeTruthy();
    } finally {
      zone.mockRestore();
    }
  });

  it('keeps the original account controls beside the paid team term', async () => {
    const api = apiFor(me('active', 'free', { tokens: { balance: 35 } }));
    api.getTeamSubscription = vi.fn().mockResolvedValue(response(contract));
    show(api);
    await screen.findByText('Billing.TEAM_ACTIVE');
    expect(await screen.findByText('Free access')).toBeTruthy();
    expect(screen.getAllByText('Balance 35 tokens')).toHaveLength(2);
  });

  it('confirms ordinary cancellation and fetches the paid ending term', async () => {
    const api = { getTeamSubscription: vi.fn().mockResolvedValue(response(contract)),
      cancelContract: vi.fn(async () => {
        api.getTeamSubscription.mockResolvedValue(response({ ...contract, renews: false, can_cancel: false, cancel_at_period_end: true }));
        return {};
      }) };
    show(api);
    fireEvent.click(await screen.findByText('Billing.TEAM_CANCEL_END'));
    expect(api.cancelContract).not.toHaveBeenCalled();
    expect(screen.queryByText('Billing.CANCEL_EXTRAORDINARY')).toBeNull();
    fireEvent.click(await screen.findByText('Billing.CANCEL_SUBMIT'));
    expect(await screen.findByText('Billing.TEAM_NO_RENEWAL')).toBeTruthy();
    expect(api.cancelContract).toHaveBeenCalledWith(contract.reference, { cancellation_type: 'ordinary' });
    expect(api.getTeamSubscription).toHaveBeenCalledTimes(3);
    expect(screen.queryByText('Continue')).toBeNull();
    expect(screen.queryByText('Billing.TEAM_CANCEL_END')).toBeNull();
  });

  it('preserves the active term after a failed cancellation', async () => {
    const api = { getTeamSubscription: vi.fn().mockResolvedValue(response(contract)),
      cancelContract: vi.fn().mockRejectedValue(new Error('failed')) };
    show(api);
    fireEvent.click(await screen.findByText('Billing.TEAM_CANCEL_END'));
    fireEvent.click(await screen.findByText('Billing.CANCEL_SUBMIT'));
    await screen.findByText('Billing.CANCEL_ERROR');
    expect(screen.getByText('Billing.TEAM_ACTIVE')).toBeTruthy();
    expect(screen.queryByText('Billing.TEAM_NO_RENEWAL')).toBeNull();
  });

  it('rejects a different contract at the portal preflight', async () => {
    const api = { getTeamSubscription: vi.fn().mockResolvedValueOnce(response(contract))
      .mockResolvedValue(response({ ...contract, reference: 'new_contract', can_portal: false })),
      openPortal: vi.fn() };
    show(api);
    fireEvent.click(await screen.findByText('Manage'));
    await waitFor(() => expect(screen.getByText('Manage').closest('button').disabled).toBe(true));
    expect(api.openPortal).not.toHaveBeenCalled();
  });

  it('reloads pending data after errors and never follows an untrusted portal redirect', async () => {
    const redirect = vi.fn();
    const api = { getTeamSubscription: vi.fn().mockRejectedValueOnce(new Error())
      .mockResolvedValueOnce(response(null)).mockResolvedValue(response(contract)),
      openPortal: vi.fn().mockResolvedValue({ url: 'https://untrusted.invalid' }) };
    show(api, redirect);
    await screen.findByText('Load error');
    fireEvent.click(screen.getByText('Retry'));
    await screen.findByText('Billing.CHECKOUT_PENDING');
    expect(screen.queryByText('Continue')).toBeNull();
    fireEvent.click(screen.getByText('Retry'));
    fireEvent.click(await screen.findByText('Manage'));
    await screen.findByText('Portal error');
    expect(api.openPortal).toHaveBeenCalledWith(contract.reference);
    expect(redirect).not.toHaveBeenCalled();
  });
});
