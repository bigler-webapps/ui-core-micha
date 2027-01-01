import { externalAiTranslations } from './externalAiTranslations';
import { signInAdminTranslations } from './signInAdminTranslations';
import { authTranslations } from './authTranslations';
import { billingTranslations } from './billingTranslations';
import { chartsTranslations } from './chartsTranslations';
import { chatTranslations } from './chatTranslations';
import { messagingTranslations } from './messagingTranslations';
import { notificationsTranslations } from './notificationsTranslations';
import { receiptsTranslations } from './receiptsTranslations';
import { offlineTranslations } from './offlineTranslations';
import { onboardingTranslations } from './onboardingTranslations';
import { privacyTranslations } from './privacyTranslations';
import { sectionNavTranslations } from './sectionNavTranslations';
import { shopTranslations } from './shopTranslations';
import { userMenuTranslations } from './userMenuTranslations';

export const uiCoreTranslations = {
  ...authTranslations,
  ...signInAdminTranslations,
  ...billingTranslations,
  ...chartsTranslations,
  ...chatTranslations,
  ...externalAiTranslations,
  ...messagingTranslations,
  ...notificationsTranslations,
  ...offlineTranslations,
  ...receiptsTranslations,
  ...onboardingTranslations,
  ...privacyTranslations,
  ...sectionNavTranslations,
  ...shopTranslations,
  ...userMenuTranslations,
};

export function createUiCoreTranslations({ germanVariant = 'formal' } = {}) {
  return Object.fromEntries(
    Object.entries(uiCoreTranslations).map(([key, value]) => {
      const { de_informal, ...rest } = value;
      if (germanVariant === 'informal' && de_informal) return [key, { ...rest, de: de_informal }];
      return [key, rest];
    }),
  );
}
