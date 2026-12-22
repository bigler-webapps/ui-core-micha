import React from 'react';
import { Box, Button, Chip } from '@mui/material';
import { useTranslation } from 'react-i18next';
import SoftChip from '../../components/SoftChip';
import { BillingCard, BillingLine } from '../BillingCard';
import { formatCount, formatDate, formatMoney } from '../format';
import { PURCHASE_KINDS, PURCHASE_STATUSES } from '../wire';

const ACTIONS_SX = { display: 'flex', flexWrap: 'wrap', gap: 1 };

const STATUSES = {
  [PURCHASE_STATUSES.ACTIVE]: { label: 'Billing.STATUS_ACTIVE', tone: 'success', date: 'Billing.SUB_RENEWS' },
  [PURCHASE_STATUSES.CANCEL_SCHEDULED]: { label: 'Billing.STATUS_CANCELLED', tone: 'warning', date: 'Billing.SUB_CANCELLED_AT' },
  [PURCHASE_STATUSES.ENDED]: { label: 'Billing.STATUS_ENDED', date: 'Billing.SUB_ENDED_ON' },
  [PURCHASE_STATUSES.REFUNDED]: { label: 'Billing.STATUS_REFUNDED', date: 'Billing.SUB_REFUNDED_ON' },
};

export const subscriptionName = (t, { kind, product }) => product?.name
  ?? t(kind === PURCHASE_KINDS.TEAM ? 'Billing.SUB_TEAM' : 'Billing.SUB_PERSONAL');

/** The user's running or last subscription, with cancel and resume in the app. */
export function SubscriptionCard({ subscription, team, titleRef, resuming = false, onManageTeam, onCancel, onResume, sx }) {
  const { t, i18n } = useTranslation();
  const { kind, status, periodEnd, refundedAt, currency, amountMinor, product } = subscription;
  const view = STATUSES[status];
  const isTeam = kind === PURCHASE_KINDS.TEAM;
  const active = status === PURCHASE_STATUSES.ACTIVE;
  const live = active || status === PURCHASE_STATUSES.CANCEL_SCHEDULED;
  const count = (value) => formatCount(value, i18n.language);
  const members = isTeam && team?.role === 'payer' ? 1 + (team.members?.length ?? 0) : null;
  // What was paid, from the purchase row in hundredths; the catalogue may have changed its price since.
  const paid = Number.isInteger(amountMinor) ? formatMoney(amountMinor / 100, currency, i18n.language) : '';
  const date = formatDate(status === PURCHASE_STATUSES.REFUNDED ? refundedAt : periodEnd, i18n.language);
  const badge = view.tone
    ? <SoftChip tone={view.tone} icon={false} label={t(view.label)} />
    : <Chip size="small" label={t(view.label)} />;

  return (
    <BillingCard
      // A focus target for the page once an action has removed its control.
      title={<span ref={titleRef} tabIndex={-1}>{subscriptionName(t, subscription)}</span>}
      status={badge}
      label={t('Billing.SUB_CARD')}
      sx={sx}
    >
      <Box>
        {paid ? <BillingLine label={t('Billing.SUB_PRICE')} value={t('Billing.PRICE_PER_MONTH', { price: paid })} /> : null}
        {Number.isFinite(product?.tokens) ? (
          <BillingLine label={t('Billing.SUB_CREDIT')} value={t('Billing.TOKENS_MONTHLY', { tokens: count(product.tokens) })} />
        ) : null}
        {members === null ? null : (
          <BillingLine
            label={t('Billing.TEAM_MEMBERS')}
            value={Number.isFinite(team.max_members)
              ? t('Billing.TEAM_MEMBERS_OF', { used: count(members), max: count(team.max_members) })
              : count(members)}
          />
        )}
        {date ? <BillingLine label={t(view.date)} value={date} /> : null}
        {live ? <BillingLine muted label={t('Billing.REFUND_VIA_STRIPE')} /> : null}
        {live ? (
          <BillingLine>
            <Box sx={ACTIONS_SX}>
              {isTeam && onManageTeam ? (
                <Button size="small" variant="outlined" onClick={() => onManageTeam()}>{t('Billing.SUB_MANAGE_TEAM')}</Button>
              ) : null}
              {active ? (
                <Button size="small" variant="outlined" onClick={onCancel}>{t('Billing.SUB_CANCEL')}</Button>
              ) : (
                <Button size="small" variant="outlined" disabled={resuming} onClick={onResume}>{t('Billing.SUB_RESUME')}</Button>
              )}
            </Box>
          </BillingLine>
        ) : null}
      </Box>
    </BillingCard>
  );
}

export default SubscriptionCard;
