import React from 'react';
import { Link, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

export const PAYMENT_METHOD_URL = 'https://link.com';

/** The one hint below a failed renewal: the payment method is managed at Link. */
export function PaymentHint() {
  const { t } = useTranslation();
  return (
    <Typography variant="body2" component="p" sx={{ m: 0 }}>
      {t('Billing.PAYMENT_HINT')}{' '}
      <Link href={PAYMENT_METHOD_URL} target="_blank" rel="noopener noreferrer">{t('Billing.PAYMENT_HINT_LINK')}</Link>
    </Typography>
  );
}

export default PaymentHint;
