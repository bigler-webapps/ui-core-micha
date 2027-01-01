// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CartButton, CartDrawer } from '../src/entries/shop';
import { SHOPS, clearStorages, makeApi, makeShop, renderWithTexts, textOf } from './shopFixtures';

afterEach(() => {
  cleanup();
  clearStorages();
});

const HONEY = SHOPS.gu.line;
const renderCart = (shop, props = {}) => renderWithTexts(
  <>
    <CartButton shop={shop} />
    <CartDrawer shop={shop} {...props} />
  </>,
);
const cartButton = () => document.querySelector('[aria-haspopup="dialog"]');
const button = (name) => screen.getByRole('button', { name });

describe('cart', () => {
  it('survives a reload and stores nothing personal', () => {
    const shop = makeShop();
    shop.add(HONEY, 2);
    const reloaded = makeShop();
    expect(reloaded.cart.get().lines).toEqual([{ ...HONEY, quantity: 2 }]);
    expect(reloaded.cart.get().open).toBe(false);
    expect(Object.keys(JSON.parse(window.localStorage.getItem('ucm.shop.test.cart'))).sort())
      .toEqual(['lastOrder', 'lines', 'settled']);
  });

  it('keeps each line within the limit the app sets', () => {
    const shop = makeShop(makeApi(), { maxQuantity: 10 });
    shop.add(HONEY, 50);
    shop.add({ ...HONEY, id: 'other', max: 3 }, 2);
    shop.add({ ...HONEY, id: 'other', max: 3 }, 2);
    expect(shop.cart.get().lines.map((line) => line.quantity)).toEqual([10, 3]);
  });

  it('shows the number of articles in the button and the server amounts in the drawer', async () => {
    const shop = makeShop();
    renderCart(shop);
    act(() => shop.add(HONEY, 3));
    expect(cartButton().getAttribute('aria-label')).toBe('Warenkorb, 3 Artikel');
    const dialog = screen.getByRole('dialog', { name: 'Ihr Warenkorb' });
    await waitFor(() => expect(textOf(dialog)).toContain('CHF 77.70'));
    expect(textOf(dialog)).toContain('Blütenhonig');
    expect(textOf(dialog)).toContain('500 g');
    expect(textOf(dialog)).toContain('Versand CHF 8.00, ab CHF 60.00 gratis.');
    expect(textOf(dialog)).not.toMatch(/MWST/);
  });

  it('changes quantities, keeps the focus in reach and removes lines', () => {
    const onBrowse = vi.fn();
    const shop = makeShop();
    renderCart(shop, { onBrowse });
    act(() => shop.add({ ...HONEY, max: 2 }, 1));
    expect(button('Blütenhonig, 500 g: weniger').disabled).toBe(true);
    const more = button('Blütenhonig, 500 g: mehr');
    more.focus();
    fireEvent.click(more);
    expect(shop.cart.get().lines[0].quantity).toBe(2);
    expect(more.disabled).toBe(true);
    expect(document.activeElement).toBe(button('Blütenhonig, 500 g: weniger'));

    fireEvent.click(button('Blütenhonig, 500 g entfernen'));
    const dialog = screen.getByRole('dialog');
    expect(textOf(dialog)).toContain('Ihr Warenkorb ist noch leer.');
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Schliessen' }));
    fireEvent.click(button('Zu den Produkten'));
    expect(onBrowse).toHaveBeenCalledTimes(1);
    expect(shop.cart.get().open).toBe(false);
  });

  it('takes the focus into the drawer and gives it back on Escape', async () => {
    const shop = makeShop();
    shop.cart.add(HONEY);
    renderCart(shop);
    const opener = cartButton();
    opener.focus();
    fireEvent.click(opener);
    const dialog = screen.getByRole('dialog');
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it('leads to the order form from the drawer', () => {
    const onCheckout = vi.fn();
    const shop = makeShop();
    renderCart(shop, { onCheckout });
    act(() => shop.add(HONEY));
    fireEvent.click(button('Zur Kasse'));
    expect(onCheckout).toHaveBeenCalledTimes(1);
    expect(shop.cart.get().open).toBe(false);
  });

  it('removes only the paid quantities', () => {
    const shop = makeShop();
    shop.cart.add(HONEY, 2);
    shop.cart.rememberOrder('ref-1', [{ id: HONEY.id, quantity: 2 }]);
    shop.cart.add(HONEY, 1);
    shop.cart.add({ ...HONEY, id: 'wax' }, 3);
    shop.settle('ref-1');
    expect(shop.cart.get().lines.map(({ id, quantity }) => [id, quantity])).toEqual([[HONEY.id, 1], ['wax', 3]]);
  });

  it('takes a paid order from the cart once, also in another tab, without keeping its reference', () => {
    const ordered = [{ id: HONEY.id, quantity: 1 }];
    const shop = makeShop();
    shop.cart.add(HONEY, 3);
    shop.cart.rememberOrder('ref-secret-77', ordered);
    shop.settle('ref-secret-77');
    expect(window.localStorage.getItem('ucm.shop.test.cart')).not.toContain('ref-secret-77');

    const other = makeShop();
    other.cart.rememberOrder('ref-secret-77', ordered);
    other.settle('ref-secret-77');
    expect(other.cart.get().lines[0].quantity).toBe(2);
  });

  it('says that the amounts could not be loaded and loads them again', async () => {
    const api = makeApi();
    api.getPrice.mockRejectedValueOnce(new Error('network'));
    const shop = makeShop(api);
    renderCart(shop);
    act(() => shop.add(HONEY));
    await screen.findByText('Die Beträge konnten nicht geladen werden');
    fireEvent.click(button('Nochmals versuchen'));
    await waitFor(() => expect(textOf(screen.getByRole('dialog'))).toContain('CHF 77.70'));
    expect(screen.queryByText('Die Beträge konnten nicht geladen werden')).toBeNull();
  });

  it.each([
    ['paid', 0, null],
    ['open', 2, 'ref-1'],
    ['expired', 2, null],
  ])('asks for the last order once on the next visit: %s leaves %i articles', async (status, left, remembered) => {
    const before = makeShop();
    before.cart.add(HONEY, 2);
    before.cart.rememberOrder('ref-1', [{ id: HONEY.id, quantity: 2 }]);

    const api = makeApi();
    api.getState.mockResolvedValue({ status });
    const shop = makeShop(api);
    renderCart(shop);
    await waitFor(() => expect(api.getState).toHaveBeenCalledWith('ref-1'));
    await act(async () => {});
    expect(cartButton().getAttribute('aria-label')).toBe(`Warenkorb, ${left} Artikel`);
    expect(api.getState).toHaveBeenCalledTimes(1);
    expect(shop.cart.get().lastOrder?.reference ?? null).toBe(remembered);
  });

  it('refuses a shop without the functions of the app', () => {
    expect(() => makeShop({ getPrice: () => {} })).toThrow(TypeError);
  });
});
