import React from 'react';
import { Box, Link } from '@mui/material';
import { useTranslation } from 'react-i18next';

const FOOTER_SX = { display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.75, typography: 'caption', color: 'text.secondary' };

// The app's own legal pages: relative or http(s) only.
const safeHref = (value) => {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const { protocol } = new URL(value, 'https://relative.invalid');
    return protocol === 'https:' || protocol === 'http:' ? value : null;
  } catch {
    return null;
  }
};

export function LegalFooter({ currency, legal = {}, sx }) {
  const { t } = useTranslation();
  const terms = safeHref(legal.termsHref);
  const privacy = safeHref(legal.privacyHref);
  const cancellation = safeHref(legal.cancellationHref);

  return (
    <Box component="footer" sx={[FOOTER_SX, ...(Array.isArray(sx) ? sx : [sx])]}>
      <span>{t('Billing.LEGAL_PRICES', { currency: currency.toUpperCase() })}</span>
      {legal.seller ? <span>{t('Billing.LEGAL_SELLER', { seller: legal.seller })}</span> : null}
      {terms ? <Link href={terms}>{t('Billing.LEGAL_TERMS')}</Link> : null}
      {privacy ? <Link href={privacy}>{t('Billing.LEGAL_PRIVACY')}</Link> : null}
      {cancellation ? <Link href={cancellation}>{t('Billing.LEGAL_CANCELLATION')}</Link> : null}
    </Box>
  );
}

export default LegalFooter;
