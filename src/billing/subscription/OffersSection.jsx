import React from 'react';
import { Box, Button, Select, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import SoftChip from '../../components/SoftChip';
import { BillingCard, BillingLine } from '../BillingCard';
import { hasOffers, offersOf, priceOf, subscriptionBlocksPurchase, subscriptionOf } from '../billingState';
import { formatCount, formatMoney } from '../format';
import { CURRENCIES, PURCHASE_KINDS, PURCHASE_STATUSES } from '../wire';
import { subscriptionName } from './SubscriptionCard';

const ROW_SX = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) auto auto' },
  alignItems: 'center',
  columnGap: 2,
  rowGap: 0.5,
  py: 1.5,
  borderTop: 1,
  borderColor: 'divider',
  fontVariantNumeric: 'tabular-nums',
  '&:first-of-type': { borderTop: 0, pt: 0 },
  '&:last-of-type': { pb: 0 },
};
const NAME_SX = { fontWeight: 600, overflowWrap: 'anywhere' };
const PRICE_SX = { fontWeight: 600, whiteSpace: 'nowrap' };
const ACTION_SX = { justifySelf: { xs: 'stretch', sm: 'end' } };
export const OFFERS_SECTION_ACTION_SX = { width: { xs: '100%', sm: 'auto' } };
const SUB_HEAD_SX = { fontWeight: 600, mt: 2, mb: 1 };

function OfferRow({ name, details = [], price, action }) {
  return (
    <Box sx={ROW_SX}>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" component="div" sx={NAME_SX}>{name}</Typography>
        {details.map((detail) => (
          <Typography key={detail} variant="body2" component="div" color="text.secondary">{detail}</Typography>
        ))}
      </Box>
      <Typography variant="body2" component="div" sx={PRICE_SX}>{price}</Typography>
      <Box sx={ACTION_SX}>{action}</Box>
    </Box>
  );
}

/** The catalogue in the chosen currency. `memberTeamName` is set when the user is a member of a team. */
export function OffersSection({ me, currency, onCurrency, featureLabels = {}, memberTeamName = null, onBuy, sx }) {
  const { t, i18n } = useTranslation();

  if (!hasOffers(me)) {
    return (
      <BillingCard title={t('Billing.OFFERS_TITLE')} sx={sx}>
        <BillingLine muted label={t('Billing.NO_OFFERS')} />
      </BillingCard>
    );
  }

  const count = (value) => formatCount(value, i18n.language);
  const money = (row) => formatMoney(priceOf(row, currency), currency, i18n.language);
  const priced = (row) => row !== null && priceOf(row, currency) !== null;
  const { personal, team, packages } = offersOf(me);
  const blocked = subscriptionBlocksPurchase(me);
  const live = blocked ? subscriptionOf(me) : null;
  const cancelled = live?.status === PURCHASE_STATUSES.CANCEL_SCHEDULED;
  const subscriptions = [personal, team].filter(priced);
  const packageRows = packages.filter(priced);

  const select = (
    <Select
      native
      size="small"
      value={currency}
      onChange={(event) => onCurrency(event.target.value)}
      inputProps={{ 'aria-label': t('Billing.CURRENCY') }}
    >
      {CURRENCIES.map((code) => <option key={code} value={code}>{code.toUpperCase()}</option>)}
    </Select>
  );

  return (
    <BillingCard title={t('Billing.OFFERS_TITLE')} actions={select} sx={sx}>
      <Box>
        {subscriptions.map((row) => {
          const isTeam = row.kind === PURCHASE_KINDS.TEAM;
          const memberBlock = isTeam && memberTeamName !== null;
          const summary = [
            Number.isFinite(row.tokens) ? t('Billing.TOKENS_MONTHLY', { tokens: count(row.tokens) }) : null,
            isTeam && Number.isFinite(row.max_members) ? t('Billing.OFFER_MAX_MEMBERS', { max: count(row.max_members) }) : null,
            ...(row.features ?? []).map((key) => featureLabels[key]),
          ].filter(Boolean).join(' · ');
          const name = subscriptionName(t, { kind: row.kind, product: row });
          return (
            <OfferRow
              key={row.id}
              name={name}
              details={[summary, memberBlock ? t('Billing.TEAM_OFFER_MEMBER_HINT', { team: memberTeamName }) : null].filter(Boolean)}
              price={t('Billing.PRICE_PER_MONTH', { price: money(row) })}
              action={live?.kind === row.kind ? (
                <SoftChip
                  tone={cancelled ? 'warning' : 'success'}
                  icon={false}
                  label={t(cancelled ? 'Billing.STATUS_CANCELLED' : 'Billing.STATUS_ACTIVE')}
                />
              ) : (
                <Button
                  variant="contained"
                  sx={OFFERS_SECTION_ACTION_SX}
                  disabled={blocked || memberBlock}
                  aria-label={t('Billing.SUBSCRIBE_NAMED', { name })}
                  onClick={() => onBuy(row)}
                >
                  {t('Billing.SUBSCRIBE')}
                </Button>
              )}
            />
          );
        })}
        {packageRows.length ? (
          <Typography variant="body2" component="h3" sx={SUB_HEAD_SX}>{t('Billing.TOKEN_PACKAGES')}</Typography>
        ) : null}
        {packageRows.map((row) => {
          const name = Number.isFinite(row.tokens) ? t('Billing.TEAM_TOKENS', { tokens: count(row.tokens) }) : row.name;
          return (
            <OfferRow
              key={row.id}
              name={name}
              price={money(row)}
              action={(
                <Button
                  variant="outlined"
                  sx={OFFERS_SECTION_ACTION_SX}
                  aria-label={t('Billing.BUY_NAMED', { name })}
                  onClick={() => onBuy(row)}
                >
                  {t('Billing.BUY')}
                </Button>
              )}
            />
          );
        })}
      </Box>
    </BillingCard>
  );
}

export default OffersSection;
