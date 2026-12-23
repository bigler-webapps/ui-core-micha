// The one panel on top of the page: the access on one side, what is left on the other.
import React from 'react';
import { Box, Card, Chip, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import SoftChip from '../../components/SoftChip';

const GRID_SX = { display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 5fr) minmax(0, 7fr)' } };
const ACCESS_SX = { display: 'flex', flexDirection: 'column', gap: 2, px: { xs: 2, sm: 3 }, py: { xs: 2.5, sm: 3 }, minWidth: 0 };
const ON_SX = [ACCESS_SX, { bgcolor: 'primary.main', color: 'primary.contrastText' }];
const OFF_SX = [ACCESS_SX, { bgcolor: 'background.subtle', color: 'text.primary' }];
const BLOCK_SX = { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1.5 };
const HEADING_SX = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.25 };
const TITLE_SX = { fontWeight: 600, overflowWrap: 'anywhere' };
const FACTS_SX = { display: 'flex', flexDirection: 'column', gap: 0.5 };
const FACT_SX = { display: 'flex', flexWrap: 'wrap', columnGap: 0.75, overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' };
const PILL_SX = {
  display: 'inline-flex', alignItems: 'center', height: 24, px: 1.25, borderRadius: 3,
  typography: 'caption', fontWeight: 600, bgcolor: 'background.paper', color: 'primary.dark',
};

/** `balance` is the second side; without it the access side takes the whole width. `onColour` marks a given access. */
export function AccessPanel({ children, balance = null, onColour = false }) {
  const { t } = useTranslation();
  return (
    <Card variant="outlined" component="section" aria-label={t('Billing.ACCESS_PANEL')}>
      <Box sx={balance ? GRID_SX : undefined}>
        <Box sx={onColour ? ON_SX : OFF_SX}>{children}</Box>
        {balance}
      </Box>
    </Card>
  );
}

export function PanelStatus({ onColour, tone, label }) {
  if (onColour) return <Box component="span" sx={PILL_SX}>{label}</Box>;
  return tone ? <SoftChip tone={tone} icon={false} label={label} /> : <Chip size="small" label={label} />;
}

/** One named block of the access side. */
export function PanelBlock({ label, title, status = null, children }) {
  return (
    <Box component="section" aria-label={label} sx={BLOCK_SX}>
      <Box sx={HEADING_SX}>
        <Typography variant="h5" component="h2" sx={TITLE_SX}>{title}</Typography>
        {status}
      </Box>
      {children}
    </Box>
  );
}

export function PanelFacts({ children }) {
  return <Box sx={FACTS_SX}>{children}</Box>;
}

/** A label with its value, or a sentence on its own. */
export function PanelFact({ label, value }) {
  return (
    <Typography variant="body2" component="div" sx={FACT_SX}>
      <span>{label}</span>
      {value === undefined || value === null ? null : <strong>{value}</strong>}
    </Typography>
  );
}

export default AccessPanel;
