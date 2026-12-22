import React from 'react';
import { Box, Button, Chip } from '@mui/material';
import { useTranslation } from 'react-i18next';
import SoftChip from '../../components/SoftChip';
import { BillingCard, BillingLine } from '../BillingCard';
import { formatCount, formatDate } from '../format';
import { PURCHASE_KINDS, PURCHASE_STATUSES } from '../wire';

const ACTIONS_SX = { display: 'flex', flexWrap: 'wrap', gap: 1 };

// A refunded purchase has no date line: the purchase row carries no refund date.
const STATUSES = {
  [PURCHASE_STATUSES.ACTIVE]: { label: 'Billing.STATUS_ACTIVE', tone: 'success', date: 'Billing.SUB_RENEWS' },
  [PURCHASE_STATUSES.CANCEL_SCHEDULED]: { label: 'Billing.STATUS_CANCELLED', tone: 'warning', date: 'Billing.SUB_CANCELLED_AT' },
  [PURCHASE_STATUSES.ENDED]: { label: 'Billing.STATUS_ENDED', date: 'Billing.SUB_ENDED_ON' },
  [PURCHASE_STATUSES.REFUNDED]: { label: 'Billing.STATUS_REFUNDED' },
};

export const subscriptionName = (t, { kind, product }) => product?.name
  ?? t(kind === PURCHASE_KINDS.TEAM ? 'Billing.SUB_TEAM' : 'Billing.SUB_PERSONAL');

/** The user's running or last subscription, with cancel and resume in the app. */
export function SubscriptionCard({ subscription, team,resuming = false, onManageTeam, onCancel, onResume, sx }) {
  const { t, i18n } = useTranslation();
  const { kind, status, periodEnd, product } = subscription;
  const view = STATUSES[status];
  const isTeam = kind === PURCHASE_KINDS.TEAM;
  const active = status === PURCHASE_STATUSES.ACTIVE;
  const live = active || status === PURCHASE_STATUSES.CANCEL_SCHEDULED;
  const count = (value) => formatCount(value, i18n.language);
  const members = isTeam && team?.role === 'payer' ? 1 + (team.members?.length ?? 0) : null;
  const badge = view.tone
    ? <SoftChip tone={view.tone} icon={false} label={t(view.label)} />
    : <Chip size="small" label={t(view.label)} />;

  return (
    <BillingCard title={subscriptionName(t, subscription)} status={badge} label={t('Billing.SUB_CARD')} sx={sx}>
      <Box>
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
        {view.date ? <BillingLine label={t(view.date)} value={formatDate(periodEnd, i18n.language)} /> : null}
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
