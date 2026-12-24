import { describe, expect, it } from 'vitest';
import { billingTranslations } from '../src/i18n/billingTranslations';

const LOCALES = ['de', 'en', 'fr', 'sw'];

describe('billingTranslations', () => {
  it('has non-empty copy and matching interpolation placeholders in all locales', () => {
    for (const [key, value] of Object.entries(billingTranslations)) {
      const placeholders = [...value.de.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).sort();
      for (const locale of LOCALES) {
        expect(typeof value[locale], `${key}.${locale}`).toBe('string');
        expect(value[locale].trim(), `${key}.${locale}`).not.toBe('');
        expect([...value[locale].matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).sort(), `${key}.${locale}`).toEqual(placeholders);
      }
    }
  });

  // Second person singular: pronouns, possessives and the imperatives that the page used before.
  const TU_FORM = /(^|[^\p{L}])(tu|te|toi|ton|ta|tes|rends|invite|recharge|choisis|essaie|vérifie|peux|veux|es|prends|sois|clique)([^\p{L}]|$)|(^|[^\p{L}])(t['’]|n['’]as([^\p{L}]|$))/iu;

  it('names the shared balance the same way everywhere, never a team pool', () => {
    for (const [key, value] of Object.entries(billingTranslations)) {
      expect(Object.values(value).join(' '), key).not.toMatch(/team ?-?pool|réserve d’équipe|akiba ya timu/i);
    }
    for (const key of ['TEAM_POOL', 'PAYING_SOURCE_TEAM_POOL', 'PROJECT_BALANCE_POOL']) {
      expect(billingTranslations[`Billing.${key}`], key).toEqual(billingTranslations['Billing.BALANCE_SHARED']);
    }
  });

  it('addresses the person with "vous" in every French text', () => {
    for (const [key, value] of Object.entries(billingTranslations)) {
      expect(value.fr, `${key}.fr`).not.toMatch(TU_FORM);
    }
    expect(billingTranslations['Billing.ACCESS_PANEL'].fr).toBe('Votre accès et votre solde');
    expect(billingTranslations['Billing.SEATS_SELF'].fr).toBe('Vous');
    expect(billingTranslations['Billing.BALANCE_OWN_MEMBER'].fr).toBe('Comptent dans vos propres projets et quand le solde commun ne suffit pas.');
    expect(billingTranslations['Billing.SEAT_PEOPLE_NOTE'].fr).toBe('Invitez d’abord les nouvelles personnes dans un projet.');
    expect(billingTranslations['Billing.INVITE_ERR_RELOAD'].fr).toBe('La page n’a pas pu être actualisée. Rechargez-la.');
  });
});
