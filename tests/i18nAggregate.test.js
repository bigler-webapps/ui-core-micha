import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

vi.mock('@mui/icons-material', () => ({
  Archive: () => null,
  Campaign: () => null,
  ExpandLess: () => null,
  ExpandMore: () => null,
  Groups: () => null,
  MoreVert: () => null,
  NotificationsOff: () => null,
  Person: () => null,
  Unarchive: () => null,
}));

import {
  authTranslations as publicAuthTranslations,
  billingTranslations as publicBillingTranslations,
  receiptsTranslations as publicReceiptsTranslations,
  chartsTranslations as publicChartsTranslations,
  chatTranslations as publicChatTranslations,
  messagingTranslations as publicMessagingTranslations,
  notificationsTranslations as publicNotificationsTranslations,
  offlineTranslations as publicOfflineTranslations,
  onboardingTranslations as publicOnboardingTranslations,
  privacyTranslations as publicPrivacyTranslations,
  externalAiTranslations as publicExternalAiTranslations,
  signInAdminTranslations as publicSignInAdminTranslations,
  sectionNavTranslations as publicSectionNavTranslations,
  shopTranslations as publicShopTranslations,
  uiCoreTranslations,
  userMenuTranslations as publicUserMenuTranslations,
} from '../src/index';

const I18N_DIRECTORY = path.resolve('src/i18n');
const REQUIRED_LOCALES = ['de', 'en', 'fr', 'sw'];
const bundleImporters = import.meta.glob('../src/i18n/*.ts');
const PUBLIC_BUNDLES = {
  authTranslations: publicAuthTranslations,
  billingTranslations: publicBillingTranslations,
  receiptsTranslations: publicReceiptsTranslations,
  chartsTranslations: publicChartsTranslations,
  chatTranslations: publicChatTranslations,
  messagingTranslations: publicMessagingTranslations,
  notificationsTranslations: publicNotificationsTranslations,
  offlineTranslations: publicOfflineTranslations,
  onboardingTranslations: publicOnboardingTranslations,
  privacyTranslations: publicPrivacyTranslations,
  externalAiTranslations: publicExternalAiTranslations,
  signInAdminTranslations: publicSignInAdminTranslations,
  sectionNavTranslations: publicSectionNavTranslations,
  shopTranslations: publicShopTranslations,
  userMenuTranslations: publicUserMenuTranslations,
};

function bundleFileNames() {
  return fs.readdirSync(I18N_DIRECTORY, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
    .map((entry) => entry.name)
    .sort();
}

async function loadBundles() {
  return Promise.all(bundleFileNames().map(async (fileName) => {
    const modulePath = `../src/i18n/${fileName}`;
    const importBundle = bundleImporters[modulePath];
    if (!importBundle) {
      throw new Error(`${fileName} was enumerated from src/i18n but has no module importer`);
    }

    const bundleModule = await importBundle();
    const translationExports = Object.entries(bundleModule)
      .filter(([exportName]) => exportName.endsWith('Translations'));

    if (Object.keys(bundleModule).length !== 1 || translationExports.length !== 1) {
      throw new Error(`${fileName} must export exactly one *Translations bundle`);
    }

    const [[exportName, translations]] = translationExports;
    return { exportName, fileName, translations };
  }));
}

const MESSAGING_ROOT = path.resolve('src/messaging');
const PLURAL_SUFFIX = /_(one|other)$/;
const placeholdersOf = (text) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).sort().join(',');

describe('messaging texts in four languages with plural forms', () => {
  const keys = Object.keys(publicMessagingTranslations);
  const pluralBases = [...new Set(keys.filter((key) => PLURAL_SUFFIX.test(key)).map((key) => key.replace(PLURAL_SUFFIX, '')))];

  it('has every plural base with both a singular and a plural form, and never a plain key beside them', () => {
    expect(pluralBases.length).toBeGreaterThan(0);
    for (const base of pluralBases) {
      expect(Object.hasOwn(publicMessagingTranslations, `${base}_one`), `${base}_one`).toBe(true);
      expect(Object.hasOwn(publicMessagingTranslations, `${base}_other`), `${base}_other`).toBe(true);
      expect(Object.hasOwn(publicMessagingTranslations, base), `${base} must not also exist without a suffix`).toBe(false);
    }
  });

  it('uses the same placeholders in de, en, fr and sw for every key', () => {
    for (const [key, value] of Object.entries(publicMessagingTranslations)) {
      const expected = placeholdersOf(value.en);
      for (const locale of REQUIRED_LOCALES) {
        expect(placeholdersOf(value[locale]), `${key}.${locale} placeholders`).toBe(expected);
      }
    }
  });

  it('puts the number into the plural form of every plural key in all four languages', () => {
    for (const base of pluralBases) {
      for (const locale of REQUIRED_LOCALES) {
        expect(publicMessagingTranslations[`${base}_other`][locale], `${base}_other.${locale}`).toContain('{{count}}');
      }
    }
  });

  it('defines every key the messaging code asks for, as a plain key or as plural forms', () => {
    const files = fs.readdirSync(MESSAGING_ROOT).filter((file) => /\.jsx?$/.test(file));
    const used = new Set();
    for (const file of files) {
      const source = fs.readFileSync(path.join(MESSAGING_ROOT, file), 'utf8');
      for (const match of source.matchAll(/'(Messaging[A-Za-z]*\.[A-Z0-9_]+)'/g)) used.add(match[1]);
    }
    expect(used.size).toBeGreaterThan(20);
    const missing = [...used].filter((key) => !Object.hasOwn(publicMessagingTranslations, key)
      && !(Object.hasOwn(publicMessagingTranslations, `${key}_one`) && Object.hasOwn(publicMessagingTranslations, `${key}_other`)));
    expect(missing).toEqual([]);
  });

  it('picks the right singular or plural text per language for a count', async () => {
    const { createInstance } = await import('i18next');
    const translate = async (lng, key, count) => {
      const instance = createInstance();
      await instance.init({
        lng, fallbackLng: false, keySeparator: false, nsSeparator: false, interpolation: { escapeValue: false },
        resources: { [lng]: { translation: Object.fromEntries(Object.entries(publicMessagingTranslations).map(([name, value]) => [name, value[lng]])) } },
      });
      return instance.t(key, { count });
    };
    expect(await translate('en', 'MessagingList.UNREAD', 1)).toBe('1 new message');
    expect(await translate('en', 'MessagingList.UNREAD', 3)).toBe('3 new messages');
    expect(await translate('de', 'MessagingList.UNREAD', 1)).toBe('1 neue Nachricht');
    expect(await translate('de', 'MessagingList.UNREAD', 3)).toBe('3 neue Nachrichten');
    // French counts 0 and 1 as singular.
    expect(await translate('fr', 'MessagingList.UNREAD', 0)).toBe('0 nouveau message');
    expect(await translate('fr', 'MessagingList.UNREAD', 1)).toBe('1 nouveau message');
    expect(await translate('fr', 'MessagingList.UNREAD', 2)).toBe('2 nouveaux messages');
    expect(await translate('sw', 'MessagingList.UNREAD', 1)).toBe('Ujumbe mpya 1');
    expect(await translate('sw', 'MessagingList.UNREAD', 4)).toBe('Jumbe mpya 4');
    expect(await translate('en', 'MessagingAnnouncement.MAIL', 1)).toBe('Also by email to one person');
    expect(await translate('en', 'MessagingAnnouncement.MAIL', 40)).toBe('Also by email to all 40 people');
  });
});

describe('uiCoreTranslations', () => {
  it('contains every directory-enumerated bundle key with its original value', async () => {
    const bundles = await loadBundles();
    const sourceKeys = [];

    for (const { fileName, translations } of bundles) {
      for (const [key, value] of Object.entries(translations)) {
        sourceKeys.push(key);
        expect(
          Object.hasOwn(uiCoreTranslations, key),
          `${key} from ${fileName} is missing from the public aggregate`,
        ).toBe(true);
        expect(uiCoreTranslations[key]).toEqual(value);
      }
    }

    expect(Object.keys(uiCoreTranslations).sort()).toEqual(sourceKeys.sort());
  });

  it('does not allow duplicate keys across source bundles', async () => {
    const owners = new Map();
    const collisions = [];

    for (const { fileName, translations } of await loadBundles()) {
      for (const key of Object.keys(translations)) {
        if (owners.has(key)) {
          collisions.push(`${key}: ${owners.get(key)} and ${fileName}`);
        } else {
          owners.set(key, fileName);
        }
      }
    }

    expect(collisions, `Translation key collisions:\n${collisions.join('\n')}`).toEqual([]);
  });

  it('preserves at least the required locale shape for every aggregate value', () => {
    for (const [key, value] of Object.entries(uiCoreTranslations)) {
      for (const locale of REQUIRED_LOCALES) {
        expect(typeof value[locale], `${key}.${locale} must be a string`).toBe('string');
        expect(value[locale].trim(), `${key}.${locale} must not be empty`).not.toBe('');
      }
    }
  });

  it('keeps every per-feature bundle available unchanged from the package root', async () => {
    for (const { exportName, translations } of await loadBundles()) {
      expect(PUBLIC_BUNDLES[exportName], `${exportName} must remain a public export`)
        .toBe(translations);
    }
  });
});
