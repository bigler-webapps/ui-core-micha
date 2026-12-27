import React from 'react';
import { Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { formatCount, formatDate } from '../format';
import { PanelBlock, PanelFact, PanelFacts, PanelStatus } from './AccessPanel';
import { PanelButton } from './PanelButton';

const SIZE_SX = { fontWeight: 600 };

/** The free trial: available, active until a date, or already used. `offer` is the trial's catalogue row. */
export function TrialSection({ trial, offer, starting = false, onColour = false, onStart }) {
  const { t, i18n } = useTranslation();
  const count = (value) => formatCount(value, i18n.language);
  const active = trial.state === 'active';
  const used = trial.state === 'used';
  const endedOn = used && Date.parse(trial.endsAt) < Date.now() ? formatDate(trial.endsAt, i18n.language) : '';
  const activeUntil = active && Date.parse(trial.endsAt) > Date.now() ? formatDate(trial.endsAt, i18n.language) : '';
  let status = null;
  if (active) status = <PanelStatus onColour={onColour} tone="success" label={t('Billing.STATUS_ACTIVE')} />;
  if (used) status = <PanelStatus onColour={onColour} label={t('Billing.STATUS_ENDED')} />;

  return (
    <PanelBlock label={t('Billing.TRIAL_TITLE')} title={t('Billing.TRIAL_TITLE')} status={status}>
      {trial.state === 'available' ? (
        <>
          <PanelFacts>
            <Typography variant="body2" component="div" sx={SIZE_SX}>
              {t('Billing.TRIAL_SIZE', { tokens: count(offer.tokens), days: count(offer.duration_days) })}
            </Typography>
            <Typography variant="body2" component="div">{t('Billing.TRIAL_FREE')}</Typography>
          </PanelFacts>
          <PanelButton main onColour={onColour} disabled={starting} onClick={onStart}>{t('Billing.TRIAL_START')}</PanelButton>
        </>
      ) : null}
      {active ? (
        <PanelFacts>
          {activeUntil ? <PanelFact label={t('Billing.TRIAL_ACTIVE_UNTIL')} value={activeUntil} /> : null}
          <PanelFact label={t('Billing.TRIAL_REMAINING')} value={t('Billing.TEAM_TOKENS', { tokens: count(trial.tokensRemaining) })} />
          <PanelFact label={t('Billing.TRIAL_NEXT')} />
        </PanelFacts>
      ) : null}
      {used ? (
        <PanelFacts>
          <PanelFact label={t('Billing.TRIAL_USED')} />
          {endedOn ? <PanelFact label={t('Billing.ENDED_ON', { date: endedOn })} /> : null}
        </PanelFacts>
      ) : null}
    </PanelBlock>
  );
}

export default TrialSection;
