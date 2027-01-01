import { describe, expect, it } from 'vitest';

import { authTranslations } from '../src/i18n/authTranslations';
import { externalAiTranslations } from '../src/i18n/externalAiTranslations';
import { privacyTranslations } from '../src/i18n/privacyTranslations';
import { signInTexts } from '../src/i18n/auth/signInTexts';
import { userMenuTranslations } from '../src/i18n/userMenuTranslations';

const FORMAL_GERMAN = /\b(Sie|Ihr|Ihre|Ihrem|Ihren|Ihrer|Ihres|Ihnen)\b/;
const FORMAL_FRENCH = /\b(vous|votre|vos|veuillez)\b/i;

const signInAndAccountTexts = Object.entries({
  ...authTranslations,
  ...externalAiTranslations,
  ...privacyTranslations,
  ...userMenuTranslations,
});

describe('form of address in the sign-in and account texts', () => {
  it('says du in German, in every variant', () => {
    const formal = signInAndAccountTexts.filter(([, value]) => (
      FORMAL_GERMAN.test(value.de) || FORMAL_GERMAN.test(value.de_informal ?? '')
    ));
    expect(formal.map(([key]) => key)).toEqual([]);
  });

  it('says tu in French', () => {
    const formal = signInAndAccountTexts.filter(([, value]) => FORMAL_FRENCH.test(value.fr ?? ''));
    expect(formal.map(([key]) => key)).toEqual([]);
  });

  it('has every new sign-in key in German, English, French and Swahili', () => {
    const accountKeys = ['MyAccount.PASSWORD_SAVED', 'MyAccount.PASSWORD_NONE', 'MyAccount.PASSWORD_GOOGLE_ONLY'];
    const added = [
      ...Object.entries(signInTexts),
      ...accountKeys.map((key) => [key, authTranslations[key]]),
    ];
    for (const [key, value] of added) {
      expect(authTranslations[key], key).toBe(value);
      for (const language of ['de', 'en', 'fr', 'sw']) {
        expect(value?.[language]?.trim(), `${key}.${language}`).toBeTruthy();
      }
    }
  });

  it('names no provider in the text for an account without a password', () => {
    for (const language of ['de', 'en', 'fr', 'sw']) {
      expect(authTranslations['MyAccount.PASSWORD_GOOGLE_ONLY'][language], language).not.toMatch(/Google/i);
    }
  });

  // The two tests at the top read them for du and tu.
  it('has the texts of account deletion in German, English, French and Swahili', () => {
    const added = Object.entries(authTranslations).filter(([key]) => (
      /^(MyAccount\.(DELETE_|ROW_DELETE|PROFILE_ROW)|Auth\.ACCOUNT_(DELET|ALREADY_DELETED))/.test(key)
    ));
    expect(added.length).toBeGreaterThanOrEqual(55);
    for (const [key, value] of added) {
      for (const language of ['de', 'en', 'fr', 'sw']) {
        expect(value[language]?.trim(), `${key}.${language}`).toBeTruthy();
      }
    }
  });

  it('has the refusals on the own account in German, English, French and Swahili', () => {
    for (const key of ['Auth.OWN_ACCOUNT_DEACTIVATION', 'Auth.OWN_RECOVERY_REQUEST']) {
      for (const language of ['de', 'en', 'fr', 'sw']) {
        expect(authTranslations[key]?.[language]?.trim(), `${key}.${language}`).toBeTruthy();
      }
    }
  });

  // The two tests at the top read them for du and tu.
  it('has the texts of the dialog "confirm it is you" and of an already decided request in four languages', () => {
    const keys = [
      ...Object.keys(authTranslations).filter((key) => key.startsWith('Auth.REAUTH_')),
      'Auth.RECOVERY_REQUEST_ALREADY_DECIDED',
    ];
    expect(keys.length).toBeGreaterThanOrEqual(24);
    for (const key of keys) {
      for (const language of ['de', 'en', 'fr', 'sw']) {
        expect(authTranslations[key]?.[language]?.trim(), `${key}.${language}`).toBeTruthy();
      }
    }
    expect(authTranslations['Auth.REAUTH_TITLE'].de).toBe('Bestätige, dass du es bist');
    // The code and the address are filled in where the sentence needs them.
    for (const key of ['Auth.REAUTH_MAIL_HINT', 'Auth.REAUTH_CODE_SENT']) {
      for (const language of ['de', 'en', 'fr', 'sw']) {
        expect(authTranslations[key][language], `${key}.${language}`).toContain('{{email}}');
      }
    }
  });

  it('has a text for each reason the server gives', () => {
    for (const key of [
      'Auth.SELF_SIGNUP_DISABLED',
      'Auth.EMAIL_DOMAIN_NOT_ALLOWED',
      'Auth.SIGNUP_QR_EXPIRED',
      'Auth.SIGNUP_QR_INVALID',
    ]) {
      expect(authTranslations[key]?.de, key).toBeTruthy();
    }
  });
});
