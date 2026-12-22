import React from 'react';
import { Box } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { BillingCard, BillingLine } from '../BillingCard';
import { priceCardRows } from '../billingState';
import { formatCount } from '../format';

const prettified = (modelId) => {
  const words = modelId.replace(/[-_]/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** The token prices of the price card, for display only; nothing without priced models. */
export function TokenPricesSection({ me, labels = {}, sx }) {
  const { t, i18n } = useTranslation();
  const rows = priceCardRows(me);
  if (rows.length === 0) return null;
  const count = (value) => formatCount(value, i18n.language);

  return (
    <BillingCard title={t('Billing.PRICES_TITLE')} status={t('Billing.PRICES_PER_ACTION')} sx={sx}>
      <Box>
        {rows.map((row) => (
          <BillingLine
            key={row.modelId}
            label={labels[row.modelId] ?? prettified(row.modelId)}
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
