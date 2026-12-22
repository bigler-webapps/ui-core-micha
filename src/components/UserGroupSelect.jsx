import React from 'react';
import { Box, Chip, FormControl, MenuItem, Select, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { BILLING_GROUPS } from '../billing/wire';

const OPTIONS = [
  [BILLING_GROUPS.USER, 'Billing.GROUP_USER'],
  [BILLING_GROUPS.PRIVILEGED, 'Billing.GROUP_PRIVILEGED'],
];

/** The billing group of one user: a selector that saves at once; operators are read-only. */
export function UserGroupSelect({ userId, group, onChange, saving = false, error = null, disabled = false, name }) {
  const { t } = useTranslation();

  if (group === BILLING_GROUPS.OPERATOR) {
    return <Chip size="small" label={t('Billing.GROUP_OPERATOR')} />;
  }
  if (!OPTIONS.some(([value]) => value === group)) {
    return <Typography variant="body2" color="text.secondary">—</Typography>;
  }

  return (
    <Box>
      <FormControl size="small" sx={{ minWidth: 140 }} disabled={disabled || saving}>
        <Select
          value={group}
          onChange={(event) => onChange?.(userId, event.target.value)}
          inputProps={{ 'aria-label': t('Billing.GROUP_FOR', { name }) }}
        >
          {OPTIONS.map(([value, labelKey]) => <MenuItem key={value} value={value}>{t(labelKey)}</MenuItem>)}
        </Select>
      </FormControl>
      {error !== null && (
        <Typography role="alert" variant="body2" color="error" sx={{ mt: 0.5 }}>
          {t('Billing.GROUP_SAVE_ERROR')}
        </Typography>
      )}
    </Box>
  );
}

export default UserGroupSelect;
