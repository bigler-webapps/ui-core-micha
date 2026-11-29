import { privacyTranslations } from '../i18n/privacyTranslations.js';

/** Return true when a choice was submitted, or false when the banner is absent. */
export async function setPrivacyChoice(page, choice = 'all') {
  const key = { all: 'Privacy.ALLOW_ALL', necessary: 'Privacy.NECESSARY_ONLY' }[choice];
  if (!Object.hasOwn({ all: true, necessary: true }, choice)) {
    throw new Error(`Unknown privacy choice: ${choice}`);
  }

  for (const [locale, title] of Object.entries(privacyTranslations['Privacy.CHOICE_TITLE'])) {
    const banner = page.getByRole('region', { name: title, exact: true });
    if (await banner.isVisible()) {
      await banner.getByRole('button', { name: privacyTranslations[key][locale], exact: true }).click();
      await banner.waitFor({ state: 'hidden' });
      return true;
    }
  }
  return false;
}
