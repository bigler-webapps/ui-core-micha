import React from 'react';
import { Box, Button, Card, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { BillingCard, BillingLine } from '../BillingCard';
import { hasOffers, offersOf, priceOf, subscriptionBlocksPurchase, subscriptionOf } from '../billingState';
import { formatCount, formatMoney } from '../format';
import { offerHoursLine } from './offerHours';
import { OtherSubscription } from './OtherSubscription';
import { PageSection } from './PageSection';
import { PlanChoice } from './PlanChoice';

const PACKS_SX = { display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: { xs: 1.5, sm: 2 } };
const PACK_SX = {
  display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 2, rowGap: 0.5,
  py: 1.75, pl: 2.5, pr: 2, fontVariantNumeric: 'tabular-nums',
};
const NAME_SX = { fontWeight: 600, overflowWrap: 'anywhere' };
const PRICE_SX = { fontWeight: 600, gridColumn: '1 / -1' };
export const OFFERS_SECTION_ACTION_SX = { width: { xs: '100%', sm: 'auto' } };
const HINT_SX = { mt: 1.25 };

/**
 * What can be bought, in the chosen currency: subscriptions to choose, token packages, and the other subscription.
 * `memberTeamName` is set for a member of a team, `holdsSeat` for the holder of a seat. `accessHint` says before a
 * purchase that tokens alone give no access. `plansReady` is false while it is unknown which plans may be offered.
 */
export function OffersSection({
  me, currency, byOwner = false, memberTeamName = null, holdsSeat = false, accessHint = null, plansReady = true,
  onBuy, sx,
}) {
  const { t, i18n } = useTranslation();

  if (!hasOffers(me)) {
    return (
      <BillingCard title={t('Billing.OFFERS_TITLE')} sx={sx}>
        <BillingLine muted label={t('Billing.NO_OFFERS')} />
      </BillingCard>
    );
  }

  const count = (value) => formatCount(value, i18n.language);
  const priced = (row) => row !== null && priceOf(row, currency) !== null;
  const { personal, team, packages } = offersOf(me);
  const live = subscriptionBlocksPurchase(me) ? subscriptionOf(me) : null;
  const subscriptions = [personal, team].filter(priced);
  const others = live ? subscriptions.filter((row) => row.kind !== live.kind) : [];
  const packageRows = packages.filter(priced);
  const subscription = subscriptionOf(me);

  return (
    <>
      {!live && !holdsSeat && plansReady && subscriptions.length ? (
        <PlanChoice
          rows={subscriptions}
          me={me}
          currency={currency}
          byOwner={byOwner}
          memberTeamName={memberTeamName}
          main={subscription !== null}
          onBuy={onBuy}
        />
      ) : null}
      {packageRows.length ? (
        <PageSection title={t('Billing.PACKS_TITLE')}>
          <Box sx={PACKS_SX}>
            {packageRows.map((row) => {
              const name = Number.isFinite(row.tokens) ? t('Billing.TEAM_TOKENS', { tokens: count(row.tokens) }) : row.name;
              const hours = offerHoursLine(t, i18n.language, me, row.tokens);
              return (
                <Card key={row.id} variant="outlined">
                  <Box sx={PACK_SX}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle1" component="h3" sx={NAME_SX}>{name}</Typography>
                      {hours ? <Typography variant="body2" component="div" color="text.secondary">{hours}</Typography> : null}
                    </Box>
                    <Button
                      variant="outlined"
                      sx={OFFERS_SECTION_ACTION_SX}
                      aria-label={t('Billing.BUY_NAMED', { name })}
                      onClick={() => onBuy(row)}
                    >
                      {t('Billing.BUY')}
                    </Button>
                    <Typography variant="body1" component="div" sx={PRICE_SX}>
                      {formatMoney(priceOf(row, currency), currency, i18n.language)}
                    </Typography>
                  </Box>
                </Card>
              );
            })}
          </Box>
          {accessHint ? <Typography variant="body2" color="text.secondary" sx={HINT_SX}>{accessHint}</Typography> : null}
        </PageSection>
      ) : null}
      {live?.renewalFailed && subscriptions.length && plansReady ? (
        <PageSection title={t('Billing.PLANS_TITLE')}>
          <Typography variant="body2" color="text.secondary">{t('Billing.OFFERS_PAY_OR_CANCEL')}</Typography>
        </PageSection>
      ) : null}
      {!live?.renewalFailed && others.length && plansReady ? (
        <OtherSubscription me={me} rows={others} live={live} currency={currency} byOwner={byOwner} />
      ) : null}
      {holdsSeat && !live ? (
        <PageSection title={t('Billing.SEAT_OWN_TITLE')}>
          <Typography variant="body2" color="text.secondary">{t('Billing.SEAT_OWN_BODY')}</Typography>
        </PageSection>
      ) : null}
    </>
  );
}

export default OffersSection;
