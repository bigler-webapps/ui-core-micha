import React, { useState } from 'react';
import { Alert, Box, Button, Card, FormControlLabel, Radio, RadioGroup, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { formatTeamInstant, formatPrice, formatTokens } from './format';

export const TEAM_OFFER_CARD_SX = { borderColor: 'divider', width: { xs: '100%', sm: 'calc(50% - 8px)' } };
export const TEAM_OFFER_SELECTED_CARD_SX = { borderColor: 'primary.main', width: { xs: '100%', sm: 'calc(50% - 8px)' } };
export const TEAM_OFFER_LABEL_SX = { m: 0, p: 2, width: '100%', alignItems: 'flex-start' };

const validOffer = (o) => o && typeof o.id === 'string' && o.id && typeof o.name === 'string' && o.name && ['month', 'year'].includes(o.interval) && Number.isSafeInteger(o.seats) && o.seats > 0 && Number.isSafeInteger(o.monthlyTokens) && o.monthlyTokens > 0 && o.prices && Number.isSafeInteger(o.prices.chf) && o.prices.chf > 0;
const validPrice = (value) => Number.isSafeInteger(value) && value > 0;

export function TeamOfferView({ view, onCheckout }) {
  return <TeamOfferSelection key={view.contextId} view={view} onCheckout={onCheckout} />;
}

function TeamOfferSelection({ view, onCheckout }) {
  const { t, i18n } = useTranslation();
  const intervals = ['month', 'year'].filter((key) => view.offers.some((o) => o.interval === key));
  const [preferred, setInterval] = useState(view.initialInterval);
  const interval = intervals.includes(preferred) ? preferred : intervals[0];
  const [currency, setCurrency] = useState('chf');
  const [selected, setSelected] = useState(() => {
    const initial = view.offers.find((o) => o.interval === interval && o.id === view.initialTeamOffer);
    return initial ? JSON.stringify(initial) : null;
  });
  const rows = Array.isArray(view.offers) ? view.offers.filter(validOffer).filter((o) => o.interval === interval) : [];
  const matches = rows.filter((o) => JSON.stringify(o) === selected && rows.filter((candidate) => candidate.id === o.id).length === 1);
  const chosen = matches.length === 1 ? matches[0] : null;
  const enabled = view.authorized === true && typeof view.contextId === 'string' && !!view.contextId && view.eligible === true && view.busy !== true && typeof onCheckout === 'function';
  const suffix = interval === 'year' ? 'Billing.PER_YEAR' : 'Billing.PER_MONTH';
  return <Stack spacing={2}>
    <Typography variant="h5">{t('Billing.TEAM_OFFER_TITLE', { team: view.teamName || '' })}</Typography>
    <Typography color="text.secondary">{t('Billing.TEAM_OFFER_SUBTITLE')}</Typography>
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      <ToggleButtonGroup disabled={view.busy} exclusive value={interval} aria-label={t('Billing.PLAN_INTERVAL')} onChange={(_, v) => { if (v) { setInterval(v); setSelected(null); } }}><ToggleButton disabled={!intervals.includes('month')} value="month">{t('Billing.MONTHLY')}</ToggleButton><ToggleButton disabled={!intervals.includes('year')} value="year">{t('Billing.YEARLY')}</ToggleButton></ToggleButtonGroup>
      <ToggleButtonGroup disabled={view.busy} exclusive value={currency} aria-label={t('Billing.CURRENCY')} onChange={(_, v) => { if (v) { setCurrency(v); if (!validPrice(chosen?.prices[v])) setSelected(null); } }}><ToggleButton value="chf">CHF</ToggleButton><ToggleButton value="eur">EUR</ToggleButton></ToggleButtonGroup>
    </Stack>
    <RadioGroup row aria-label={t('Billing.PLANS')} value={chosen ? JSON.stringify(chosen) : ''} onChange={(e) => setSelected(e.target.value)} sx={{ gap: 2 }}>
      {rows.map((o, index) => <Card variant="outlined" key={`${o.id}-${index}`} sx={chosen === o ? TEAM_OFFER_SELECTED_CARD_SX : TEAM_OFFER_CARD_SX}><FormControlLabel value={JSON.stringify(o)} disabled={!validPrice(o.prices[currency]) || rows.filter((candidate) => candidate.id === o.id).length !== 1 || view.busy === true} control={<Radio />} sx={TEAM_OFFER_LABEL_SX} disableTypography label={<Stack spacing={1} sx={{ overflowWrap: 'anywhere' }}><Typography variant="h6">{o.name} · {t('Billing.SEATS', { count: o.seats })}</Typography><Typography>{validPrice(o.prices[currency]) ? `${formatPrice(o.prices[currency], i18n.language, currency)} ${t(suffix)}` : t('Billing.CURRENCY_UNAVAILABLE')}</Typography><Typography>{t('Billing.TOKENS_MONTHLY', { tokens: formatTokens(o.monthlyTokens, i18n.language) })}</Typography></Stack>} /></Card>)}
    </RadioGroup>
    {rows.length === 0 && <Alert severity="info">{t('Billing.TEAM_OFFERS_EMPTY')}</Alert>}
    {chosen && validPrice(chosen.prices[currency]) && <Stack spacing={1}>
      <Typography variant="subtitle1">{formatPrice(chosen.prices[currency], i18n.language, currency)} {t(suffix)}</Typography>
      <Typography>{t(interval === 'year' ? 'Billing.TEAM_YEAR_TERMS' : 'Billing.TEAM_MONTH_TERMS')}</Typography>
      <Typography color="text.secondary">{t('Billing.TEAM_EXPIRY')}</Typography>
    </Stack>}
    <Button variant="contained" disabled={!enabled || !chosen || !validPrice(chosen.prices[currency])} onClick={() => { if (enabled && chosen && validPrice(chosen.prices[currency])) onCheckout({ id: chosen.id, interval, currency, contextId: view.contextId }); }}>{t('Billing.CONTINUE_TO_PAYMENT')}</Button>
  </Stack>;
}

export function TeamContractView({ view, onManage, onCancel }) {
  const { t, i18n } = useTranslation();
  const ending = view.status === 'ending';
  const instant = ending ? view.endDate : (view.renewalDate ?? view.endDate);
  const date = formatTeamInstant(instant, i18n.language);
  const valid = typeof view.teamName === 'string' && !!view.teamName && typeof view.planName === 'string' && !!view.planName && ['month', 'year'].includes(view.interval) && ['chf', 'eur'].includes(view.currency) && validPrice(view.amount) && Number.isSafeInteger(view.seats) && view.seats > 0 && Number.isSafeInteger(view.monthlyTokens) && view.monthlyTokens > 0 && ['active', 'ending'].includes(view.status) && !!date;
  if (!valid) return <Alert severity="error">{t('Billing.TEAM_UNAVAILABLE')}</Alert>;
  const amount = formatPrice(view.amount, i18n.language, view.currency);
  const rows = [
    ['Billing.TEAM_ROW_SEATS', view.seats],
    ['Billing.TEAM_ROW_PAYMENT', t(view.interval === 'year' ? 'Billing.TEAM_PAY_YEAR' : 'Billing.TEAM_PAY_MONTH', { amount })],
    ['Billing.TEAM_ROW_CREDIT', t('Billing.TEAM_CREDIT_VALUE', { tokens: formatTokens(view.monthlyTokens, i18n.language) })],
    [ending ? 'Billing.TEAM_ROW_END' : 'Billing.TEAM_ROW_RENEWAL', <time dateTime={instant}>{date}</time>],
  ];
  return <Stack spacing={2.5} sx={{ maxWidth: 640, mx: 'auto', width: '100%', overflowWrap: 'anywhere' }}>
    <Stack spacing={0.5}>
      <Typography variant="h5" component="h2">{view.teamName} · {view.planName}</Typography>
      <Typography color="text.secondary">{t(ending ? 'Billing.TEAM_ENDING_STATUS' : 'Billing.TEAM_ACTIVE')}</Typography>
    </Stack>
    <Box component="dl" sx={{ m: 0 }}>
      {rows.map(([key, value]) => <Box key={key} sx={{
        display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline',
        columnGap: 2, rowGap: 0.5, py: 1.5, borderBottom: 1, borderColor: 'divider',
      }}>
        <Typography component="dt" color="text.secondary">{t(key)}</Typography>
        <Typography component="dd" sx={{ m: 0, fontWeight: 600 }}>{value}</Typography>
      </Box>)}
    </Box>
    <Typography>{t(ending ? 'Billing.TEAM_NO_RENEWAL' : 'Billing.TEAM_CONTINUED_CREDIT')}</Typography>
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
      <Button variant="contained" disabled={view.authorized !== true || view.busy === true || typeof onManage !== 'function'}
        onClick={onManage}>{t('Billing.MANAGE')}</Button>
      {!ending && <Button variant="outlined" disabled={view.authorized !== true || view.busy === true || typeof onCancel !== 'function'}
        onClick={onCancel}>{t('Billing.TEAM_CANCEL_END')}</Button>}
    </Stack>
  </Stack>;
}
