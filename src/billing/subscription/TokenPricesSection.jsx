import React from 'react';
import { Box } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { BillingCard, BillingLine } from '../BillingCard';
import { priceCardRows, speechPriceRows } from '../billingState';
import { formatCount } from '../format';

const MODEL_FAMILIES = { claude: 'Claude', gpt: 'GPT' };
const capitalised = (word) => word.charAt(0).toUpperCase() + word.slice(1);

/** A model id as a product name (`claude-opus-5-5` is "Claude Opus 5.5"); other keys only lose their separators. */
const prettified = (key) => {
  const [first, ...rest] = key.split(/[-_]/).filter(Boolean);
  if (!Object.hasOwn(MODEL_FAMILIES, first)) return capitalised([first, ...rest].join(' '));
  // Two single digits in a row are one version number; longer numbers are dates and stay apart.
  const words = rest.join(' ').replace(/\b(\d) (\d)\b/g, '$1.$2').split(' ');
  return [MODEL_FAMILIES[first], ...words.filter(Boolean).map(capitalised)].join(' ');
};

/** The token prices of the price card, for display only; nothing without priced models. */
export function TokenPricesSection({ me, labels = {}, sx }) {
  const { t, i18n } = useTranslation();
  const rows = priceCardRows(me);
  const speechRows = speechPriceRows(me);
  if (rows.length === 0 && speechRows.length === 0) return null;
  const count = (value) => formatCount(value, i18n.language);
  const name = (key) => labels[key] ?? prettified(key);

  return (
    // The card status names the unit of the model prices; a speech row names its own.
    <BillingCard title={t('Billing.PRICES_TITLE')} status={rows.length ? t('Billing.PRICES_PER_ACTION') : undefined} sx={sx}>
      <Box>
        {speechRows.map((row) => (
          <BillingLine
            key={`speech:${row.route}`}
            label={t('Billing.PRICE_AUDIO_LABEL', { route: name(row.route) })}
            value={t('Billing.COST', { tokens: count(row.tokens) })}
          />
        ))}
        {rows.map((row) => (
          <BillingLine
            key={row.modelId}
            label={name(row.modelId)}
            value={t('Billing.PRICE_ROW', {
              input: count(row.tokensPerMillionInput),
              output: count(row.tokensPerMillionOutput),
            })}
          />
        ))}
      </Box>
    </BillingCard>
  );
}

export default TokenPricesSection;
