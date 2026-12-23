import React from 'react';
import { Box } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { formatCount, formatDate, formatMoney } from '../format';
import { PURCHASE_KINDS, PURCHASE_STATUSES } from '../wire';
import { PanelBlock, PanelFact, PanelFacts, PanelStatus } from './AccessPanel';
import { PanelButton } from './PanelButton';

const ACTIONS_SX = { display: 'flex', flexWrap: 'wrap', gap: 1 };

const STATUSES = {
  [PURCHASE_STATUSES.ACTIVE]: { label: 'Billing.STATUS_ACTIVE', tone: 'success', date: 'Billing.SUB_RENEWS' },
  [PURCHASE_STATUSES.CANCEL_SCHEDULED]: { label: 'Billing.STATUS_CANCELLED', tone: 'warning', date: 'Billing.SUB_CANCELLED_AT' },
  [PURCHASE_STATUSES.ENDED]: { label: 'Billing.STATUS_ENDED', date: 'Billing.SUB_ENDED_ON' },
  [PURCHASE_STATUSES.REFUNDED]: { label: 'Billing.STATUS_REFUNDED', date: 'Billing.SUB_REFUNDED_ON' },
};

export const subscriptionName = (t, { kind, product }) => product?.name
  ?? t(kind === PURCHASE_KINDS.TEAM ? 'Billing.SUB_TEAM' : 'Billing.SUB_PERSONAL');

/**
 * The user's running or last subscription in the access panel, with cancel and resume in the app.
 * With `byOwner` the seats stand in their own section, so the members and the way to the team are left out.
 * `afterEnd` says what follows the end, if anything is to be said.
 */
export function SubscriptionCard({
  subscription, team, byOwner = false, titleRef, resuming = false, onColour = false, afterEnd = null,
  onManageTeam, onCancel, onResume,
}) {
  const { t, i18n } = useTranslation();
  const { kind, status, periodEnd, refundedAt, currency, amountMinor, product } = subscription;
  const view = STATUSES[status];
  const isTeam = kind === PURCHASE_KINDS.TEAM;
  const active = status === PURCHASE_STATUSES.ACTIVE;
  const live = active || status === PURCHASE_STATUSES.CANCEL_SCHEDULED;
  const count = (value) => formatCount(value, i18n.language);
  const members = !byOwner && isTeam && team?.role === 'payer' ? 1 + (team.members?.length ?? 0) : null;
  // What was paid, from the purchase row in hundredths; the catalogue may have changed its price since.
  const paid = Number.isInteger(amountMinor) ? formatMoney(amountMinor / 100, currency, i18n.language) : '';
  const date = formatDate(status === PURCHASE_STATUSES.REFUNDED ? refundedAt : periodEnd, i18n.language);

  return (
    <PanelBlock
      label={t('Billing.SUB_CARD')}
      // A focus target for the page once an action has removed its control.
      title={<span ref={titleRef} tabIndex={-1}>{subscriptionName(t, subscription)}</span>}
      status={<PanelStatus onColour={onColour} tone={view.tone} label={t(view.label)} />}
    >
      <PanelFacts>
        {paid ? <PanelFact label={t('Billing.SUB_PRICE')} value={t('Billing.PRICE_PER_MONTH', { price: paid })} /> : null}
        {Number.isFinite(product?.tokens) ? (
          <PanelFact label={t('Billing.SUB_CREDIT')} value={t('Billing.TOKENS_MONTHLY', { tokens: count(product.tokens) })} />
        ) : null}
        {members === null ? null : (
          <PanelFact
            label={t('Billing.TEAM_MEMBERS')}
            value={Number.isFinite(team.max_members)
              ? t('Billing.TEAM_MEMBERS_OF', { used: count(members), max: count(team.max_members) })
              : count(members)}
          />
        )}
        {date ? <PanelFact label={t(view.date)} value={date} /> : null}
        {/* A cancelled subscription also says what follows its end, in the words of the question before cancelling. */}
        {status === PURCHASE_STATUSES.CANCEL_SCHEDULED && afterEnd ? <PanelFact label={afterEnd} /> : null}
        {live ? <PanelFact label={t('Billing.REFUND_VIA_STRIPE')} /> : null}
      </PanelFacts>
      {live ? (
        <Box sx={ACTIONS_SX}>
          {!byOwner && isTeam && onManageTeam ? (
            <PanelButton onColour={onColour} onClick={() => onManageTeam()}>{t('Billing.SUB_MANAGE_TEAM')}</PanelButton>
          ) : null}
          {active ? (
            <PanelButton onColour={onColour} onClick={onCancel}>{t('Billing.SUB_CANCEL')}</PanelButton>
          ) : (
            <PanelButton main onColour={onColour} disabled={resuming} onClick={onResume}>{t('Billing.SUB_RESUME')}</PanelButton>
          )}
        </Box>
      ) : null}
    </PanelBlock>
  );
}

export default SubscriptionCard;
