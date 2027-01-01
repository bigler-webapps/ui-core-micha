import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import i18next from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { expect, vi } from 'vitest';

import { createShop } from '../src/entries/shop';
import { createUiCoreTranslations } from '../src/i18n/uiCoreTranslations';

const LOCATIONS = { 'La Broye': ['Freitag 16:00–18:00', 'Samstag 09:00–11:00'], 'Le Gruyère': ['Samstag 13:00–15:00'] };
const pickupOnly = (delivery) => delivery === 'pickup';

/** The two shops the package is made for: different fields, delivery defaults and payment methods. */
export const SHOPS = {
  gu: {
    line: { id: 'honey', name: 'Blütenhonig', variant: '500 g', price: '16.00' },
    payments: ['online', 'invoice', 'cash'],
    form: {
      fields: [
        { name: 'first_name' }, { name: 'last_name' }, { name: 'email' },
        { name: 'phone', required: pickupOnly, missingText: 'Für die Abholung nötig' },
        { name: 'loc', section: 'delivery', type: 'select', label: 'Abholort', show: pickupOnly, options: Object.keys(LOCATIONS) },
        { name: 'win', section: 'delivery', type: 'select', label: 'Zeitfenster', show: pickupOnly, options: (values) => LOCATIONS[values.loc] ?? [] },
        { name: 'date', section: 'delivery', type: 'date', label: 'Wunschdatum', show: pickupOnly, required: false },
        { name: 'street' }, { name: 'zip' }, { name: 'city' },
      ],
      defaultDelivery: 'pickup',
    },
    values: { first_name: 'Anna', last_name: 'Muster', email: 'anna@example.ch', phone: '+41 79 000 00 00', loc: 'La Broye', win: 'Samstag 09:00–11:00' },
  },
  gs: {
    line: { id: 'vase', name: 'Vase PLA', variant: 'Rot', price: '12.50' },
    payments: ['online'],
    form: {
      fields: [
        { name: 'first_name' }, { name: 'last_name' }, { name: 'email' }, { name: 'phone' },
        { name: 'wa', type: 'select', label: 'Ist diese Nummer auf WhatsApp?', options: ['ja', 'nein'] },
        { name: 'company' }, { name: 'street' }, { name: 'zip' }, { name: 'city' },
      ],
      billingAddress: { withPickup: true, whenDifferent: true },
      defaultDelivery: 'shipping',
    },
    values: {
      first_name: 'Anna', last_name: 'Muster', email: 'anna@example.ch', phone: '+41 79 000 00 00', wa: 'ja',
      street: 'Rue du Village 12', zip: '1470', city: 'Estavayer-le-Lac',
    },
  },
};

/** A server answer for a price. The figures are arbitrary on purpose: the pages must not calculate them. */
export function priceAnswer(request, {
  payments = ['online'], vat = null, total = '123.45', shippingAvailable = true, pickupAvailable = true,
} = {}) {
  return {
    lines: request.lines.map((line) => ({ id: line.id, unit_price: '1.00', total: '77.70' })),
    subtotal: '77.70',
    deliveries: [
      { id: 'pickup', price: '0.00', available: pickupAvailable },
      { id: 'shipping', price: '8.00', available: shippingAvailable },
    ],
    payments: payments.map((id) => ({ id, available: true, surcharge: id === 'invoice' ? '2.00' : '0.00' })),
    free_from: '60.00',
    shipping: request.delivery === 'shipping' ? '8.00' : '0.00',
    surcharge: request.payment === 'invoice' ? '2.00' : '0.00',
    total,
    vat,
  };
}

export const STRIPE_URL = 'https://checkout.stripe.com/c/pay/test';

export function makeApi(priceOptions = {}) {
  return {
    getPrice: vi.fn(async (request) => priceAnswer(request, priceOptions)),
    placeOrder: vi.fn(async () => ({ reference: 'ref-1', url: STRIPE_URL })),
    getSummary: vi.fn(),
    getState: vi.fn(async () => ({ status: 'open', url: STRIPE_URL })),
    takeBack: vi.fn(async () => ({ status: 'cancelled' })),
  };
}

export const makeShop = (api = makeApi(), options = {}) => createShop({ id: 'test', api, openUrl: vi.fn(), ...options });

export const refusal = (code, extra = {}) => ({ response: { data: { code, ...extra } } });

const i18n = i18next.createInstance();
const texts = createUiCoreTranslations();
i18n.use(initReactI18next).init({
  lng: 'de',
  resources: { de: { translation: Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, value.de])) } },
  keySeparator: false,
  nsSeparator: false,
  initAsync: false,
  interpolation: { escapeValue: false },
});

export function renderWithTexts(ui) {
  return render(<I18nextProvider i18n={i18n}>{ui}</I18nextProvider>);
}

/** Visible text with ordinary spaces (amounts carry a non-breaking one). */
export const textOf = (element = document.body) => element.textContent.replace(/\s+/g, ' ');

export const input = (name) => document.querySelector(`[name="${name}"]`);
export const radio = (value) => document.querySelector(`input[type="radio"][value="${value}"]`);
export const submitButton = () => document.querySelector('button[type="submit"]');

export const fill = (values) => {
  for (const [name, value] of Object.entries(values)) fireEvent.change(input(name), { target: { value } });
};

export const ready = () => waitFor(() => expect(submitButton().disabled).toBe(false));

/** The browser restores the page as it was left: the way back from the payment page. */
export const restorePage = () => {
  const restored = new Event('pageshow');
  Object.defineProperty(restored, 'persisted', { value: true });
  act(() => { window.dispatchEvent(restored); });
};

export const clearStorages = () => {
  window.localStorage.clear();
  window.sessionStorage.clear();
};
