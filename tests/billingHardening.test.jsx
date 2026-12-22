// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, values) => (values ? `${key} ${Object.values(values).join(' ')}` : key),
    i18n: { language: 'en' },
  }),
}));

import { TokenBalanceBadge } from '../src/billing/TokenBalanceBadge';
import { TokenCostPreview } from '../src/billing/TokenCostPreview';
import { isTrustedPaymentUrl } from '../src/billing/safeUrl';

afterEach(cleanup);

describe('payment link check', () => {
  it.each([
    ['https://checkout.stripe.com/c/pay/abc', true],
    ['https://billing.stripe.com/p/session/x', true],
    ['HTTPS://Checkout.Stripe.com/x', true],
    ['http://checkout.stripe.com/x', false],
    ['javascript:alert(1)', false],
    ['data:text/html,<b>x</b>', false],
    ['https://attacker.example/phishing', false],
    ['https://checkout.stripe.com.attacker.example/x', false],
    ['https://evilstripe.com/x', false],
    ['https://stripe.com/x', false],
    ['https://user:secret@checkout.stripe.com/x', false],
    ['//checkout.stripe.com/x', false],
    ['', false],
    [undefined, false],
    [{ href: 'https://checkout.stripe.com/x' }, false],
  ])('%s -> %s', (value, trusted) => {
    expect(isTrustedPaymentUrl(value)).toBe(trusted);
  });

  it('lets an app replace the allowed hosts', () => {
    expect(isTrustedPaymentUrl('https://pay.example.test/x', ['pay.example.test'])).toBe(true);
    expect(isTrustedPaymentUrl('https://checkout.stripe.com/x', ['pay.example.test'])).toBe(false);
    expect(isTrustedPaymentUrl('https://a.pay.example.test/x', ['*.pay.example.test'])).toBe(true);
  });
});

describe('token numbers', () => {
  it('shows no badge for a negative or fractional balance', () => {
    const { container } = render(<><TokenBalanceBadge balance={-5} /><TokenBalanceBadge balance={2.5} /></>);
    expect(container.textContent).toBe('');
  });

  it('shows no cost preview for a negative or fractional alternative', () => {
    const { container } = render(<>
      <TokenCostPreview cost={3} balance={10} alternatives={[{ label: 'with translation', cost: -2 }]} />
      <TokenCostPreview cost={3} balance={10} alternatives={[{ label: 'with translation', cost: 2.5 }]} />
    </>);
    expect(container.textContent).toBe('');
  });

  it('shows no cost preview for a negative or fractional number', () => {
    const { container } = render(<><TokenCostPreview cost={-1} balance={10} /><TokenCostPreview cost={3} balance={-10} /><TokenCostPreview cost={2.5} balance={10} /></>);
    expect(container.textContent).toBe('');
  });
});
