// "Gut zu wissen": the rules on expiry, notice, read-only and refunds with the legal lines.
import React from 'react';
import { Box, Card, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useTranslation } from 'react-i18next';
import { LegalFooter } from './LegalFooter';

const BODY_SX = { px: { xs: 2, sm: 2.5 }, py: 2 };
const SUMMARY_SX = { fontWeight: 600, cursor: 'pointer', py: 0.5 };
// The heading inside `summary` looks like the plain text of it and keeps the disclosure marker on its line.
const SUMMARY_TITLE_SX = { display: 'inline', m: 0, fontSize: 'inherit', fontWeight: 'inherit', lineHeight: 'inherit' };
const TITLE_SX = { fontWeight: 600, mb: 1.5 };
const LIST_SX = { m: 0, mb: 2, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 1, typography: 'body2', color: 'text.secondary' };

/** `legal.notice` replaces the kit's sentence on cancelling with the app's own notice period. */
export function GoodToKnow({ currency, legal = {} }) {
  const { t } = useTranslation();
  // The theme from `useTheme` also exists without a provider, unlike the one a query callback receives.
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down('sm'));
  const facts = [
    t('Billing.INFO_MONTHLY'),
    t('Billing.INFO_BOUGHT'),
    legal.notice || t('Billing.INFO_CANCEL'),
    t('Billing.INFO_READONLY'),
    t('Billing.INFO_REFUND'),
  ];
  const body = (
    <>
      <Box component="ul" sx={LIST_SX}>
        {facts.map((fact) => <li key={fact}>{fact}</li>)}
      </Box>
      <LegalFooter currency={currency} legal={legal} />
    </>
  );

  if (phone) {
    return (
      <Card variant="outlined" component="section" aria-label={t('Billing.INFO_TITLE')}>
        <Box component="details" sx={BODY_SX}>
          <Box component="summary" sx={SUMMARY_SX}>
            <Box component="h2" sx={SUMMARY_TITLE_SX}>{t('Billing.INFO_TITLE')}</Box>
          </Box>
          {body}
        </Box>
      </Card>
    );
  }
  return (
    <Card variant="outlined" component="section" aria-label={t('Billing.INFO_TITLE')}>
      <Box sx={BODY_SX}>
        <Typography variant="h6" component="h2" sx={TITLE_SX}>{t('Billing.INFO_TITLE')}</Typography>
        {body}
      </Box>
    </Card>
  );
}

export default GoodToKnow;
