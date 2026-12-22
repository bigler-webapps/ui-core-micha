import React from 'react';
import { Box, Button, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import SoftChip from '../../components/SoftChip';
import { BillingCard, BillingLine } from '../BillingCard';
import { formatCount, formatDate } from '../format';

const SIZE_SX = { fontWeight: 600 };

/** The free trial: available, active until a date, or already used. `offer` is the trial's catalogue row. */
export function TrialSection({ trial, offer, starting = false, onStart, sx }) {
  const { t, i18n } = useTranslation();
  const count = (value) => formatCount(value, i18n.language);
  const active = trial.state === 'active';

  return (
    <BillingCard
      title={t('Billing.TRIAL_TITLE')}
      status={active ? <SoftChip tone="success" icon={false} label={t('Billing.STATUS_ACTIVE')} /> : null}
      sx={sx}
    >
      <Box>
        {trial.state === 'available' ? (
          <BillingLine
            label={(
              <>
                <Typography variant="body2" component="div" sx={SIZE_SX}>
                  {t('Billing.TRIAL_SIZE', { tokens: count(offer.tokens), days: count(offer.duration_days) })}
                </Typography>
                <Typography variant="body2" component="div" color="text.secondary">{t('Billing.TRIAL_FREE')}</Typography>
              </>
            )}
          >
            <Button variant="contained" disabled={starting} onClick={onStart}>{t('Billing.TRIAL_START')}</Button>
          </BillingLine>
        ) : null}
        {active ? (
          <>
            <BillingLine label={t('Billing.TRIAL_ACTIVE_UNTIL')} value={formatDate(trial.endsAt, i18n.language)} />
            <BillingLine
              label={t('Billing.TRIAL_REMAINING')}
              value={t('Billing.TEAM_TOKENS', { tokens: count(trial.tokensRemaining) })}
            />
          </>
        ) : null}
        {trial.state === 'used' ? <BillingLine muted label={t('Billing.TRIAL_USED')} /> : null}
      </Box>
    </BillingCard>
  );
}

export default TrialSection;
