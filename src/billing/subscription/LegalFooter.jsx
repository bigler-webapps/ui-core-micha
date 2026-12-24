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

// The links in their order; one with a missing or unsafe address is left out.
const LEGAL_LINKS = [
  ['termsHref', 'Billing.LEGAL_TERMS'],
  ['privacyHref', 'Billing.LEGAL_PRIVACY'],
  ['cancellationHref', 'Billing.LEGAL_CANCELLATION'],
];

const usableLinks = (legal) => LEGAL_LINKS
  .map(([field, key]) => ({ key, href: safeHref(legal[field]) }))
  .filter((link) => link.href);

/** Whether `LegalLinks` would show anything, for a caller that must not reserve room for an empty line. */
export const hasLegalLinks = (legal = {}) => usableLinks(legal).length > 0;

/** The links alone, without the line on prices and the seller; nothing at all when no address is usable. */
export function LegalLinks({ legal = {}, sx }) {
  const { t } = useTranslation();
  const links = usableLinks(legal);
  if (!links.length) return null;
  return (
    <Box sx={[FOOTER_SX, ...(Array.isArray(sx) ? sx : [sx])]}>
      {links.map((link) => <Link key={link.key} href={link.href}>{t(link.key)}</Link>)}
    </Box>
  );
}

export function LegalFooter({ currency, legal = {}, sx }) {
  const { t } = useTranslation();

  return (
    <Box component="footer" sx={[FOOTER_SX, ...(Array.isArray(sx) ? sx : [sx])]}>
      <span>{t('Billing.LEGAL_PRICES', { currency: currency.toUpperCase() })}</span>
      {legal.seller ? <span>{t('Billing.LEGAL_SELLER', { seller: legal.seller })}</span> : null}
      {usableLinks(legal).map((link) => <Link key={link.key} href={link.href}>{t(link.key)}</Link>)}
    </Box>
  );
}

export default LegalFooter;
