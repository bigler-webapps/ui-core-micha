// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CartDrawer, CheckoutPage } from '../src/entries/shop';
import {
  SHOPS, STRIPE_URL, clearStorages, fill, input, makeApi, makeShop, priceAnswer, radio, ready, refusal,
  renderWithTexts, restorePage, submitButton, textOf,
} from './shopFixtures';

afterEach(() => {
  cleanup();
  clearStorages();
});

function setup(name, { priceOptions, props, quantity = 1 } = {}) {
  const config = SHOPS[name];
  const api = makeApi({ payments: config.payments, ...priceOptions });
  const shop = makeShop(api);
  shop.cart.add(config.line, quantity);
  const onPlaced = vi.fn();
  renderWithTexts(<CheckoutPage shop={shop} onPlaced={onPlaced} {...config.form} {...props} />);
  return { api, shop, onPlaced, config };
}

const send = () => fireEvent.click(submitButton());
const sentOrder = (api, index = 0) => api.placeOrder.mock.calls[index][0];

async function filled(name, options) {
  const context = setup(name, options);
  await ready();
  fill(context.config.values);
  return context;
}

describe.each(Object.keys(SHOPS))('order form of %s', (name) => {
  it('names the server amount in the button and sends one order with it', async () => {
    const { api, shop } = await filled(name);
    expect(textOf(submitButton())).toBe('CHF 123.45 bezahlen');
    send();
    await waitFor(() => expect(shop.openUrl).toHaveBeenCalledWith(STRIPE_URL));
    expect(sentOrder(api)).toMatchObject({
      total: '123.45', payment: 'online', delivery: SHOPS[name].form.defaultDelivery,
      lines: [{ id: SHOPS[name].line.id, quantity: 1 }],
      contact: { email: 'anna@example.ch' },
    });
    expect(sentOrder(api).key).toBeTruthy();
    expect(submitButton().disabled).toBe(true);
    expect(window.localStorage.getItem('ucm.shop.test.cart')).not.toContain('anna');
  });

  it('marks what is missing, focuses the first field and orders nothing', async () => {
    const { api } = setup(name);
    await ready();
    fill({ email: 'anna@example' });
    send();
    await waitFor(() => expect(document.activeElement).toBe(input('first_name')));
    expect(textOf()).toContain('Bitte überprüfen Sie die markierten Felder.');
    const describedBy = input('email').getAttribute('aria-describedby');
    expect(document.getElementById(describedBy).textContent).toBe('E-Mail-Adresse ist unvollständig');
    expect(input('email').getAttribute('aria-invalid')).toBe('true');
    expect(api.placeOrder).not.toHaveBeenCalled();
  });

  it('disables the button while amounts are fetched', async () => {
    const { api } = setup(name);
    await ready();
    let answer;
    api.getPrice.mockImplementationOnce((request) => new Promise((resolve) => { answer = () => resolve(priceAnswer(request)); }));
    fireEvent.click(radio(name === 'gu' ? 'shipping' : 'pickup'));
    await waitFor(() => expect(answer).toBeTypeOf('function'));
    expect(submitButton().disabled).toBe(true);
    await act(async () => answer());
    await ready();
  });

  it('shows a changed amount and orders only after another press, with a new key', async () => {
    const { api, shop } = await filled(name);
    const price = priceAnswer({ lines: [{ id: SHOPS[name].line.id }] }, { payments: SHOPS[name].payments, total: '130.00' });
    api.placeOrder.mockRejectedValueOnce(refusal('amount_changed', { price }));
    send();
    await screen.findByText('Der Betrag hat sich geändert');
    expect(textOf(submitButton())).toBe('CHF 130.00 bezahlen');
    expect(api.placeOrder).toHaveBeenCalledTimes(1);
    expect(shop.openUrl).not.toHaveBeenCalled();
    send();
    await waitFor(() => expect(api.placeOrder).toHaveBeenCalledTimes(2));
    expect(sentOrder(api, 1).total).toBe('130.00');
    expect(sentOrder(api, 1).key).not.toBe(sentOrder(api, 0).key);
  });

  it('keeps data and cart when an article is no longer available', async () => {
    const { api, shop } = await filled(name);
    api.placeOrder.mockRejectedValueOnce(refusal('line_unavailable', { line: SHOPS[name].line.id }));
    send();
    await screen.findByText('Ein Artikel ist nicht mehr verfügbar');
    expect(textOf()).toContain(`${SHOPS[name].line.name}, ${SHOPS[name].line.variant} ist in dieser Menge ausverkauft.`);
    expect(input('first_name').value).toBe('Anna');
    expect(shop.cart.get().lines).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Warenkorb anpassen' }));
    expect(shop.cart.get().open).toBe(true);
  });

  it('turns to pickup when shipping is refused', async () => {
    const { api } = setup(name);
    await ready();
    fireEvent.click(radio('shipping'));
    await ready();
    // With shipping both shops ask for an address; only the fields that are shown are filled.
    fill(Object.fromEntries(Object.entries({ ...SHOPS.gs.values, ...SHOPS[name].values }).filter(([field]) => input(field))));
    api.placeOrder.mockRejectedValueOnce(refusal('shipping_not_possible'));
    send();
    await waitFor(() => expect(radio('shipping').disabled).toBe(true));
    await waitFor(() => expect(radio('pickup').checked).toBe(true));
    expect(textOf()).toContain('Zu schwer oder zu gross für den Versand');
    expect(input('first_name').value).toBe('Anna');
  });

  it('says that online payment is disturbed and keeps the data', async () => {
    const { api } = await filled(name);
    api.placeOrder.mockRejectedValueOnce(refusal('payments_unavailable'));
    send();
    await screen.findByText('Online-Zahlung zurzeit nicht möglich');
    await ready();
    expect(textOf(submitButton())).toBe('Nochmals versuchen');
    expect(input('first_name').value).toBe('Anna');
    if (name === 'gu') {
      fireEvent.click(radio('invoice'));
      await ready();
      expect(textOf(submitButton())).toBe('Bestellung absenden');
    }
  });

  it('shows fields the server refuses at the fields', async () => {
    const { api } = await filled(name);
    api.placeOrder.mockRejectedValueOnce(refusal('invalid', { fields: ['email'] }));
    send();
    await waitFor(() => expect(input('email').getAttribute('aria-invalid')).toBe('true'));
    expect(document.activeElement).toBe(input('email'));
  });

  it('sends one order for a double click and repeats an unanswered one with the same key', async () => {
    const { api, shop } = await filled(name);
    api.placeOrder.mockRejectedValueOnce(new Error('network'));
    send();
    fireEvent.submit(submitButton().closest('form'));
    await screen.findByText(/konnte nicht gesendet werden/);
    expect(api.placeOrder).toHaveBeenCalledTimes(1);
    await ready();
    send();
    await waitFor(() => expect(shop.openUrl).toHaveBeenCalled());
    expect(sentOrder(api, 1).key).toBe(sentOrder(api, 0).key);
  });

  it.each([
    ['unchanged', 'open', false, 0],
    ['changed cart', 'open', true, 1],
    ['expired', 'expired', false, 0],
  ])('back from the payment page, %s', async (label, status, change, takenBack) => {
    const { api, shop } = await filled(name);
    send();
    await waitFor(() => expect(shop.openUrl).toHaveBeenCalledTimes(1));
    api.getState.mockResolvedValue({ status });
    restorePage();
    if (change) act(() => shop.cart.setQuantity(SHOPS[name].line.id, 2));
    await ready();
    send();
    await waitFor(() => expect(api.placeOrder).toHaveBeenCalledTimes(2));
    expect(api.takeBack).toHaveBeenCalledTimes(takenBack);
    const same = label === 'unchanged';
    expect(sentOrder(api, 1).key === sentOrder(api, 0).key).toBe(same);
  });

  it('shows an order that was paid meanwhile instead of making a second one', async () => {
    const { api, shop, onPlaced } = await filled(name);
    send();
    await waitFor(() => expect(shop.openUrl).toHaveBeenCalledTimes(1));
    api.getState.mockResolvedValue({ status: 'paid' });
    restorePage();
    await ready();
    send();
    await waitFor(() => expect(onPlaced).toHaveBeenCalledWith('ref-1'));
    expect(api.placeOrder).toHaveBeenCalledTimes(1);
  });

  it('does not open a payment page of another host', async () => {
    const { api, shop } = await filled(name);
    api.placeOrder.mockResolvedValueOnce({ reference: 'ref-1', url: 'https://example.org/pay' });
    send();
    await screen.findByText('Die Zahlungsseite konnte nicht geöffnet werden.');
    expect(shop.openUrl).not.toHaveBeenCalled();
  });

  it('shows VAT only with a rate from the server', async () => {
    setup(name);
    await ready();
    expect(textOf()).not.toMatch(/MWST/);
    cleanup();
    clearStorages();
    const { shop } = setup(name, { priceOptions: { vat: { rate: '2.6', amount: '3.10' } } });
    await ready();
    expect(textOf()).toContain('inkl. 2.6 % MWSTCHF 3.10');
    cleanup();
    renderWithTexts(<CartDrawer shop={shop} />);
    act(() => shop.openCart());
    await waitFor(() => expect(textOf(screen.getByRole('dialog'))).toContain('inkl. 2.6 % MWSTCHF 3.10'));
  });
});

const failedMessage = () => screen.findByText(/konnte nicht gesendet werden/);
const invalid = (name) => input(name).getAttribute('aria-invalid') === 'true';

describe('an earlier order that is not settled', () => {
  /** One order sent, back from the payment page with a changed cart, then `arrange` and another press. */
  async function comeBack(arrange) {
    const context = await filled('gu');
    send();
    await waitFor(() => expect(context.shop.openUrl).toHaveBeenCalledTimes(1));
    restorePage();
    act(() => context.shop.cart.setQuantity(SHOPS.gu.line.id, 2));
    arrange(context.api);
    await ready();
    send();
    return context;
  }
  const unavailable = refusal('payments_unavailable');
  const answers = (value) => (api) => {
    api.takeBack.mockResolvedValue(value);
    api.getState.mockResolvedValueOnce({ status: 'open' }).mockResolvedValue(value);
  };

  it.each([
    ['taking back is refused', (api) => api.takeBack.mockRejectedValue(unavailable)],
    ['taking back answers open', answers({ status: 'open' })],
    ['the state is refused', (api) => api.getState.mockRejectedValue(unavailable)],
    ['the state is empty', (api) => api.getState.mockResolvedValue({})],
    ['there is no answer body', (api) => api.getState.mockResolvedValue(null)],
    ['the state is unknown', (api) => api.getState.mockResolvedValue({ status: 'lost' })],
    ['neither answer has a state', answers({})],
  ])('places nothing and keeps the key when %s', async (label, arrange) => {
    const { api, shop } = await comeBack(arrange);
    await failedMessage();
    expect(api.placeOrder).toHaveBeenCalledTimes(1);
    expect(shop.order.get().key).toBe(sentOrder(api).key);
    expect(shop.order.get().sent.reference).toBe('ref-1');
    expect(shop.cart.get().lastOrder.reference).toBe('ref-1');
  });

  it('shows the order that was paid while it was taken back', async () => {
    const { api, onPlaced } = await comeBack((mocks) => mocks.takeBack.mockResolvedValue({ status: 'paid' }));
    await waitFor(() => expect(onPlaced).toHaveBeenCalledWith('ref-1'));
    expect(api.placeOrder).toHaveBeenCalledTimes(1);
  });

  it('sends a new key for a changed form after no answer came', async () => {
    const { api, shop } = await filled('gu');
    api.placeOrder.mockRejectedValueOnce(new Error('network'));
    send();
    await failedMessage();
    act(() => shop.cart.setQuantity(SHOPS.gu.line.id, 2));
    await ready();
    send();
    await waitFor(() => expect(api.placeOrder).toHaveBeenCalledTimes(2));
    expect(sentOrder(api, 1).key).not.toBe(sentOrder(api, 0).key);
  });
});

describe('refusals and failures', () => {
  it.each([
    ['key_reused', refusal('key_reused')],
    ['not_found', refusal('not_found')],
    ['a bare body', { code: 'key_reused' }],
  ])('starts a new order after %s', async (label, thrown) => {
    const { api } = await filled('gu');
    api.placeOrder.mockRejectedValueOnce(thrown);
    send();
    await failedMessage();
    await ready();
    send();
    await waitFor(() => expect(api.placeOrder).toHaveBeenCalledTimes(2));
    expect(sentOrder(api, 1).key).not.toBe(sentOrder(api, 0).key);
  });

  it('says that the amounts could not be loaded and loads them again', async () => {
    const { api } = setup('gu');
    api.getPrice.mockRejectedValueOnce(new Error('network'));
    await screen.findByText('Die Beträge konnten nicht geladen werden');
    expect(submitButton().disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Nochmals versuchen' }));
    await ready();
    expect(screen.queryByText('Die Beträge konnten nicht geladen werden')).toBeNull();
  });

  /** The form of gs with a billing address of its own. */
  async function filledWithBilling() {
    const context = await filled('gs');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Rechnungsadresse ist gleich' }));
    fill({ billing_street: 'Weg 2', billing_zip: '3000', billing_city: 'Bern' });
    return context;
  }

  it('sends the delivery address and a different billing address', async () => {
    const { api } = await filledWithBilling();
    send();
    await waitFor(() => expect(api.placeOrder).toHaveBeenCalled());
    expect(sentOrder(api)).toMatchObject({
      address: { street: 'Rue du Village 12', zip: '1470' },
      billing_address: { street: 'Weg 2', zip: '3000', city: 'Bern' },
    });
  });

  it.each([
    ['a list', ['contact.email', 'address.street', 'billing_address.zip', 'extra.wa']],
    ['an object', { 'contact.email': ['x'], 'address.street': ['x'], 'billing_address.zip': ['x'], 'extra.wa': ['x'] }],
  ])('marks prefixed field names given as %s', async (label, fields) => {
    const { api } = await filledWithBilling();
    api.placeOrder.mockRejectedValueOnce(refusal('invalid', { fields }));
    send();
    await waitFor(() => expect(invalid('email')).toBe(true));
    expect(['street', 'billing_zip', 'wa'].filter(invalid)).toEqual(['street', 'billing_zip', 'wa']);
    expect(invalid('zip')).toBe(false);
  });

  it('marks the shown address for a refused billing address with pickup', async () => {
    const { api } = await filled('gs');
    fireEvent.click(radio('pickup'));
    await ready();
    api.placeOrder.mockRejectedValueOnce(refusal('invalid', { fields: ['billing_address.zip'] }));
    send();
    await waitFor(() => expect(invalid('zip')).toBe(true));
  });

  it('marks a refused note', async () => {
    const { api } = await filled('gu');
    api.placeOrder.mockRejectedValueOnce(refusal('invalid', { fields: ['note'] }));
    send();
    await waitFor(() => expect(document.activeElement).toBe(input('note')));
    expect(invalid('note')).toBe(true);
    expect(document.getElementById(input('note').getAttribute('aria-describedby')).textContent).toBe('Bitte überprüfen');
  });

  it('shows the general message when no field matches', async () => {
    const { api } = await filled('gu');
    api.placeOrder.mockRejectedValueOnce(refusal('invalid', { fields: ['nonsense'] }));
    send();
    await failedMessage();
  });

  it.each([
    ['a number sent as text', '7', 'Wabe ist in dieser Menge ausverkauft.'],
    ['a line that is not in the cart', 'gone', 'Ein Artikel ist in dieser Menge ausverkauft.'],
  ])('names the sold out article for %s', async (label, line, text) => {
    const { api, shop } = await filled('gu');
    act(() => shop.cart.add({ id: 7, name: 'Wabe', price: '9.00' }));
    await ready();
    api.placeOrder.mockRejectedValueOnce(refusal('line_unavailable', { line }));
    send();
    await screen.findByText('Ein Artikel ist nicht mehr verfügbar');
    expect(textOf()).toContain(text);
  });

  it('gives no reason of shipping for an unavailable pickup', async () => {
    setup('gu', { priceOptions: { pickupAvailable: false } });
    await ready();
    const card = textOf(radio('pickup').closest('label'));
    expect(card).toContain('Zurzeit nicht möglich');
    expect(card).not.toContain('Zu schwer');
  });
});

describe('fields of the two shops', () => {
  it('clears the time window when the pickup place changes', async () => {
    const { shop } = await filled('gu');
    expect(shop.order.get().values.win).toBe('Samstag 09:00–11:00');
    fill({ loc: 'Le Gruyère' });
    expect(shop.order.get().values.win).toBe('');
  });

  it('asks for the pickup place only with pickup and for the phone only then', async () => {
    const { api } = setup('gu');
    await ready();
    expect(input('loc')).not.toBeNull();
    expect(input('win').disabled).toBe(true);
    expect(input('phone').required).toBe(true);
    expect(input('street')).toBeNull();
    fireEvent.click(radio('shipping'));
    await ready();
    expect(input('loc')).toBeNull();
    expect(input('phone').required).toBe(false);
    expect(input('street')).not.toBeNull();
    expect(input('billing_street')).toBeNull();
    fireEvent.click(radio('invoice'));
    await ready();
    fill({ first_name: 'Anna', last_name: 'Muster', email: 'anna@example.ch', street: 'Rue 1', zip: '1470', city: 'Estavayer' });
    send();
    await waitFor(() => expect(api.placeOrder).toHaveBeenCalled());
    expect(sentOrder(api)).toMatchObject({ payment: 'invoice', billing_address: null, address: { zip: '1470' } });
  });

  it('asks for the billing address with pickup and, when different, with shipping', async () => {
    const { api } = await filled('gs');
    expect(textOf()).toContain('Lieferadresse');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Rechnungsadresse ist gleich' }));
    expect(input('billing_street')).not.toBeNull();
    expect(input('billing_company')).toBeNull();
    fireEvent.click(radio('pickup'));
    await ready();
    expect(textOf()).toContain('Rechnungsadresse');
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(input('phone').required).toBe(true);
    send();
    await waitFor(() => expect(api.placeOrder).toHaveBeenCalled());
    expect(sentOrder(api)).toMatchObject({ address: null, billing_address: { zip: '1470' }, extra: { wa: 'ja' } });
  });

  it('offers no choice for a single payment method', async () => {
    setup('gs');
    await ready();
    expect(radio('online')).toBeNull();
    expect(textOf()).toContain('Bezahlt wird im nächsten Schritt auf der Seite von Stripe.');
  });

  it('completes an order without online payment and empties the cart', async () => {
    const { api, shop, onPlaced } = await filled('gu');
    api.placeOrder.mockResolvedValueOnce({ reference: 'ref-9', url: null });
    fireEvent.click(radio('cash'));
    await ready();
    send();
    await waitFor(() => expect(onPlaced).toHaveBeenCalledWith('ref-9'));
    expect(shop.cart.get().lines).toEqual([]);
    expect(window.sessionStorage.getItem('ucm.shop.test.order')).toBeNull();
  });
});
