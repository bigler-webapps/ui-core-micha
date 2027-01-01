import { formatMoney } from '../billing/format';
import { intlLocale } from '../utils/intlLocale';

// Amounts arrive as decimal text in CHF. They are only shown, never added or multiplied.

export const formatAmount = (value, language) => (
  value === null || value === undefined || value === '' ? '' : formatMoney(Number(value), 'CHF', language)
);

export const isCharged = (value) => Number(value) > 0;

export const formatRate = (rate, language) => new Intl.NumberFormat(intlLocale(language), {
  minimumFractionDigits: 1, maximumFractionDigits: 2,
}).format(Number(rate));

export const formatTime = (iso, language) => {
  const date = new Date(iso ?? '');
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat(intlLocale(language), { hour: '2-digit', minute: '2-digit' }).format(date)
    : '';
};
