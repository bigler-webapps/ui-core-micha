import React from 'react';
import { Box, Button } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Notice, TextAction } from './parts';

// Read out, not shown.
const HIDDEN = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' };

/** The message above the form: refusals, a failed request and amounts that could not be fetched. */
export function CheckoutMessage({ notice, total, priceFailed, onCart, onRetry }) {
  const { t } = useTranslation();
  if (priceFailed) {
    return (
      <Notice title={t('Shop.PRICE_FAILED')}>
        <Button variant="outlined" color="inherit" onClick={onRetry}>{t('Shop.RETRY')}</Button>
      </Notice>
    );
  }
  switch (notice?.type) {
    case 'required':
      return <Notice title={t('Shop.REQUIRED')} />;
    case 'stock':
      return (
        <Notice title={t('Shop.STOCK_TITLE')} text={notice.name ? t('Shop.STOCK_TEXT', { name: notice.name }) : t('Shop.STOCK_TEXT_UNNAMED')}>
          <TextAction onClick={onCart}>{t('Shop.STOCK_ACTION')}</TextAction>
        </Notice>
      );
    case 'changed':
      return <Notice title={t('Shop.CHANGED_TITLE')} text={total ? t('Shop.CHANGED_TEXT', { amount: total }) : ''} />;
    case 'noship':
      // The delivery options show it; this only announces it.
      return <Box role="alert" sx={HIDDEN}>{t('Shop.SHIPPING_UNAVAILABLE')}</Box>;
    case 'blocked':
      return <Notice title={t('Shop.PAYMENT_BLOCKED')} />;
    case 'failed':
      return <Notice title={t('Shop.SEND_FAILED')} />;
    default:
      return null;
  }
}
