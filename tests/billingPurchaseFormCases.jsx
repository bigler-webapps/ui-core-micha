// The two forms of the purchase: a side panel from 600 px, a compact window below (BILL25-01, -04, -05), and the state
// of a request across a change of the width. Run by billingSubscriptionStates.test.jsx, which sets up the environment,
// the translations and the cleanup.
import React, { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SubscriptionPage } from '../src/billing/SubscriptionPage';
import { formatCount } from '../src/billing/format';
import { createSceneApi } from '../dev/billingScenes';
import { mockViewport, purchaseFacts } from './billingTestKit';

const LEGAL = {
  seller: 'Beispiel AG, Basel', termsHref: '/agb', privacyHref: '/datenschutz', cancellationHref: '/widerruf',
};
const FAILURE = 'Zahlung nicht möglich. Bitte erneut versuchen.';
const precedes = (first, second) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
const isWindow = () => Boolean(document.querySelector('.MuiDialog-root'));
const isPanel = () => Boolean(document.querySelector('.MuiDrawer-root'));

// A panel or a window: what a person can press in it.
const paper = () => document.querySelector('.MuiDialog-paper, .MuiDrawer-paper');

async function openTeamPurchase(width, { startCheckout, legal = LEGAL, navigate = vi.fn(), strict = false } = {}) {
  const setWidth = mockViewport(width);
  const api = { ...createSceneApi('aboneu'), ...(startCheckout ? { startCheckout } : {}) };
  const page = <SubscriptionPage api={api} navigate={navigate} legal={legal} />;
  render(strict ? <StrictMode>{page}</StrictMode> : page);
  const plans = await screen.findByRole('region', { name: 'Abo wählen' });
  fireEvent.click(within(plans).getByRole('button', { name: 'Abonnieren: Monatsabo Team' }));
  return { setWidth, dialog: () => screen.getByRole('dialog', { name: 'Monatsabo Team abonnieren?' }) };
}

const PAYMENT = { url: 'https://checkout.stripe.com/c/pay', attempt: { reference: 'attempt-1' } };

export const describePurchaseForms = () => describe('form of the purchase', () => {
  afterEach(() => {
    delete window.matchMedia;
  });

  it.each([
    ['below 600 px as a window', 599, true],
    ['from 600 px as a side panel', 600, false],
  ])('opens %s with the same content in the same order', async (label, width, compact) => {
    const { dialog } = await openTeamPurchase(width);
    const open = dialog();

    expect(isWindow()).toBe(compact);
    expect(isPanel()).toBe(!compact);
    expect(purchaseFacts(open).map(([name]) => name)).toEqual(['Token', 'Plätze', 'Kündigung', 'Verkäuferin']);
    const note = within(open).getByText(/Sie bezahlen auf der Seite des Zahlungsanbieters/);
    const back = within(open).getByRole('button', { name: 'Zurück' });
    const proceed = within(open).getByRole('button', { name: 'Weiter zur Zahlung' });
    const links = within(open).getAllByRole('link').map((link) => link.textContent);
    expect(links).toEqual(['AGB', 'Datenschutz', 'Widerruf']);
    // Facts, then the sentence on the payment page, then the buttons, then the legal links at the very bottom.
    expect(precedes(open.querySelector('dl'), note)).toBe(true);
    expect(precedes(note, back)).toBe(true);
    expect(precedes(back, proceed)).toBe(true);
    expect(precedes(proceed, within(open).getByRole('link', { name: 'AGB' }))).toBe(true);
  });

  it.each([
    ['without any address', { seller: 'Beispiel AG, Basel' }],
    ['with unsafe addresses', { termsHref: 'javascript:alert(1)', privacyHref: ' ', cancellationHref: 'data:text/html,x' }],
  ])('shows no line of links %s', async (label, legal) => {
    for (const width of [599, 600]) {
      const { dialog } = await openTeamPurchase(width, { legal });
      expect(within(dialog()).queryByRole('link')).toBeNull();
      // Only the title and the content: no empty line with its border below them.
      expect(paper().children).toHaveLength(2);
      cleanup();
    }
  });

  it('adds the line of links below the content when there is an address', async () => {
    for (const width of [599, 600]) {
      await openTeamPurchase(width, { legal: { termsHref: '/agb' } });
      expect(paper().children).toHaveLength(3);
      cleanup();
    }
  });

  it('keeps the kit\'s sentence on cancelling and no seller when the app passes blanks', async () => {
    const { dialog } = await openTeamPurchase(599, { legal: { notice: '   ', seller: '  ' } });
    expect(purchaseFacts(dialog())).toEqual([
      ['Token', `${formatCount(1500, 'de-CH')} pro Monat`], ['Plätze', '5, einer davon für Sie'],
      ['Kündigung', 'jederzeit, auf das Ende des Abrechnungsmonats'],
    ]);
  });

  it('cannot be closed while the request runs and keeps only "Zurück" while the browser leaves', async () => {
    let answer;
    const startCheckout = vi.fn(() => new Promise((resolve) => { answer = resolve; }));
    const navigate = vi.fn();
    const { setWidth, dialog } = await openTeamPurchase(600, { startCheckout, navigate });
    const escape = () => fireEvent.keyDown(dialog(), { key: 'Escape' });
    const proceed = () => within(dialog()).getByRole('button', { name: 'Weiter zur Zahlung' });

    fireEvent.click(proceed());
    act(() => setWidth(599));
    expect(isWindow()).toBe(true);
    expect(proceed().disabled).toBe(true);
    expect(within(dialog()).getByRole('button', { name: 'Zurück' }).disabled).toBe(true);
    escape();
    expect(dialog()).toBeTruthy();

    await act(async () => { answer(PAYMENT); });
    expect(navigate).toHaveBeenCalledWith(PAYMENT.url);
    expect(proceed().disabled).toBe(true);
    expect(within(dialog()).getByRole('button', { name: 'Zurück' }).disabled).toBe(false);
    act(() => setWidth(1280));
    expect(proceed().disabled).toBe(true);
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Zurück' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('reports a failed start and follows a successful one under React\'s strict mode', async () => {
    const startCheckout = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue(PAYMENT);
    const navigate = vi.fn();
    const { dialog } = await openTeamPurchase(599, { startCheckout, navigate, strict: true });

    fireEvent.click(within(dialog()).getByRole('button', { name: 'Weiter zur Zahlung' }));
    expect((await within(dialog()).findByRole('alert')).textContent).toBe(FAILURE);
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Weiter zur Zahlung' }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(PAYMENT.url));
  });

  it('shows a failed start above the buttons in both forms and lets the person try again', async () => {
    const startCheckout = vi.fn().mockRejectedValue(new Error('down'));
    const { setWidth, dialog } = await openTeamPurchase(599, { startCheckout });

    fireEvent.click(within(dialog()).getByRole('button', { name: 'Weiter zur Zahlung' }));
    const alert = await within(dialog()).findByRole('alert');
    expect(alert.textContent).toBe(FAILURE);
    expect(precedes(alert, within(dialog()).getByRole('button', { name: 'Zurück' }))).toBe(true);

    act(() => setWidth(1280));
    expect(isPanel()).toBe(true);
    expect(within(dialog()).getByRole('alert').textContent).toBe(FAILURE);
    const proceed = within(dialog()).getByRole('button', { name: 'Weiter zur Zahlung' });
    expect(proceed.disabled).toBe(false);
    fireEvent.click(proceed);
    await waitFor(() => expect(startCheckout).toHaveBeenCalledTimes(2));
  });

  it('keeps a running request, its locked buttons and the answer when the width changes', async () => {
    let fail;
    const startCheckout = vi.fn(() => new Promise((resolve, reject) => { fail = reject; }));
    const { setWidth, dialog } = await openTeamPurchase(599, { startCheckout });

    fireEvent.click(within(dialog()).getByRole('button', { name: 'Weiter zur Zahlung' }));
    expect(within(dialog()).getByRole('button', { name: 'Weiter zur Zahlung' }).disabled).toBe(true);
    expect(within(dialog()).getByRole('button', { name: 'Zurück' }).disabled).toBe(true);

    act(() => setWidth(1280));
    expect(isPanel()).toBe(true);
    expect(isWindow()).toBe(false);
    expect(within(dialog()).getByRole('button', { name: 'Weiter zur Zahlung' }).disabled).toBe(true);
    expect(within(dialog()).getByRole('button', { name: 'Zurück' }).disabled).toBe(true);
    expect(startCheckout).toHaveBeenCalledTimes(1);

    await act(async () => { fail(new Error('down')); });
    expect(within(dialog()).getByRole('alert').textContent).toBe(FAILURE);

    act(() => setWidth(375));
    expect(isWindow()).toBe(true);
    expect(within(dialog()).getByRole('alert').textContent).toBe(FAILURE);
    expect(within(dialog()).getByRole('button', { name: 'Weiter zur Zahlung' }).disabled).toBe(false);
    expect(startCheckout).toHaveBeenCalledTimes(1);
  });
});
