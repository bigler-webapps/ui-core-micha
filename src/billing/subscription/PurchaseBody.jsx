import React from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { BillingNotice } from '../BillingCard';

const PRICE_ROW_SX = { display: 'flex', alignItems: 'baseline', gap: 1, flexWrap: 'wrap' };
const PRICE_SX = { m: 0, fontSize: '2rem', lineHeight: '2.5rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums' };
const FACTS_SX = { m: 0, borderTop: 1, borderBottom: 1, borderColor: 'divider' };
const FACT_SX = {
  display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1.5, minHeight: 40, py: 0.75,
  fontVariantNumeric: 'tabular-nums',
};
const LABEL_SX = { flex: 'none' };
const VALUE_SX = { m: 0, fontWeight: 500, textAlign: 'right', minWidth: 0, overflowWrap: 'anywhere' };
// A button keeps its words on one line: with long labels the second one moves to a line of its own.
const ACTIONS_SX = { display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 1 };

const isShown = (value) => (typeof value === 'string' ? value.trim() !== '' : value !== null && value !== undefined);

/**
 * What the purchase window and the side panel hold, in one order: the price, the facts as label and value, the note on
 * access, the sentence on the payment page, a failure, and the two buttons. `rows` are `[label, value]` pairs; a row
 * without a value is left out.
 */
export function PurchaseBody({ price, recurring, rows, accessHint, failed, phase, onProceed, onClose }) {
  const { t } = useTranslation();
  const facts = rows.filter(([, value]) => isShown(value));

  return (
    <Stack spacing={2.5}>
      <Box>
        <Box sx={PRICE_ROW_SX}>
          <Typography component="p" sx={PRICE_SX}>{price}</Typography>
          {recurring ? <Typography component="span" variant="body1">{t('Billing.BUY_PER_MONTH')}</Typography> : null}
        </Box>
        <Typography component="p" variant="caption" color="text.secondary">{t('Billing.BUY_TAX_INCLUDED')}</Typography>
      </Box>
      <Box component="dl" sx={FACTS_SX}>
        {facts.map(([label, value]) => (
          <Box key={label} sx={FACT_SX}>
            <Typography component="dt" variant="body2" color="text.secondary" sx={LABEL_SX}>{label}</Typography>
            <Typography component="dd" variant="body2" sx={VALUE_SX}>{value}</Typography>
          </Box>
        ))}
      </Box>
      {accessHint ? <Typography variant="body2">{accessHint}</Typography> : null}
      <Typography variant="body2" color="text.secondary">{t('Billing.BUY_PAYMENT_NOTE')}</Typography>
      {failed ? <BillingNotice severity="error">{t('Billing.SUB_ERR_CHECKOUT')}</BillingNotice> : null}
      <Box sx={ACTIONS_SX}>
        <Button variant="outlined" disabled={phase === 'pending'} onClick={onClose}>{t('Billing.BACK')}</Button>
        <Button variant="contained" disabled={phase !== 'idle'} onClick={onProceed}>{t('Billing.BUY_CONTINUE')}</Button>
      </Box>
    </Stack>
  );
}

export default PurchaseBody;
