// The kit's own language codes (for example de_informal) are not valid Intl locales; use the base language.
export function intlLocale(language) {
  return typeof language === 'string' && language ? language.split('_')[0] : undefined;
}

/** A price in major units (9 is CHF 9.00) with two fraction digits and the currency code, never a symbol. */
export function formatMoney(value, currency, language) {
  if (!Number.isFinite(value) || !/^[a-z]{3}$/i.test(currency)) return '';
  return new Intl.NumberFormat(intlLocale(language), {
    style: 'currency', currency: currency.toUpperCase(), currencyDisplay: 'code',
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(value);
}

/** An integer with the locale's grouping, for example a token amount. */
export function formatCount(n, language) {
  if (!Number.isFinite(n)) return '';
  return new Intl.NumberFormat(intlLocale(language), { maximumFractionDigits: 0 }).format(n);
}

/** Hours in half steps, with the locale's decimal sign. */
export function formatHours(hours, language) {
  if (!Number.isFinite(hours)) return '';
  return new Intl.NumberFormat(intlLocale(language), { maximumFractionDigits: 1 }).format(hours);
}

export function formatTokens(count, language, { maximumFractionDigits = 0 } = {}) {
  if (!Number.isFinite(count)) return '';
  return new Intl.NumberFormat(intlLocale(language), { maximumFractionDigits }).format(count);
}

export function formatUsdMicros(micros, language, { fractionDigits = 2 } = {}) {
  if (!Number.isFinite(micros)) return '';
  return new Intl.NumberFormat(intlLocale(language), {
    style: 'currency', currency: 'USD', minimumFractionDigits: fractionDigits === 2 ? 2 : 0,
    maximumFractionDigits: fractionDigits,
  }).format(micros / 1_000_000);
}

export function formatDate(iso, language) {
  if (typeof iso !== 'string' || !iso) return '';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  return new Intl.DateTimeFormat(intlLocale(language), { dateStyle: 'long', timeZone: 'UTC' }).format(date);
}
