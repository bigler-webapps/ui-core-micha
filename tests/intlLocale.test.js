import { describe, expect, it } from 'vitest';
import { formatCount, formatDate, formatHours, formatMoney } from '../src/billing/format';
import { formatReceiptAmount, formatReceiptDate } from '../src/receipts/format';
import { intlLocale } from '../src/utils/intlLocale';

// Intl separates groups with a straight or a typographic apostrophe, depending on its data.
const APOSTROPHE = "['\u2019]";

describe('intlLocale', () => {
  it.each([
    ['de', 'de-CH'], ['de_informal', 'de-CH'], ['de-DE', 'de-CH'], ['de-CH', 'de-CH'],
    ['fr', 'fr-CH'], ['fr-FR', 'fr-CH'],
    ['en', 'en'], ['en-US', 'en-US'], ['sw', 'sw'],
    ['', undefined], ['_x', undefined], [undefined, undefined], [null, undefined],
  ])('maps %s to %s', (language, locale) => {
    expect(intlLocale(language)).toBe(locale);
  });

  it.each(['de', 'de_informal'])('writes numbers of the billing pages the Swiss way in %s', (language) => {
    expect(formatCount(1140, language)).toMatch(new RegExp(`^1${APOSTROPHE}140$`));
    expect(formatHours(2.5, language)).toBe('2.5');
    expect(formatMoney(39, 'chf', language)).toMatch(/^CHF\s39\.00$/);
    expect(formatDate('2026-12-24T00:00:00Z', language)).toBe('24. Dezember 2026');
    expect(formatReceiptAmount('1234.50', 'CHF', language)).toMatch(new RegExp(`^CHF\\s1${APOSTROPHE}234\\.50$`));
  });

  it('writes counts, amounts and receipt dates the Swiss way in French', () => {
    expect(formatCount(1140, 'fr')).toMatch(new RegExp(`^1${APOSTROPHE}140$`));
    expect(formatMoney(39, 'chf', 'fr')).toMatch(/^39\.00\sCHF$/);
    expect(formatReceiptDate('2026-10-14', 'fr')).toBe('14.10.2026');
  });

  it('keeps the English format', () => {
    expect(formatCount(1140, 'en')).toBe('1,140');
    expect(formatReceiptDate('2026-10-14', 'en')).toBe('10/14/2026');
  });
});
