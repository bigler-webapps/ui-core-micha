// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: 'en' } }) }));
import { SubscriptionSection } from '../src/billing/SubscriptionSection';
import { createBillingApi } from '../src/billing/api';
afterEach(cleanup);
const scope = (team_uuid) => ({ app: 'app', team_uuid });
const offer = { key: 'team', name: 'Team offer', kind: 'team_package', offer_revision: 1, prices: { chf: 1000 }, seats: 2, term_months: 12 };
const metadata = (team_uuid, attempt) => ({ ...scope(team_uuid), purchase_allowed: true, context: 'account', offer, attempt });
const binding = (team_uuid) => ({ ...scope(team_uuid), package_id: 7, revision: 1, term_revision: 1, ends_at: '2099-01-01T00:00:00Z', available: true, reason: null });
const attempt = (team_uuid) => ({ ...scope(team_uuid), reference: 'reference_12345678', context: 'account', plan_key: 'team', package_id: 7 });

it('returns to a pending purchase after switching teams without checkout or personal balance', async () => {
  const a = { team_billing: binding('a') }; const b = { team_billing: binding('b') };
  let selected = a;
  const api = { getMe: vi.fn(async () => selected), listSeats: vi.fn(async () => ({ seats: [] })), addSeat: vi.fn(), removeSeat: vi.fn(), startCheckout: vi.fn(), resolveCheckoutAttempt: vi.fn(async () => ({ attempt: { ...attempt('a'), status: 'open' } })) };
  const { rerender } = render(<SubscriptionSection api={api} teamScope={scope('a')} teamPurchase={metadata('a', attempt('a'))} />);
  await screen.findByText('Billing.CHECKOUT_PENDING');
  selected = b;
  rerender(<SubscriptionSection api={api} teamScope={scope('b')} teamPurchase={metadata('a', attempt('a'))} />);
  await waitFor(() => expect(screen.queryByText('Billing.CHECKOUT_PENDING')).toBeNull());
  selected = a;
  rerender(<SubscriptionSection api={api} teamScope={scope('a')} teamPurchase={metadata('a', attempt('a'))} />);
  await screen.findByText('Billing.CHECKOUT_PENDING');
  expect(screen.queryByText('Billing.BALANCE_LABEL')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Billing.CONTINUE_TO_PAYMENT' })).toBeNull();
  expect(api.startCheckout).not.toHaveBeenCalled();
});

it('refreshes only the matching confirmed team and never invokes personal checkout', async () => {
  const api = { getMe: vi.fn(async () => ({ team_billing: binding('a') })), listSeats: vi.fn(async () => ({ seats: [] })), addSeat: vi.fn(), removeSeat: vi.fn(), startCheckout: vi.fn(), resolveCheckoutAttempt: vi.fn(async () => ({ attempt: { ...attempt('a'), status: 'paid' } })) };
  const { rerender } = render(<SubscriptionSection api={api} teamScope={scope('a')} teamPurchase={metadata('a', attempt('a'))} />);
  await screen.findByText('Billing.CHECKOUT_CONFIRMED');
  expect(api.getMe).toHaveBeenCalledTimes(2);
  rerender(<SubscriptionSection api={api} teamScope={scope('b')} teamPurchase={metadata('a', attempt('a'))} />);
  await waitFor(() => expect(screen.queryByText('Billing.CHECKOUT_CONFIRMED')).toBeNull());
  expect(api.resolveCheckoutAttempt).toHaveBeenCalledTimes(1);
  const personal = createBillingApi({ getMe: async () => ({ team_billing: binding('a') }) });
  rerender(<SubscriptionSection api={personal} teamScope={scope('a')} teamPurchase={metadata('a')} />);
  await screen.findByText('Billing.TEAM_PACKAGE_ID');
  expect(screen.queryByRole('button', { name: 'Billing.CONTINUE_TO_PAYMENT' })).toBeNull();
});

it('starts a scoped checkout only after a fresh authorized preflight', async () => {
  const redirect = vi.fn();
  const api = { getMe: vi.fn().mockResolvedValue({ team_billing: binding('a') }), startCheckout: vi.fn().mockResolvedValue({ url: 'https://checkout.stripe.com/pay', attempt: { ...attempt('a'), status: 'open' } }) };
  render(<SubscriptionSection api={api} teamScope={scope('a')} teamPurchase={metadata('a')} redirect={redirect} />);
  fireEvent.click(await screen.findByRole('radio'));
  fireEvent.click(screen.getByRole('button', { name: 'Billing.CONTINUE_TO_PAYMENT' }));
  await waitFor(() => expect(api.startCheckout).toHaveBeenCalled());
  expect(api.startCheckout.mock.calls[0][1]).toMatchObject({ context: 'account', offerRevision: 1 });
  expect(redirect).toHaveBeenCalled();
});

it('denies checkout when preflight revokes access and rejects a wrong paid package', async () => {
  const api = { getMe: vi.fn().mockResolvedValueOnce({ team_billing: binding('a') }).mockResolvedValue({ team_billing: { available: false, reason: 'team_seat_required' } }), startCheckout: vi.fn() };
  const view = render(<SubscriptionSection api={api} teamScope={scope('a')} teamPurchase={metadata('a')} />);
  fireEvent.click(await screen.findByRole('radio'));
  fireEvent.click(screen.getByRole('button', { name: 'Billing.CONTINUE_TO_PAYMENT' }));
  await screen.findByText('Billing.TEAM_REASON_team_seat_required');
  expect(api.startCheckout).not.toHaveBeenCalled();
  view.unmount();
  const wrong = { ...binding('a'), package_id: 8 };
  const other = { getMe: vi.fn().mockResolvedValue({ team_billing: wrong }), startCheckout: vi.fn(), resolveCheckoutAttempt: vi.fn().mockResolvedValue({ attempt: { ...attempt('a'), status: 'paid' } }) };
  render(<SubscriptionSection api={other} teamScope={scope('a')} teamPurchase={metadata('a', attempt('a'))} />);
  await screen.findByText('Billing.CHECKOUT_UNAVAILABLE');
  expect(screen.queryByText('Billing.CHECKOUT_CONFIRMED')).toBeNull();
});


it('permits only an explicitly scoped unbound first purchase, never a null team', async () => {
  const api = { getMe: vi.fn().mockResolvedValue({ team_billing: { available: false, reason: 'team_unbound' } }), startCheckout: vi.fn().mockResolvedValue({ url: 'https://checkout.stripe.com/pay' }) };
  const redirect = vi.fn();
  const view = render(<SubscriptionSection api={api} teamScope={scope('a')} teamPurchase={metadata('a')} redirect={redirect} />);
  fireEvent.click(await screen.findByRole('radio'));
  fireEvent.click(screen.getByRole('button', { name: 'Billing.CONTINUE_TO_PAYMENT' }));
  await waitFor(() => expect(api.startCheckout).toHaveBeenCalled());
  await screen.findByText('Billing.ERROR_CHECKOUT');
  expect(redirect).not.toHaveBeenCalled();
  view.unmount();
  api.getMe.mockResolvedValue({ team_billing: null });
  render(<SubscriptionSection api={api} teamScope={scope('a')} teamPurchase={metadata('a')} />);
  await screen.findByText('Billing.TEAM_REASON_team_unavailable');
  expect(screen.queryByRole('radio')).toBeNull();
});

it('accepts an open attempt becoming paid and removes confirmation when the binding changes', async () => {
  const api = { getMe: vi.fn().mockResolvedValue({ team_billing: binding('a') }), startCheckout: vi.fn(), resolveCheckoutAttempt: vi.fn().mockResolvedValue({ attempt: { ...attempt('a'), status: 'paid' } }) };
  const purchase = metadata('a', { ...attempt('a'), status: 'open' });
  render(<SubscriptionSection api={api} teamScope={scope('a')} teamPurchase={purchase} />);
  await screen.findByText('Billing.CHECKOUT_CONFIRMED');
  api.getMe.mockResolvedValue({ team_billing: { ...binding('a'), package_id: 8, revision: 2 } });
  fireEvent.click(screen.getByRole('button', { name: 'Billing.RETRY' }));
  await waitFor(() => expect(screen.queryByText('Billing.CHECKOUT_CONFIRMED')).toBeNull());
});


it('keeps the separate published team picker for a paid subscriber', async () => {
  const api = { getMe: vi.fn().mockResolvedValue({ access: { status: 'active', source: 'subscription', ends_at: null }, tokens: { balance: 5 }, plans: [offer], effective: { group: 'user', purchase_allowed: true } }) };
  render(<SubscriptionSection api={api} />);
  expect(await screen.findByRole('radio')).toBeTruthy();
  expect(screen.getByText('Team offer')).toBeTruthy();
});
