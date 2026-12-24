// The apps are Swiss: German and French show numbers and dates the way Switzerland writes them (1'140, 2.5, CHF 39.00).
const SWISS = { de: 'de-CH', fr: 'fr-CH' };

/**
 * The Intl locale of a screen language. The kit's own codes (for example de_informal) are not valid Intl locales;
 * their base language counts. Other languages keep their own format.
 */
export function intlLocale(language) {
  if (typeof language !== 'string' || !language) return undefined;
  const code = language.split('_')[0];
  return SWISS[code.split('-')[0]] || code || undefined;
}
