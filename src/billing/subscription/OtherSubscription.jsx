// While a subscription runs, the other one is only named, with the reason why it cannot be chosen yet.
import React from 'react';
import { Box, Card, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { priceOf } from '../billingState';
import { formatCount, formatDate, formatMoney } from '../format';
import { PURCHASE_KINDS, PURCHASE_STATUSES } from '../wire';
import { offerHoursLine } from './offerHours';
import { PageSection } from './PageSection';
import { subscriptionName } from './SubscriptionCard';

const SLIM_SX = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5, px: 2.5, py: 1.75 };
const TEXT_SX = { flex: '1 1 260px', minWidth: 0, overflowWrap: 'anywhere' };

export function OtherSubscription({ me, rows, live, currency, byOwner }) {
  const { t, i18n } = useTranslation();
  const count = (value) => formatCount(value, i18n.language);
  const cancelled = live.status === PURCHASE_STATUSES.CANCEL_SCHEDULED && live.periodAhead;
  const until = cancelled ? formatDate(live.periodEnd, i18n.language) : '';
  const reason = until ? t('Billing.OTHER_FROM', { date: until }) : t('Billing.OTHER_AFTER');
  const details = (row) => {
    const isTeam = row.kind === PURCHASE_KINDS.TEAM;
    let persons = t('Billing.PLAN_FOR_YOU');
    if (isTeam) {
      persons = Number.isFinite(row.max_members)
        ? t(byOwner ? 'Billing.PLAN_PERSONS' : 'Billing.OFFER_MAX_MEMBERS', { max: count(row.max_members) })
        : null;
    }
    return [
      t('Billing.PRICE_PER_MONTH', { price: formatMoney(priceOf(row, currency), currency, i18n.language) }),
      Number.isFinite(row.tokens) ? t('Billing.TOKENS_MONTHLY', { tokens: count(row.tokens) }) : null,
      offerHoursLine(t, i18n.language, me, row.tokens),
      persons,
    ].filter(Boolean).join(' · ');
  };

  return (
    <PageSection title={t('Billing.OTHER_TITLE')}>
      {rows.map((row) => (
        <Card key={row.id} variant="outlined">
          <Box sx={SLIM_SX}>
            <Box sx={TEXT_SX}>
              <Typography variant="body2" component="div"><strong>{subscriptionName(t, { kind: row.kind, product: row })}</strong></Typography>
              <Typography variant="body2" component="div">{details(row)}</Typography>
            </Box>
            <Typography variant="body2" component="div" color="text.secondary">{reason}</Typography>
          </Box>
        </Card>
      ))}
    </PageSection>
  );
}

export default OtherSubscription;
