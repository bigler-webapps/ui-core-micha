// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, values) => {
  const labels = { 'Billing.MONTHLY': 'Monthly', 'Billing.YEARLY': 'Yearly', 'Billing.CONTINUE_TO_PAYMENT': 'Continue', 'Billing.ERROR_CHECKOUT': 'Checkout error', 'Billing.PER_MONTH': '/ month', 'Billing.PER_YEAR': '/ year', 'Billing.TOKENS_INCLUDED': '{{tokens}} tokens included', 'Billing.SEATS': '{{count}} seats', 'Billing.TERM_MONTHS': '{{count}} months', 'Billing.TOKENS_MONTHLY': '{{tokens}} tokens per month', 'Billing.PACKAGE_TOKENS': '{{tokens}} package tokens', 'Billing.CURRENCY_UNAVAILABLE': 'Currency unavailable', 'Billing.SELECTED_PRICE': '{{name}}: {{amount}} {{currency}}', 'Billing.RETRY': 'Retry' };
  return Object.entries(values || {}).reduce((text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)), labels[key] || key);
}, i18n: { language: 'en' } }) }));

import { PlanPicker } from '../src/billing/PlanPicker';

afterEach(cleanup);
const plans = [
  { key: 'monthly', kind: 'subscription', name: 'Monthly plan', amount_cents: 1200, interval: 'month', token_allowance: 100 },
  { key: 'yearly', kind: 'subscription', name: 'Yearly plan', amount_cents: 12000, interval: 'year', token_allowance: 1200 },
  { key: 'team', kind: 'team_package', name: 'Team', amount_cents: 5000, seats: 5, term_months: 3, token_allowance: 0 },
  { key: 'tokens', kind: 'token_package', name: 'Tokens', amount_cents: 1000, tokens: 100 },
];

describe('PlanPicker catalogue variants', () => {
  it('omits the interval switch for one interval and excludes token packages by default', () => {
    render(<PlanPicker plans={[plans[0]]} api={{ startCheckout: vi.fn() }} />);
    expect(screen.getByText('Monthly plan')).toBeTruthy();
    expect(screen.queryByRole('group')).toBeNull();
    expect(screen.getByRole('button', { name: 'Continue' }).disabled).toBe(true);
  });
  it('filters subscriptions by month and year and supports selection', () => {
    render(<PlanPicker plans={plans} api={{ startCheckout: vi.fn() }} />);
    expect(screen.getByText('Monthly plan')).toBeTruthy();
    expect(screen.queryByText('Yearly plan')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Yearly' }));
    expect(screen.getByText('Yearly plan')).toBeTruthy();
    expect(screen.queryByText('Monthly plan')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /Yearly plan/ }));
    expect(screen.getByRole('radio', { name: /Yearly plan/ }).checked).toBe(true);
    expect(screen.getByRole('button', { name: 'Continue' }).disabled).toBe(false);
  });
  it('shows team seats and term and includes token packages only when requested', () => {
    render(<PlanPicker plans={plans.slice(2)} kinds={['team_package', 'token_package']} api={{ startCheckout: vi.fn() }} />);
    expect(screen.getByText('5 seats · 3 months')).toBeTruthy();
    expect(screen.getByText('Tokens')).toBeTruthy();
  });
});

describe('PlanPicker checkout', () => {
  it('starts checkout once and redirects only to a secure URL', async () => {
    const api = { startCheckout: vi.fn().mockResolvedValue({ url: 'https://checkout.stripe.com/session' }) };
    const redirect = vi.fn();
    render(<PlanPicker plans={[plans[0]]} api={api} redirect={redirect} />);
    fireEvent.click(screen.getByRole('radio', { name: /Monthly plan/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(redirect).toHaveBeenCalledWith('https://checkout.stripe.com/session'));
    expect(api.startCheckout).toHaveBeenCalledOnce();
    expect(api.startCheckout).toHaveBeenCalledWith('monthly');
  });
  it.each(['javascript:alert(1)', 'http://example.test'])('refuses unsafe URL %s and keeps selection', async (url) => {
    const api = { startCheckout: vi.fn().mockResolvedValue({ url }) };
    const redirect = vi.fn();
    render(<PlanPicker plans={[plans[0]]} api={api} redirect={redirect} />);
    fireEvent.click(screen.getByRole('radio', { name: /Monthly plan/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Checkout error')).toBeTruthy();
    expect(redirect).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: /Monthly plan/ }).checked).toBe(true);
  });
  it('shows failures and prevents a second click while checkout is pending', async () => {
    let finish;
    const api = { startCheckout: vi.fn(() => new Promise((resolve) => { finish = resolve; })) };
    render(<PlanPicker plans={[plans[0]]} api={api} redirect={vi.fn()} />);
    fireEvent.click(screen.getByRole('radio', { name: /Monthly plan/ }));
    const button = screen.getByRole('button', { name: 'Continue' });
    fireEvent.click(button); fireEvent.click(button);
    expect(api.startCheckout).toHaveBeenCalledOnce();
    expect(button.disabled).toBe(true);
    finish({ url: 'http://unsafe.test' });
    expect(await screen.findByText('Checkout error')).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Monthly plan/ }).checked).toBe(true);
  });
  it('shows rejected checkout errors without clearing the choice', async () => {
    render(<PlanPicker plans={[plans[0]]} api={{ startCheckout: vi.fn().mockRejectedValue(new Error('no')) }} />);
    fireEvent.click(screen.getByRole('radio', { name: /Monthly plan/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Checkout error')).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Monthly plan/ }).checked).toBe(true);
  });
});


describe('published offers', () => {
  const monthly = { key: 'same', kind: 'subscription', name: 'A very long subscription name that remains available to keyboard users', interval: 'month', offer_revision: 2, prices: { chf: 1000, eur: 900 }, token_allowance: 100 };
  const annual = { ...monthly, interval: 'year', prices: { chf: 10000, eur: 8500 } };
  const account = { plans: [monthly, annual], effective: { group: 'privileged', purchase_allowed: true } };
  it('selects the annual term and exact EUR price after a fresh rights check', async () => {
    const api = { startCheckout: vi.fn().mockResolvedValue({ url: 'https://checkout.stripe.com/session' }) };
    render(<PlanPicker plans={account.plans} me={account} onRefresh={vi.fn().mockResolvedValue(account)} api={api} redirect={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Yearly' }));
    fireEvent.click(screen.getByRole('button', { name: 'EUR' }));
    const radio = screen.getByRole('radio'); radio.focus(); fireEvent.click(radio);
    expect(radio.checked).toBe(true);
    expect(screen.getByText('€85.00/ year')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(api.startCheckout).toHaveBeenCalledWith('same', expect.objectContaining({ term: 'year', currency: 'eur', offerRevision: 2 })));
  });
  it('rejects a changed offer before checkout', async () => {
    const api = { startCheckout: vi.fn() };
    const changed = { ...account, plans: [{ ...monthly, offer_revision: 3 }, { ...annual, offer_revision: 3 }] };
    render(<PlanPicker plans={account.plans} me={account} onRefresh={vi.fn().mockResolvedValue(changed)} api={api} />);
    fireEvent.click(screen.getByRole('radio'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Checkout error')).toBeTruthy();
    expect(api.startCheckout).not.toHaveBeenCalled();
  });
});


describe('published picker safety', () => {
  const monthly = { key: 'plan', kind: 'subscription', name: 'A very long subscription name that stays readable and reachable with a keyboard', interval: 'month', offer_revision: 2, prices: { chf: 1000, eur: 900 }, token_allowance: 100 };
  const annual = { ...monthly, interval: 'year', prices: { chf: 10000, eur: 8500 } };
  const pack = { key: 'pack', kind: 'token_package', name: 'Extra credit', offer_revision: 2, prices: { chf: 500, eur: 430 }, tokens: 250 };
  const account = { plans: [monthly, annual, pack], effective: { group: 'user', purchase_allowed: true } };
  const api = () => ({ startCheckout: vi.fn().mockResolvedValue({ url: 'https://checkout.stripe.com/session' }) });

  it('shows independent EUR prices and unchanged monthly and package credits using keyboard controls', async () => {
    const user = userEvent.setup();
    render(<PlanPicker me={account} plans={account.plans} kinds={['subscription', 'token_package']} api={api()} onRefresh={vi.fn().mockResolvedValue(account)} />);
    await user.click(screen.getByRole('button', { name: 'EUR' }));
    expect(screen.getByText('€9.00/ month')).toBeTruthy();
    expect(screen.getByText('€4.30')).toBeTruthy();
    expect(screen.getByText('100 tokens per month')).toBeTruthy();
    expect(screen.getByText('250 package tokens')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Yearly' }));
    expect(screen.getByText('€85.00/ year')).toBeTruthy();
    const radio = screen.getByRole('radio', { name: /A very long subscription name/ });
    radio.focus();
    await user.keyboard(' ');
    expect(radio.checked).toBe(true);
    expect(screen.getByText(/85.00 EUR/)).toBeTruthy();
    expect(screen.queryByText(/USD/)).toBeNull();
  });

  it('disables missing EUR and hides personal checkout for internal accounts', async () => {
    const noEuro = { ...pack, prices: { chf: 500 } };
    const internal = { plans: [noEuro], effective: { group: 'internal', purchase_allowed: false } };
    render(<PlanPicker me={internal} plans={internal.plans} kinds={['token_package']} api={api()} />);
    await userEvent.click(screen.getByRole('button', { name: 'EUR' }));
    expect(screen.getByText('Currency unavailable')).toBeTruthy();
    expect(screen.getByRole('radio').disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  });

  it('refreshes only once on double click and never purchases an old or conflicting price', async () => {
    let finish;
    const service = api();
    const refresh = vi.fn(() => new Promise((resolve) => { finish = resolve; }));
    const { rerender } = render(<PlanPicker me={account} plans={account.plans} api={service} onRefresh={refresh} />);
    fireEvent.click(screen.getByRole('radio'));
    const button = screen.getByRole('button', { name: 'Continue' });
    fireEvent.click(button); fireEvent.click(button);
    expect(refresh).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'EUR' }).disabled).toBe(true);
    const newer = { ...account, plans: [{ ...monthly, offer_revision: 3, prices: { chf: 1100, eur: 950 } }, { ...annual, offer_revision: 3 }, pack] };
    finish(newer);
    expect(await screen.findByText('Checkout error')).toBeTruthy();
    expect(service.startCheckout).not.toHaveBeenCalled();
    rerender(<PlanPicker me={account} plans={account.plans} api={service} onRefresh={refresh} />);
    expect(screen.getByText(/CHF\s*11\.00\/ month/)).toBeTruthy();
    const conflict = { ...newer, plans: [{ ...newer.plans[0], prices: { chf: 1200, eur: 950 } }, newer.plans[1], pack] };
    rerender(<PlanPicker me={conflict} plans={conflict.plans} api={service} onRefresh={refresh} />);
    expect(screen.getByText(/CHF\s*11\.00\/ month/)).toBeTruthy();
    expect(screen.queryByText(/CHF\s*12\.00/)).toBeNull();
    expect(service.startCheckout).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Continue' }).disabled).toBe(true);
  });

  it('retries an outage without payment and purchases an exhausted account only on explicit action', async () => {
    const exhausted = { ...account, tokens: { balance: 0 } };
    const refresh = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(exhausted);
    const service = api(); const redirect = vi.fn();
    render(<PlanPicker me={exhausted} plans={exhausted.plans} api={service} onRefresh={refresh} redirect={redirect} />);
    fireEvent.click(screen.getByRole('radio'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByText('Checkout error')).toBeNull());
    expect(service.startCheckout).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('radio'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(redirect).toHaveBeenCalledWith('https://checkout.stripe.com/session'));
  });

  it('accepts a lower revision on a different subject without retaining the previous selection', async () => {
    const service = api();
    const second = { ...account, plans: [{ ...monthly, offer_revision: 1, prices: { chf: 2300 } }] };
    const { rerender } = render(<PlanPicker me={account} api={service} scopeKey="one" />);
    fireEvent.click(screen.getByRole('radio'));
    rerender(<PlanPicker me={second} api={service} scopeKey="two" onRefresh={async () => second} redirect={vi.fn()} />);
    expect(screen.getByRole('radio').checked).toBe(false);
    fireEvent.click(screen.getByRole('radio'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(service.startCheckout).toHaveBeenCalledWith('plan', expect.objectContaining({ offerRevision: 1 })));
  });

  it('does not redirect after an account switch during checkout', async () => {
    let finish; const redirect = vi.fn();
    const service = { startCheckout: vi.fn(() => new Promise((resolve) => { finish = resolve; })) };
    const { rerender } = render(<PlanPicker plans={[plans[0]]} api={service} redirect={redirect} scopeKey="one" />);
    fireEvent.click(screen.getByRole('radio')); fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    rerender(<PlanPicker plans={[plans[0]]} api={service} redirect={redirect} scopeKey="two" />);
    await act(async () => { finish({ url: 'https://checkout.stripe.com/session' }); });
    expect(redirect).not.toHaveBeenCalled();
  });
});
