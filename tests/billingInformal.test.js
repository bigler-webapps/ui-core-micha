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

  it('words when own tokens pay, the note before buying tokens and the link "Widerruf" in German', () => {
    const own = billingTranslations['Billing.BALANCE_OWN_MEMBER'];
    expect(own.de).toBe('Zählen in Ihren eigenen Projekten und wenn das gemeinsame Guthaben nicht reicht.');
    expect(own.de_informal).toBe('Zählen in deinen eigenen Projekten und wenn das gemeinsame Guthaben nicht reicht.');
    const payer = billingTranslations['Billing.BALANCE_OWN_PAYER'];
    for (const text of [payer.de, payer.de_informal]) {
      expect(text).toBe('Zählen, wenn das gemeinsame Guthaben nicht reicht, und in Projekten anderer.');
    }
    const note = billingTranslations['Billing.TOKENS_NEED_ANY'];
    for (const text of [note.de, note.de_informal]) {
      expect(text).toBe('Token allein geben keinen Zugang. Dafür braucht es die Testphase, ein Abo oder einen Platz.');
    }
    const link = billingTranslations['Billing.LEGAL_CANCELLATION'];
    expect([link.de, link.de_informal]).toEqual(['Widerruf', 'Widerruf']);
  });

  it('words the failed renewal in both German forms, naming no date when it ends at once', () => {
    const hint = billingTranslations['Billing.PAYMENT_HINT'];
    expect([hint.de, hint.de_informal]).toEqual(['Die Zahlungsmethode verwalten Sie bei', 'Die Zahlungsmethode verwaltest du bei']);
    expect(billingTranslations['Billing.STATUS_PAYMENT_FAILED'].de).toBe('Zahlung fehlgeschlagen');
    for (const key of ['SUB_CANCEL_BODY_NOW', 'SUB_NOW_SOLO', 'SUB_NOW_TEAM']) {
      const value = billingTranslations[`Billing.${key}`];
      for (const text of [value.de, value.de_informal]) expect(text, key).not.toMatch(/Danach|\{\{date\}\}/);
    }
    expect(billingTranslations['Billing.SUB_NOW_SOLO'].de_informal).toContain('Deine Projekte');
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
