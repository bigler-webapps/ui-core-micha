import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { shopTranslations } from '../src/i18n/shopTranslations';

const LOCALES = ['de', 'de_informal', 'en', 'fr', 'sw'];
const SHOP = path.resolve('src/shop');
const source = fs.readdirSync(SHOP).map((file) => fs.readFileSync(path.join(SHOP, file), 'utf8')).join('\n');
const placeholders = (text) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map(([, name]) => name).sort().join(',');

describe('shop texts', () => {
  it('has every text in all languages with the same placeholders', () => {
    for (const [key, value] of Object.entries(shopTranslations)) {
      expect(Object.keys(value).sort(), key).toEqual([...LOCALES].sort());
      for (const locale of LOCALES) {
        expect(value[locale].trim(), `${key}.${locale}`).not.toBe('');
        expect(placeholders(value[locale]), `${key}.${locale}`).toBe(placeholders(value.en));
      }
    }
  });

  it('defines every key the shop code asks for', () => {
    const literal = [...source.matchAll(/'(Shop\.[A-Za-z0-9_]+)'/g)].map(([, key]) => key);
    const names = ['first_name', 'last_name', 'email', 'phone', 'company', 'street', 'zip', 'city'];
    const built = [
      ...names.flatMap((name) => [`Shop.FIELD_${name}`, `Shop.ERR_${name}`]),
      ...['online', 'invoice', 'cash'].flatMap((id) => [`Shop.PAY_${id}`, `Shop.DESC_${id}`]),
      ...['paid', 'pending', 'open', 'invoice', 'cash'].map((id) => `Shop.STATUS_${id}`),
      ...['PAID_TEXT', 'CASH_TEXT', 'INVOICE_PICKUP', 'INVOICE_SHIPPING', 'RECEIVED_TEXT']
        .flatMap((name) => [`Shop.${name}`, `Shop.${name}_EMAIL`]),
    ];
    expect(literal.length).toBeGreaterThan(40);
    expect([...literal, ...built].filter((key) => !Object.hasOwn(shopTranslations, key))).toEqual([]);
  });

  it('mentions VAT in the one line for it and nowhere else', () => {
    const mentioning = Object.entries(shopTranslations)
      .filter(([, value]) => LOCALES.some((locale) => /MWST|MWSt|\bVAT\b|TVA/.test(value[locale])))
      .map(([key]) => key);
    expect(mentioning).toEqual(['Shop.VAT']);
  });

  it('addresses the reader informally in the informal German texts', () => {
    const formal = Object.entries(shopTranslations)
      .filter(([, value]) => /\b(Ihr|Ihre|Ihren|Ihrem)\b|\b(können|müssen|bezahlen|versuchen|Prüfen|Wählen|Passen) Sie\b/.test(value.de_informal))
      .map(([key]) => key);
    expect(formal).toEqual([]);
  });
});
