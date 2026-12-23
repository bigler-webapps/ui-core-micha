import React from 'react';
import { Box, LinearProgress } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { BillingCard, BillingLine, BillingNotice } from '../BillingCard';
import { monthResetDate, usageOf } from '../billingState';
import { formatDate, formatMoney } from '../format';
import { BILLING_GROUPS } from '../wire';

const GROUP_KEYS = {
  [BILLING_GROUPS.USER]: 'Billing.GROUP_USER',
  [BILLING_GROUPS.PRIVILEGED]: 'Billing.GROUP_PRIVILEGED',
  [BILLING_GROUPS.OPERATOR]: 'Billing.GROUP_OPERATOR',
};
const METER_SX = { width: 200, maxWidth: '100%', flex: 'none' };
const BAR_SX = { height: 8, borderRadius: 1 };
const NOTICE_SX = { mb: 1.5 };

/** The consumption line with its meter; `capUsd` must be positive. */
export function CapLine({ capUsd, usedUsd }) {
  const { t, i18n } = useTranslation();
  const consumption = t('Billing.USAGE_OF', {
    used: formatMoney(usedUsd, 'usd', i18n.language),
    cap: formatMoney(capUsd, 'usd', i18n.language),
  });
  return (
    <BillingLine label={t('Billing.CAP_LABEL')}>
      <Box role="img" aria-label={consumption} sx={METER_SX}>
        <LinearProgress
          aria-hidden="true"
          variant="determinate"
          value={Math.min(100, Math.max(0, (usedUsd / capUsd) * 100))}
          color={usedUsd >= capUsd ? 'error' : 'primary'}
          sx={BAR_SX}
        />
      </Box>
      {/* The meter already carries these figures as its name; a screen reader hears them once. */}
      <Box component="span" aria-hidden="true" sx={{ typography: 'body2', fontWeight: 600 }}>{consumption}</Box>
    </BillingLine>
  );
}

/** The month's USD consumption against the Monatsdeckel, for everyone who does not pay with tokens. */
export function UsageSection({ me, sx }) {
  const { t, i18n } = useTranslation();
  const { group, capUsd, usedUsd } = usageOf(me);
  const isUser = group === BILLING_GROUPS.USER;
  const capped = capUsd > 0;
  const reached = capped && usedUsd >= capUsd;
  const nextMonth = formatDate(monthResetDate().toISOString(), i18n.language);

  const lines = [
    capped ? <CapLine key="cap" capUsd={capUsd} usedUsd={usedUsd} /> : null,
    isUser ? null : <BillingLine key="reset" label={t('Billing.USAGE_RESET')} value={nextMonth} />,
  ].filter(Boolean);

  return (
    <BillingCard
      title={t(isUser ? 'Billing.USAGE_TITLE' : 'Billing.USAGE_MONTH_TITLE')}
      status={t(GROUP_KEYS[group] ?? 'Billing.GROUP_USER')}
      sx={sx}
    >
      {reached || lines.length ? (
        <>
          {reached ? (
            <Box sx={NOTICE_SX}>
              <BillingNotice severity="error">{t('Billing.CAP_REACHED', { date: nextMonth })}</BillingNotice>
            </Box>
          ) : null}
          <Box>{lines}</Box>
        </>
      ) : null}
    </BillingCard>
  );
}

export default UsageSection;
