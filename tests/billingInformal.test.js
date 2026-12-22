import { describe, expect, it } from 'vitest';
import { billingTranslations } from '../src/i18n/billingTranslations';
import { createUiCoreTranslations } from '../src/i18n/uiCoreTranslations';

const placeholderNames = (text) => [...text.matchAll(/{{\s*([^{}]+?)\s*}}/g)].map((match) => match[1]).sort();

describe('billing informal German translations', () => {
  it('provides non-empty informal German with matching placeholders for every billing key', () => {
    for (const [key, value] of Object.entries(billingTranslations)) {
      expect(value.de_informal, `${key}.de_informal`).toEqual(expect.any(String));
      expect(value.de_informal.trim(), `${key}.de_informal`).not.toBe('');
      expect(placeholderNames(value.de_informal), `${key} placeholders`).toEqual(placeholderNames(value.de));
      expect(value.de_informal, `${key} formal address`).not.toMatch(/\b(?:Sie|Ihr|Ihre|Ihren|Ihnen)\b/);
      expect(value.de, `${key}.de`).not.toContain('Sitz');
      expect(value.de_informal, `${key}.de_informal`).not.toContain('Sitz');
    }
  });

  it('uses the settled Platz wording and exposes the group selector label in all five locales', () => {
    expect(billingTranslations['Billing.TEAM_FULL'].de).toBe('Alle Plätze belegt');
    expect(billingTranslations['Billing.INVITE_ERR_FULL'].de).toBe('Annehmen nicht möglich: alle Plätze im Team sind belegt');
    expect(billingTranslations['Billing.GROUP_FOR']).toEqual({
      de: 'Gruppe für {{name}}', de_informal: 'Gruppe für {{name}}', en: 'Group for {{name}}',
      fr: 'Groupe de {{name}}', sw: 'Kikundi cha {{name}}',
    });
  });

  it('changes every formal address to informal German and resolves the aggregate variant', () => {
    const withFormalAddress = Object.entries(billingTranslations)
      .filter(([, value]) => /\b(?:Sie|Ihr|Ihre|Ihren|Ihnen)\b/.test(value.de));
    expect(withFormalAddress.length).toBeGreaterThan(0);
    for (const [key, value] of withFormalAddress) expect(value.de_informal, key).not.toBe(value.de);

    const informal = createUiCoreTranslations({ germanVariant: 'informal' });
    const formal = createUiCoreTranslations();
    for (const key of ['Billing.CHECKOUT_CONFIRMED', 'Billing.SUB_ERR_ALREADY', 'Billing.OP_PLAN']) {
      expect(informal[key].de).toBe(billingTranslations[key].de_informal);
      expect(formal[key].de).toBe(billingTranslations[key].de);
    }
  });
});
