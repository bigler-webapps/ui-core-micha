// The subscriptions to choose, side by side and below each other on a phone.
import React, { useId } from 'react';
import { Box, Button, Card, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import { useTranslation } from 'react-i18next';
import { priceOf } from '../billingState';
import { formatCount, formatMoney } from '../format';
import { PURCHASE_KINDS } from '../wire';
import { offerHoursLine } from './offerHours';
import { PageSection } from './PageSection';
import { subscriptionName } from './SubscriptionCard';

const GRID_SX = { display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: { xs: 1.5, sm: 2 } };
const PLAN_SX = { display: 'flex', flexDirection: 'column', gap: 1.75, height: '100%', boxSizing: 'border-box', p: { xs: 2, sm: 3 } };
const PRICE_SX = { fontSize: '1.5rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums' };
const NAME_SX = { fontWeight: 600, overflowWrap: 'anywhere' };
const LIST_SX = { listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 0.75, flex: 1 };
const LINE_SX = { display: 'flex', alignItems: 'flex-start', gap: 1 };

function PlanCard({ me, row, currency, byOwner, memberTeamName, main, onBuy }) {
  const { t, i18n } = useTranslation();
  const hintId = useId();
  const count = (value) => formatCount(value, i18n.language);
  const isTeam = row.kind === PURCHASE_KINDS.TEAM;
  // Without seats, a member of a team cannot take a subscription for a team.
  const memberBlock = isTeam && memberTeamName !== null;
  const name = subscriptionName(t, { kind: row.kind, product: row });
  const persons = () => {
    if (!isTeam) return t('Billing.PLAN_FOR_YOU');
    if (!Number.isFinite(row.max_members)) return null;
    return t(byOwner ? 'Billing.PLAN_PERSONS' : 'Billing.OFFER_MAX_MEMBERS', { max: count(row.max_members) });
  };
  const lines = [
    Number.isFinite(row.tokens)
      ? t(isTeam ? 'Billing.PLAN_TOKENS_ALL' : 'Billing.TOKENS_MONTHLY', { tokens: count(row.tokens) })
      : null,
    offerHoursLine(t, i18n.language, me, row.tokens),
    persons(),
  ].filter(Boolean);

  return (
    <Card variant="outlined">
      <Box sx={PLAN_SX}>
        <Box>
          <Typography variant="body2" component="h3" color="text.secondary">
            {t(isTeam ? 'Billing.PLAN_TOGETHER' : 'Billing.PLAN_ALONE')}
          </Typography>
          <Typography variant="subtitle1" component="div" sx={NAME_SX}>{name}</Typography>
        </Box>
        <Typography component="div" sx={PRICE_SX}>
          {t('Billing.PRICE_PER_MONTH', { price: formatMoney(priceOf(row, currency), currency, i18n.language) })}
        </Typography>
        <Box component="ul" sx={LIST_SX}>
          {lines.map((line) => (
            <Box component="li" key={line} sx={LINE_SX}>
              <CheckIcon aria-hidden="true" color="primary" fontSize="small" />
              <Typography variant="body2" component="span">{line}</Typography>
            </Box>
          ))}
        </Box>
        {memberBlock ? (
          <Typography id={hintId} variant="body2" component="div" color="text.secondary">
            {t('Billing.TEAM_OFFER_MEMBER_HINT', { team: memberTeamName })}
          </Typography>
        ) : null}
        <Button
          variant={main ? 'contained' : 'outlined'}
          fullWidth
          disabled={memberBlock}
          aria-label={t('Billing.SUBSCRIBE_NAMED', { name })}
          aria-describedby={memberBlock ? hintId : undefined}
          onClick={() => onBuy(row)}
        >
          {t('Billing.SUBSCRIBE')}
        </Button>
      </Box>
    </Card>
  );
}

/** `main` makes the buttons the page's step forward, for example after a subscription has ended. */
export function PlanChoice({ rows, ...props }) {
  const { t } = useTranslation();
  return (
    <PageSection title={t('Billing.PLANS_TITLE')}>
      <Box sx={GRID_SX}>
        {rows.map((row) => <PlanCard key={row.id} row={row} {...props} />)}
      </Box>
    </PageSection>
  );
}

export default PlanChoice;
