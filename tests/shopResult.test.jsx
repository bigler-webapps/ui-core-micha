// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { OrderResultPage } from '../src/entries/shop';
import { isPaymentPage } from '../src/shop/paymentPage';
import { SHOPS, STRIPE_URL, clearStorages, makeApi, makeShop, refusal, renderWithTexts, textOf } from './shopFixtures';

afterEach(() => {
  cleanup();
  clearStorages();
});

const HONEY = SHOPS.gu.line;
const summary = (changes = {}) => ({
  number: '2027-0014',
  lines: [{ name: 'Blütenhonig', variant: '500 g', quantity: 1, total: '16.00' }],
  delivery: { id: 'pickup', text: 'Abholung in La Broye', price: '0.00' },
  payment: 'online',
  surcharge: '0.00',
  total: '16.00',
  vat: null,
  ...changes,
});

/** The page of one order; `ordered` says that this tab sent it. */
function setup({ status = 'paid', order = {}, ordered = true, cart = true, options } = {}) {
  const api = makeApi();
  api.getSummary.mockResolvedValue(summary(order));
  api.getState.mockResolvedValue({ status, url: STRIPE_URL, expires_at: '2027-01-01T15:30:00' });
  const shop = makeShop(api, options);
  if (cart) shop.cart.add(HONEY, 1);
  if (ordered) {
    const lines = [{ id: HONEY.id, quantity: 1 }];
    shop.cart.rememberOrder('ref-1', lines);
    shop.order.update({
      values: { email: 'anna@example.ch' },
      sent: { signature: 'x', lines, reference: 'ref-1', receipt: { email: 'anna@example.ch', address: '' } },
    });
  }
  const onCheckout = vi.fn();
  const onBackToShop = vi.fn();
  renderWithTexts(<OrderResultPage shop={shop} reference="ref-1" onCheckout={onCheckout} onBackToShop={onBackToShop} />);
  return { api, shop, onCheckout, onBackToShop };
}

const button = (name) => screen.getByRole('button', { name });

describe('page after the payment', () => {
  it('shows a paid order, announces it and empties the cart', async () => {
    const { shop, onBackToShop } = setup();
    await screen.findByText('Ihre Zahlung ist eingegangen');
    expect(screen.getByRole('status').textContent).toContain('anna@example.ch');
    expect(textOf()).toContain('Bestellung 2027-0014');
    expect(textOf()).toContain('Online bezahlt');
    await waitFor(() => expect(shop.cart.get().lines).toEqual([]));
    expect(window.sessionStorage.getItem('ucm.shop.test.order')).toBeNull();
    expect(textOf()).toContain('anna@example.ch');
    fireEvent.click(button('Zurück zu den Produkten'));
    expect(onBackToShop).toHaveBeenCalled();
  });

  it('works without the data of the tab', async () => {
    setup({ ordered: false, cart: false });
    await screen.findByText('Ihre Zahlung ist eingegangen');
    expect(textOf()).toContain('Die Bestätigung kommt per E-Mail.');
    expect(textOf()).toContain('Abholung in La Broye');
    expect(textOf()).toContain('CHF 16.00');
  });

  it('asks again by itself while the payment is checked, without a way to pay twice', async () => {
    const { api, shop } = setup({ status: 'processing', options: { pollInterval: 20 } });
    await screen.findByText('Ihre Zahlung wird geprüft');
    expect(screen.queryByRole('button', { name: /bezahlen/ })).toBeNull();
    expect(shop.cart.get().lines).toHaveLength(1);
    api.getState.mockResolvedValue({ status: 'paid' });
    await screen.findByText('Ihre Zahlung ist eingegangen');
  });

  it('stops asking after a while and offers to check again', async () => {
    const { api } = setup({ status: 'processing', options: { pollInterval: 5, pollTimeout: 0 } });
    await screen.findByRole('button', { name: 'Erneut prüfen' });
    expect(api.getState).toHaveBeenCalledTimes(1);
    // Nothing turns once the asking has stopped.
    expect(document.querySelector('[role="progressbar"]')).toBeNull();
    api.getState.mockResolvedValue({ status: 'paid' });
    fireEvent.click(button('Erneut prüfen'));
    await screen.findByText('Ihre Zahlung ist eingegangen');
  });

  it('offers to pay an unpaid order at the address of its state', async () => {
    const { shop } = setup({ status: 'open' });
    await screen.findByText('Ihre Bestellung ist noch nicht bezahlt');
    expect(textOf()).toContain('Sie können bis 15:30 Uhr bezahlen');
    expect(shop.cart.get().lines).toHaveLength(1);
    fireEvent.click(button(/bezahlen$/));
    expect(shop.openUrl).toHaveBeenCalledWith(STRIPE_URL);
  });

  it('does not open a foreign payment address', async () => {
    const { api, shop } = setup({ status: 'open' });
    api.getState.mockResolvedValue({ status: 'open', url: 'https://example.org/pay' });
    cleanup();
    renderWithTexts(<OrderResultPage shop={shop} reference="ref-1" />);
    fireEvent.click(await screen.findByRole('button', { name: /bezahlen$/ }));
    expect(await screen.findByText('Die Zahlungsseite konnte nicht geöffnet werden.')).toBeTruthy();
    expect(shop.openUrl).not.toHaveBeenCalled();
  });

  it('takes an unpaid order back and returns to the form with data and cart', async () => {
    const { api, shop, onCheckout } = setup({ status: 'open' });
    fireEvent.click(await screen.findByRole('button', { name: 'Bestellung ändern' }));
    await waitFor(() => expect(onCheckout).toHaveBeenCalled());
    expect(api.takeBack).toHaveBeenCalledWith('ref-1');
    expect(shop.order.get().values.email).toBe('anna@example.ch');
    expect(shop.order.get().key).toBeNull();
    expect(shop.cart.get().lines).toHaveLength(1);
  });

  it('shows paid when the order was paid before it could be changed', async () => {
    const { api, onCheckout } = setup({ status: 'open' });
    const change = await screen.findByRole('button', { name: 'Bestellung ändern' });
    api.takeBack.mockResolvedValue({ status: 'paid' });
    api.getState.mockResolvedValue({ status: 'paid' });
    fireEvent.click(change);
    await screen.findByText('Ihre Zahlung ist eingegangen');
    expect(onCheckout).not.toHaveBeenCalled();
  });

  /** An unpaid order whose change is pressed after `arrange`. */
  async function pressChange(arrange) {
    const context = setup({ status: 'open' });
    const change = await screen.findByRole('button', { name: 'Bestellung ändern' });
    arrange(context.api);
    fireEvent.click(change);
    return context;
  }

  it.each([
    ['taking back is refused while it stays open', (api) => api.takeBack.mockRejectedValue(refusal('payments_unavailable'))],
    ['the answers are empty', (api) => { api.takeBack.mockResolvedValue({}); api.getState.mockResolvedValue({}); }],
    ['there is no answer body', (api) => { api.takeBack.mockResolvedValue(null); api.getState.mockResolvedValue(null); }],
    ['the state is unknown', (api) => { api.takeBack.mockResolvedValue({ status: 'lost' }); api.getState.mockResolvedValue({ status: 'lost' }); }],
  ])('keeps the order and says so when %s', async (label, arrange) => {
    const { shop, onCheckout } = await pressChange(arrange);
    await screen.findByText(/konnte nicht geändert werden/);
    expect(onCheckout).not.toHaveBeenCalled();
    expect(shop.order.get().sent.reference).toBe('ref-1');
    expect(shop.cart.get().lastOrder.reference).toBe('ref-1');
  });

  it('asks for the state when taking back answers without one', async () => {
    const { onCheckout } = await pressChange((api) => {
      api.takeBack.mockResolvedValue({});
      api.getState.mockResolvedValue({ status: 'cancelled' });
    });
    await waitFor(() => expect(onCheckout).toHaveBeenCalled());
  });

  it('offers to load again when the state cannot be asked for', async () => {
    const { api } = setup();
    api.getState.mockRejectedValueOnce(new Error('network'));
    await screen.findByText('Die Bestellung konnte nicht geladen werden');
    fireEvent.click(button('Nochmals versuchen'));
    await screen.findByText('Ihre Zahlung ist eingegangen');
  });

  it('lists the current cart with server amounts for an expired order', async () => {
    const { api, shop } = setup({ status: 'expired' });
    act(() => shop.cart.add({ id: 'wax', name: 'Wachs', price: '4.00' }, 2));
    await waitFor(() => expect(textOf()).toContain('CHF 123.45'));
    expect(textOf()).toContain('2 × Wachs');
    expect(textOf()).toContain('CHF 77.70');
    expect(textOf()).not.toContain('CHF 16.00');
    expect(api.getPrice).toHaveBeenLastCalledWith({
      lines: [{ id: HONEY.id, quantity: 1 }, { id: 'wax', quantity: 2 }], delivery: 'pickup', payment: 'online',
    });
  });

  it('shows no amount for an expired order while the server gives none', async () => {
    const { api } = setup({ status: 'expired' });
    api.getPrice.mockRejectedValue(new Error('network'));
    await screen.findByText('Ihre Bestellung ist abgelaufen');
    await waitFor(() => expect(api.getPrice).toHaveBeenCalled());
    await act(async () => {});
    expect(textOf()).toContain('Blütenhonig');
    expect(textOf()).not.toContain('CHF');
  });

  it.each(['expired', 'cancelled'])('shows an %s order as expired and keeps the cart', async (status) => {
    const { shop, onCheckout } = setup({ status });
    await screen.findByText('Ihre Bestellung ist abgelaufen');
    expect(textOf()).toContain('Ihr Warenkorb ist noch da.');
    expect(shop.cart.get().lines).toHaveLength(1);
    fireEvent.click(button('Neu bestellen'));
    expect(onCheckout).toHaveBeenCalled();
  });

  it('leads back to the products from an expired order without a cart', async () => {
    const { onBackToShop } = setup({ status: 'expired', ordered: false, cart: false });
    await screen.findByText('Ihre Bestellung ist abgelaufen');
    expect(textOf()).not.toContain('Warenkorb ist noch da');
    fireEvent.click(button('Neu bestellen'));
    expect(onBackToShop).toHaveBeenCalled();
  });

  it.each([
    ['invoice', 'pickup', 'Nach Zahlungseingang liegt Ihre Bestellung zur Abholung bereit.', 'Rechnung, noch offen'],
    ['invoice', 'shipping', 'Wir versenden nach Zahlungseingang.', 'Rechnung, noch offen'],
    ['cash', 'pickup', 'Sie bezahlen bar bei der Abholung.', 'Bar bei Abholung'],
  ])('shows a received order paid by %s with %s', async (payment, delivery, text, line) => {
    const { api, shop } = setup({
      order: { payment, delivery: { id: delivery, text: 'So kommt es an', price: '0.00' } },
    });
    await screen.findByText('Ihre Bestellung ist bei uns eingegangen');
    expect(textOf()).toContain(text);
    expect(textOf()).toContain(line);
    expect(api.getState).not.toHaveBeenCalled();
    await waitFor(() => expect(shop.cart.get().lines).toEqual([]));
  });

  it('shows VAT only with a rate from the server', async () => {
    setup();
    await screen.findByText('Ihre Zahlung ist eingegangen');
    expect(textOf()).not.toMatch(/MWST/);
    cleanup();
    clearStorages();
    setup({ order: { vat: { rate: '8.1', amount: '1.20' } } });
    await screen.findByText('Ihre Zahlung ist eingegangen');
    expect(textOf()).toContain('inkl. 8.1 % MWSTCHF 1.20');
  });

  it('says when an order is unknown or cannot be loaded', async () => {
    const api = makeApi();
    api.getSummary.mockRejectedValueOnce(refusal('not_found'));
    renderWithTexts(<OrderResultPage shop={makeShop(api)} reference="nope" />);
    await screen.findByText('Diese Bestellung wurde nicht gefunden');
    cleanup();
    api.getSummary.mockRejectedValueOnce(new Error('network')).mockResolvedValue(summary({ payment: 'cash' }));
    renderWithTexts(<OrderResultPage shop={makeShop(api)} reference="ref-1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Nochmals versuchen' }));
    await screen.findByText('Ihre Bestellung ist bei uns eingegangen');
  });

  it('opens only the payment page of Stripe or of the own host', () => {
    const here = { origin: 'https://shop.example', protocol: 'https:', host: 'shop.example' };
    expect(isPaymentPage(STRIPE_URL, here)).toBe(true);
    expect(isPaymentPage('https://shop.example/test-payment', here)).toBe(true);
    expect(isPaymentPage('/test-payment', here)).toBe(true);
    for (const bad of ['https://checkout.stripe.com.evil.example/x', 'http://shop.example/x', 'javascript:alert(1)', 'https://user@shop.example/x', '', null]) {
      expect(isPaymentPage(bad, here), String(bad)).toBe(false);
    }
  });
});
