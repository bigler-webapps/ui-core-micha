// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { SubscriptionPage } from '../src/billing/SubscriptionPage';
import { TokenPricesSection } from '../src/billing/subscription/TokenPricesSection';
import { makeApi, meFixture, personalSubscriptionMe } from './billingTestKit';

vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock);
afterEach(cleanup);

function setup(me, props = {}) {
  const api = makeApi({
    getMe: vi.fn().mockResolvedValue(me),
    getTeam: vi.fn().mockResolvedValue({ team: null, invitations: [] }),
  });
  render(<SubscriptionPage api={api} navigate={vi.fn()} {...props} />);
}

const content = (element) => element.textContent.replace(/\s+/g, ' ');
const findRegion = (name) => screen.findByRole('region', { name });

// Minor units; the team product has no EUR price.
const PRICES = {
  'personal-monthly': { chf: 1000, usd: 1150, eur: 850 },
  'team-monthly': { chf: 3900, usd: 4850 },
  'tokens-500': { chf: 850, usd: 1005, eur: 805 },
};
const pricedMe = () => {
  const answer = meFixture();
  return {
    ...answer,
    catalogue: answer.catalogue.filter((row) => PRICES[row.id]).map((row) => ({ ...row, prices: PRICES[row.id] })),
  };
};

describe('offer prices', () => {
  it.each([
    ['chf', ['CHF 10.00 / Monat', 'CHF 39.00 / Monat'], 'CHF 8.50'],
    ['usd', ['USD 11.50 / Monat', 'USD 48.50 / Monat'], 'USD 10.05'],
    ['eur', ['EUR 8.50 / Monat'], 'EUR 8.05'],
  ])('reads the %s minor units as amounts in the offers and the purchase dialog', async (currency, monthly, once) => {
    setup(pricedMe(), { defaultCurrency: currency });
    await findRegion('Abo wählen');
    // Subscriptions and packages stand in two sections.
    const offers = () => ['Abo wählen', 'Token kaufen'].map((name) => screen.getByRole('region', { name }));
    const offerButtons = () => offers().flatMap((section) => within(section)
      .getAllByRole('button', { name: /^(Abonnieren|Kaufen):/ }));
    const expected = [...monthly, once];
    expect(offerButtons()).toHaveLength(expected.length);

    expected.forEach((price, index) => {
      expect(offers().map(content).join(' ')).toContain(price);
      fireEvent.click(offerButtons()[index]);
      const dialog = screen.getByRole('dialog');
      // An offer names the period after a slash, the purchase dialog in words beside the amount.
      const [amount, period] = price.split(' / ');
      expect(within(dialog).getByText(amount)).toBeTruthy();
      expect(Boolean(within(dialog).queryByText('pro Monat'))).toBe(Boolean(period));
      fireEvent.click(within(dialog).getByRole('button', { name: 'Zurück' }));
    });
  });

  it('shows the paid amount of a purchase next to the catalogue price', async () => {
    const answer = personalSubscriptionMe();
    const purchases = [{ ...answer.purchases[0], currency: 'chf', amount_minor: 750 }];
    setup({ ...answer, purchases });

    expect(content(await findRegion('Abo'))).toContain('PreisCHF 7.50 / Monat');
    // Of the catalogue only the other subscription is still named while one runs.
    expect(content(await findRegion('Anderes Abo'))).toContain('CHF 39.00 / Monat');
  });
});

describe('model names in the token prices', () => {
  const rate = { tokens_per_million_input: 100, tokens_per_million_output: 500 };
  const me = { price_card: { 'claude-opus-5-5': rate, 'claude-sonnet-5-5': rate, 'gpt-6.1-terra': rate } };

  it('reads model ids as product names and prefers the label of the app', () => {
    const { rerender } = render(<TokenPricesSection me={me} />);
    for (const name of ['Claude Opus 5.5', 'Claude Sonnet 5.5', 'GPT 6.1 Terra']) {
      expect(screen.getByText(name)).toBeTruthy();
    }

    rerender(<TokenPricesSection me={me} labels={{ 'claude-opus-5-5': 'Assistent' }} />);
    expect(screen.getByText('Assistent')).toBeTruthy();
    expect(screen.queryByText('Claude Opus 5.5')).toBeNull();
  });

  it('keeps a date apart from the version and leaves other keys as words', () => {
    render(<TokenPricesSection me={{ price_card: { 'claude-sonnet-4-20250514': rate, 'text-standard': rate } }} />);
    expect(screen.getByText('Claude Sonnet 4 20250514')).toBeTruthy();
    expect(screen.getByText('Text standard')).toBeTruthy();
  });
});
