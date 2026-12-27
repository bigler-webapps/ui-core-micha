// What is left: the second side of the access panel.
import React from 'react';
import { Box, LinearProgress, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { BillingNotice } from '../BillingCard';
import { offersOf, trialOf } from '../billingState';
import { formatCount, formatDate } from '../format';
import { PURCHASE_KINDS, PURCHASE_STATUSES } from '../wire';
import { ownBalanceParts, sharedBalance, sharedPlanTokens } from './balanceParts';

const SIDE_SX = { px: { xs: 2, sm: 3 }, py: { xs: 1, sm: 1 }, minWidth: 0 };
const HEAD_SX = { fontWeight: 600, pt: 1.5 };
const NOTICE_SX = { mt: 1.5 };
const METER_SX = { py: 2, borderTop: 1, borderColor: 'divider', '&:first-of-type': { borderTop: 0, pt: 1 } };
const LABEL_SX = { fontWeight: 500 };
const VALUE_SX = { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 0.75, fontVariantNumeric: 'tabular-nums' };
const FIRST_NUMBER_SX = { fontWeight: 600, fontSize: '2rem', lineHeight: '2.5rem' };
const NUMBER_SX = { fontWeight: 600, fontSize: '1.25rem' };
const BAR_SX = { height: 10, borderRadius: 1.25, my: 1 };

const PART_LABELS = {
  plan: 'Billing.BALANCE_PLAN',
  trial: 'Billing.BALANCE_TRIAL',
  bought: 'Billing.BALANCE_BOUGHT',
  own: 'Billing.BALANCE_OWN',
  total: 'Billing.BALANCE_OWN',
};

// A pending purchase has never granted tokens.
const hasHadTokens = (me) => (me.purchases ?? []).some((row) => row.status !== PURCHASE_STATUSES.PENDING)
  || ['used', 'active'].includes(trialOf(me)?.state);

function Meter({ label, amount, total, notes, first }) {
  const { t, i18n } = useTranslation();
  const count = (value) => formatCount(value, i18n.language);
  return (
    <Box sx={METER_SX}>
      <Typography variant="body2" component="h3" color="text.secondary" sx={LABEL_SX}>{label}</Typography>
      <Box sx={VALUE_SX}>
        <Typography component="span" sx={first ? FIRST_NUMBER_SX : NUMBER_SX}>
          {t('Billing.TEAM_TOKENS', { tokens: count(amount) })}
        </Typography>
        <Typography variant="body2" component="span" color="text.secondary">
          {[total === null ? null : t('Billing.BALANCE_OF', { total: count(total) }), t('Billing.BALANCE_LEFT')].filter(Boolean).join(' ')}
        </Typography>
      </Box>
      {/* Decoration: the figures stand in the text above. */}
      {total === null || total <= 0 ? null : (
        <LinearProgress aria-hidden="true" variant="determinate" value={Math.min(100, Math.max(0, (amount / total) * 100))} sx={BAR_SX} />
      )}
      {notes.map((note) => (
        <Typography key={note} variant="body2" component="div" color="text.secondary">{note}</Typography>
      ))}
    </Box>
  );
}

/**
 * The token balance of someone who pays with tokens, split into what served data can tell apart.
 * `teamReady` is false while the team answer is missing; then nothing is said about the access.
 */
export function BalanceSection({ me, subscription, team, byOwner = false, hasAccess = false, teamReady = true }) {
  const { t, i18n } = useTranslation();
  const count = (value) => formatCount(value, i18n.language);
  const date = (value) => formatDate(value, i18n.language);
  const trial = trialOf(me);
  const running = subscription?.status === PURCHASE_STATUSES.ACTIVE;
  const cancelled = subscription?.status === PURCHASE_STATUSES.CANCEL_SCHEDULED;
  const isPayer = team?.role === 'payer';
  // Without seats the members' part of the page already names the shared balance of a member.
  const showShared = Number.isFinite(team?.pool_balance) && (isPayer || (byOwner && team.role === 'member'));
  const shared = showShared ? sharedBalance(me, subscription, team.pool_balance) : null;
  const empty = me.balance === 0 && hasHadTokens(me) && !(shared?.amount > 0);
  // A credit is announced only for a renewal that lies ahead and is not failed.
  const renews = running && !subscription.renewalFailed && subscription.periodAhead;
  const endsAhead = cancelled && subscription.periodAhead;
  const nextCredit = renews && subscription.periodEnd
    ? t('Billing.BALANCE_EMPTY_NEXT', { date: date(subscription.periodEnd) })
    : null;

  const sharedNotes = () => {
    const notes = [];
    if (isPayer && renews && subscription.periodEnd) {
      const tokens = sharedPlanTokens(me, subscription);
      notes.push(tokens === null
        ? t('Billing.BALANCE_NEXT', { date: date(subscription.periodEnd) })
        : t('Billing.BALANCE_NEW_AMOUNT', { tokens: count(tokens), date: date(subscription.periodEnd) }));
    }
    if (isPayer && endsAhead && subscription.periodEnd) {
      notes.push(t('Billing.BALANCE_SHARED_ENDS', { date: date(subscription.periodEnd) }));
    }
    // Without projects counted by their owner it is not the payer's projects that the balance counts in.
    if (byOwner && isPayer && (running || cancelled)) notes.push(t('Billing.BALANCE_SHARED_PAYER'));
    if (!isPayer) notes.push(t('Billing.BALANCE_SHARED_MEMBER', { payer: team.payer_name }));
    return notes;
  };

  const parts = ownBalanceParts(me, {
    monthlyPlan: (running || cancelled) && subscription.kind === PURCHASE_KINDS.PERSONAL,
    trialRunning: trial?.state === 'active',
  });

  const expiryNotes = (part) => {
    if (part.amount <= 0) return [];
    if (part.expiring.length === 0) return part.lasting >= part.amount ? [t('Billing.BALANCE_NEVER')] : [];
    // The undivided balance keeps one line per date; a single part names its one date.
    if (part.key !== 'total' && part.expiring.length === 1 && part.lasting === 0) {
      return [t('Billing.BALANCE_EXPIRES', { date: date(part.expiring[0].date) })];
    }
    const lines = part.expiring.map((entry) => t('Billing.BALANCE_EXPIRING', { tokens: count(entry.amount), date: date(entry.date) }));
    return part.lasting > 0 ? [...lines, t('Billing.BALANCE_REST_NEVER')] : lines;
  };

  const planNotes = (part) => {
    if (part.key !== 'plan' || !renews || !subscription.periodEnd || empty) return [];
    const tokens = subscription.product?.tokens;
    return [Number.isFinite(tokens)
      ? t('Billing.BALANCE_NEW_AMOUNT', { tokens: count(tokens), date: date(subscription.periodEnd) })
      : t('Billing.BALANCE_NEXT', { date: date(subscription.periodEnd) })];
  };

  // Tokens alone give no access: what the balance waits for.
  const accessNote = () => {
    if (!teamReady || hasAccess) return null;
    if (subscription) return t('Billing.BALANCE_RESTS_AGAIN');
    if (trial?.state === 'available') {
      if (me.balance > 0) return t('Billing.BALANCE_WAIT');
      const tokens = offersOf(me).trial?.tokens;
      return Number.isFinite(tokens) ? t('Billing.BALANCE_TRIAL_OFFER', { tokens: count(tokens) }) : null;
    }
    return trial?.state === 'used' || me.balance > 0 ? t('Billing.BALANCE_RESTS') : null;
  };

  // When own tokens pay, said once for all parts and only where projects count by their owner and a shared balance
  // is shown.
  let ownWhen = null;
  if (shared && byOwner) {
    if (isPayer && (running || cancelled)) ownWhen = t('Billing.BALANCE_OWN_PAYER');
    else if (team.role === 'member') ownWhen = t('Billing.BALANCE_OWN_MEMBER');
  }

  // The sentence stands beside an expiry statement: on the first part that has one, else on the first part.
  const whenIndex = Math.max(0, parts.findIndex((part) => expiryNotes(part).length > 0));

  const meters = [
    ...(shared ? [{ key: 'shared', label: t('Billing.BALANCE_SHARED'), amount: shared.amount, total: shared.total, notes: sharedNotes() }] : []),
    ...parts.map((part, index) => ({
      key: part.key,
      label: t(PART_LABELS[part.key]),
      amount: part.amount,
      total: part.total,
      notes: [
        ...expiryNotes(part),
        ...planNotes(part),
        index === whenIndex ? ownWhen : null,
        index === parts.length - 1 ? accessNote() : null,
      ].filter(Boolean),
    })),
  ];

  return (
    <Box component="section" aria-label={t('Billing.BALANCE_TITLE')} sx={SIDE_SX}>
      <Typography variant="subtitle1" component="h2" sx={HEAD_SX}>{t('Billing.BALANCE_TITLE')}</Typography>
      {empty ? (
        <Box sx={NOTICE_SX}>
          <BillingNotice severity="warning">
            {[t('Billing.BALANCE_EMPTY'), nextCredit].filter(Boolean).join(' · ')}
          </BillingNotice>
        </Box>
      ) : null}
      <Box>
        {meters.map(({ key, ...meter }, index) => <Meter key={key} first={index === 0} {...meter} />)}
      </Box>
    </Box>
  );
}

export default BalanceSection;
