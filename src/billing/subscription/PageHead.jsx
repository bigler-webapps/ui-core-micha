// The head of the page: the way back, the title and the currency, which stands only here.
import React from 'react';
import { Box, Button, Link, Select, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useTranslation } from 'react-i18next';
import { CURRENCIES } from '../wire';

const ROW_SX = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 };
const BACK_SX = { display: 'inline-flex', alignItems: 'center', gap: 0.5, typography: 'body2', mb: 1 };
const TITLE_SX = { overflowWrap: 'anywhere' };

/** `back` is `{ href, onClick, label }`: a link, a button for a router's own navigation, or both. */
function BackLink({ back }) {
  const { t } = useTranslation();
  if (!back?.href && !back?.onClick) return null;
  const label = back.label ?? t('Billing.BACK');
  if (!back.href) {
    return (
      <Box sx={BACK_SX}>
        <Button size="small" startIcon={<ArrowBackIcon />} onClick={() => back.onClick()}>{label}</Button>
      </Box>
    );
  }
  const follow = (event) => {
    // A modified click keeps the browser's own behaviour, for example opening a new tab.
    if (!back.onClick || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    back.onClick();
  };
  return (
    <Box>
      <Link href={back.href} onClick={follow} underline="hover" sx={BACK_SX}>
        <ArrowBackIcon fontSize="small" aria-hidden="true" />
        {label}
      </Link>
    </Box>
  );
}

export function PageHead({ title, headingRef, back, currency = null, onCurrency }) {
  const { t } = useTranslation();
  return (
    <Box>
      <BackLink back={back} />
      <Box sx={ROW_SX}>
        <Typography ref={headingRef} tabIndex={-1} variant="h4" component="h1" sx={TITLE_SX}>{title}</Typography>
        {currency ? (
          <Select
            native
            size="small"
            value={currency}
            onChange={(event) => onCurrency(event.target.value)}
            inputProps={{ 'aria-label': t('Billing.CURRENCY') }}
          >
            {CURRENCIES.map((code) => <option key={code} value={code}>{code.toUpperCase()}</option>)}
          </Select>
        ) : null}
      </Box>
    </Box>
  );
}

export default PageHead;
