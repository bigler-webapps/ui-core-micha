import React from 'react';
import { Chip } from '@mui/material';
import { useTranslation } from 'react-i18next';
import SoftChip from '../components/SoftChip';

const LABEL_KEYS = {
  team_pool: 'Billing.PAYING_SOURCE_TEAM_POOL',
  own_tokens: 'Billing.PAYING_SOURCE_OWN_TOKENS',
  own_account: 'Billing.PAYING_SOURCE_OWN_ACCOUNT',
};

/** The localised name of a paying source; empty for an unknown or absent source. */
export function payingSourceLabel(t, source) {
  return Object.hasOwn(LABEL_KEYS, source) ? t(LABEL_KEYS[source]) : '';
}

export function PayingSourceBadge({ source, size = 'small' }) {
  const { t } = useTranslation();
  const label = payingSourceLabel(t, source);
  if (!label) return null;
  if (source === 'team_pool') return <SoftChip tone="primary" icon={false} size={size} label={label} />;
  return <Chip size={size} label={label} />;
}

export default PayingSourceBadge;
