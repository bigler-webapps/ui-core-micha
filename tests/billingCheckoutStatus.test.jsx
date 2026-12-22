// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock);

import { CheckoutStatus } from '../src/billing/CheckoutStatus';
import { billingTranslations } from '../src/i18n/billingTranslations';
import { httpError, makeApi } from './billingTestKit';

const KEY = 'ucm.billing.checkoutAttempt';
const text = (key) => billingTranslations[`Billing.${key}`].de;
const answer = (status, reference = 'ref-1') => ({
  url: null,
  attempt: {
    reference, context: 'personal', plan_key: 'personal-monthly', status,
    created_at: '2026-12-22T09:00:00Z', expires_at: '2099-01-01T00:00:00Z',
  },
});
const apiAnswering = (result) => makeApi({ resolveCheckoutAttempt: vi.fn().mockResolvedValue(result) });
const visit = (search) => window.history.replaceState({}, '', `/${search}`);

beforeEach(() => {
  visit('');
  window.sessionStorage.clear();
});
afterEach(cleanup);

describe('CheckoutStatus', () => {
  it.each([
    ['the prop', 'from-prop', '?checkout_attempt=from-query', 'from-prop'],
    ['the query parameter', undefined, '?checkout_attempt=from-query', 'from-query'],
    ['the remembered attempt', undefined, '', 'from-storage'],
  ])('takes the reference from %s', async (_label, checkoutAttempt, search, expected) => {
    visit(search);
    window.sessionStorage.setItem(KEY, 'from-storage');
    const api = apiAnswering(answer('open', expected));
    render(<CheckoutStatus api={api} checkoutAttempt={checkoutAttempt} />);
    await waitFor(() => expect(api.resolveCheckoutAttempt).toHaveBeenCalledWith(expected));
    expect(await screen.findByText(text('CHECKOUT_PENDING'))).toBeTruthy();
  });

  it('confirms a paid attempt after the refresh and forgets it', async () => {
    window.sessionStorage.setItem(KEY, 'ref-1');
    const onPaid = vi.fn().mockResolvedValue({ balance: 300 });
    render(<CheckoutStatus api={apiAnswering(answer('paid'))} onPaid={onPaid} />);
    expect(await screen.findByText(text('CHECKOUT_CONFIRMED'))).toBeTruthy();
    expect(onPaid).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem(KEY)).toBeNull();
    expect(screen.queryByRole('button', { name: text('RETRY') })).toBeNull();
  });

  it('stays unavailable with a retry while the refresh of a paid attempt fails', async () => {
    window.sessionStorage.setItem(KEY, 'ref-1');
    const onPaid = vi.fn().mockResolvedValueOnce(null).mockResolvedValue({ balance: 300 });
    render(<CheckoutStatus api={apiAnswering(answer('paid'))} onPaid={onPaid} />);
    expect(await screen.findByText(text('CHECKOUT_UNAVAILABLE'))).toBeTruthy();
    expect(window.sessionStorage.getItem(KEY)).toBe('ref-1');

    fireEvent.click(screen.getByRole('button', { name: text('RETRY') }));
    expect(await screen.findByText(text('CHECKOUT_CONFIRMED'))).toBeTruthy();
    expect(window.sessionStorage.getItem(KEY)).toBeNull();
  });

  it.each([
    ['failed', 'CHECKOUT_FAILED'],
    ['expired', 'CHECKOUT_EXPIRED'],
    ['cancelled', 'CHECKOUT_CANCELLED'],
  ])('shows a %s attempt and forgets it', async (status, key) => {
    window.sessionStorage.setItem(KEY, 'ref-1');
    render(<CheckoutStatus api={apiAnswering(answer(status))} />);
    expect(await screen.findByText(text(key))).toBeTruthy();
    expect(window.sessionStorage.getItem(KEY)).toBeNull();
  });

  it('shows an open attempt as cancelled on the cancelled return and keeps it', async () => {
    visit('?checkout=cancel');
    window.sessionStorage.setItem(KEY, 'ref-1');
    render(<CheckoutStatus api={apiAnswering(answer('open'))} />);
    expect(await screen.findByText(text('CHECKOUT_CANCELLED'))).toBeTruthy();
    expect(window.sessionStorage.getItem(KEY)).toBe('ref-1');
  });

  it('shows the cancelled return without a reference and without a request', () => {
    visit('?checkout=cancel');
    const api = makeApi();
    render(<CheckoutStatus api={api} />);
    expect(screen.getByText(text('CHECKOUT_CANCELLED'))).toBeTruthy();
    expect(api.resolveCheckoutAttempt).not.toHaveBeenCalled();
  });

  it.each([
    ['another reference', answer('paid', 'ref-2')],
    ['an unknown status', answer('pending')],
    ['no attempt', { url: null }],
  ])('treats an answer with %s as unavailable', async (_label, result) => {
    const onPaid = vi.fn();
    render(<CheckoutStatus api={apiAnswering(result)} checkoutAttempt="ref-1" onPaid={onPaid} />);
    expect(await screen.findByText(text('CHECKOUT_UNAVAILABLE'))).toBeTruthy();
    expect(onPaid).not.toHaveBeenCalled();
  });

  it('retries a failed request', async () => {
    const api = makeApi({
      resolveCheckoutAttempt: vi.fn().mockRejectedValueOnce(httpError(502, 'payments_unavailable')).mockResolvedValue(answer('open')),
    });
    render(<CheckoutStatus api={api} checkoutAttempt="ref-1" />);
    expect(await screen.findByText(text('CHECKOUT_UNAVAILABLE'))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: text('RETRY') }));
    expect(await screen.findByText(text('CHECKOUT_PENDING'))).toBeTruthy();
  });
});
