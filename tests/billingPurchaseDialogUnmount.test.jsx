// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ATTEMPT_KEY } from '../src/billing/CheckoutStatus';
import { PurchaseDialog } from '../src/billing/subscription/PurchaseDialog';

vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock);

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

const OFFER = { id: 'tokens-500', kind: 'token_package', name: '500 Token', tokens: 500, prices: { chf: 800, usd: 1000, eur: 800 } };

describe('PurchaseDialog after it is gone', () => {
  it('does not remember an attempt or redirect when the answer arrives after an unmount', async () => {
    let answer;
    const api = { startCheckout: vi.fn(() => new Promise((resolve) => { answer = resolve; })) };
    const navigate = vi.fn();
    const { unmount } = render(
      <PurchaseDialog api={api} offer={OFFER} currency="chf" navigate={navigate} onRefused={vi.fn()} onClose={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Weiter zur Zahlung' }));
    expect(api.startCheckout).toHaveBeenCalledTimes(1);
    unmount();
    await act(async () => {
      answer({ url: 'https://checkout.stripe.com/c/pay/cs_1', attempt: { reference: 'v1-de-abcdefghijklmnopqrstuvwxyz012345' } });
    });

    expect(navigate).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem(ATTEMPT_KEY)).toBeNull();
  });
});
