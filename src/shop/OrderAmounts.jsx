import React from 'react';
import { Box } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { formatAmount, formatRate, isCharged } from './amounts';
import { Row } from './parts';

/** «inkl. x % MWST» with the amount, only with a rate from the server. */
export function VatRow({ vat }) {
  const { t, i18n } = useTranslation();
  if (!vat) return null;
  return (
    <Row
      label={t('Shop.VAT', { rate: formatRate(vat.rate, i18n.language) })}
      value={formatAmount(vat.amount, i18n.language)}
      sx={{ typography: 'body2', color: 'text.secondary' }}
    />
  );
}

/** Lines, delivery, surcharge, total and VAT, all as the server returned them. */
export function OrderAmounts({ lines, delivery, deliveryPrice, surcharge, payment, total, vat }) {
  const { t, i18n } = useTranslation();
  const amount = (value) => formatAmount(value, i18n.language);
  const priced = total !== undefined && total !== null;
  return (
    <Box sx={{ display: 'grid', gap: 1.5 }}>
      <Box sx={{ display: 'grid', gap: 1 }}>
        {lines.map((line) => (
          <Row
            key={line.key}
            label={`${line.quantity} × ${[line.name, line.variant].filter(Boolean).join(', ')}`}
            value={amount(line.total)}
          />
        ))}
      </Box>
      {priced && delivery ? (
        <Row
          label={t(delivery === 'pickup' ? 'Shop.PICKUP' : 'Shop.SHIPPING')}
          value={isCharged(deliveryPrice) ? amount(deliveryPrice) : t('Shop.FREE')}
        />
      ) : null}
      {priced && isCharged(surcharge) ? (
        <Row label={t('Shop.SURCHARGE', { method: t(`Shop.PAY_${payment}`, { defaultValue: payment }) })} value={amount(surcharge)} />
      ) : null}
      <Row label={t('Shop.TOTAL')} value={amount(total)} sx={{ typography: 'h6', pt: 1.5, borderTop: 1, borderColor: 'divider' }} />
      <VatRow vat={vat} />
    </Box>
  );
}
