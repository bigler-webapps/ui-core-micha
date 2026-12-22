import React from 'react';
import { Box, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { BillingCard, BillingLine, BillingNotice } from '../BillingCard';
import { expiringOf, subscriptionOf, trialOf } from '../billingState';
import { formatCount, formatDate } from '../format';
import { PURCHASE_STATUSES } from '../wire';

const BIG_SX = { fontWeight: 600, fontVariantNumeric: 'tabular-nums' };
const NOTICE_SX = { mb: 1.5 };

// A pending purchase has never granted tokens.
const hasHadTokens = (me) => (me.purchases ?? []).some((row) => row.status !== PURCHASE_STATUSES.PENDING)
  || ['used', 'active'].includes(trialOf(me)?.state);

/** The token balance of someone who pays with tokens, with its expiring parts. */
export function BalanceSection({ me, sx }) {
  const { t, i18n } = useTranslation();
  const count = (value) => formatCount(value, i18n.language);
  const date = (value) => formatDate(value, i18n.language);
  const subscription = subscriptionOf(me);
  const empty = me.balance === 0 && hasHadTokens(me);
  const nextCredit = subscription?.status === PURCHASE_STATUSES.ACTIVE && subscription.periodEnd
    ? t('Billing.BALANCE_EMPTY_NEXT', { date: date(subscription.periodEnd) })
    : null;

  return (
    <BillingCard title={t('Billing.BALANCE_TITLE')} status={t('Billing.GROUP_USER')} sx={sx}>
      {empty ? (
        <Box sx={NOTICE_SX}>
          <BillingNotice severity="warning">
            {[t('Billing.BALANCE_EMPTY'), nextCredit].filter(Boolean).join(' · ')}
          </BillingNotice>
        </Box>
      ) : null}
      <Box>
        <BillingLine label={t('Billing.BALANCE_TOKENS')}>
          <Typography variant="h5" component="span" sx={BIG_SX}>
            {t('Billing.TEAM_TOKENS', { tokens: count(me.balance) })}
          </Typography>
        </BillingLine>
        {expiringOf(me).map((part) => (
          <BillingLine
            key={part.date}
            muted
            label={t('Billing.BALANCE_EXPIRING', { tokens: count(part.amount), date: date(part.date) })}
          />
        ))}
      </Box>
    </BillingCard>
  );
}

export default BalanceSection;
