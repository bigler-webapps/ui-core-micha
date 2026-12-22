import React, { useState } from 'react';
import { Box, Button } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { defaultBillingApi } from './api';
import { BillingCard, BillingLine, BillingNotice } from './BillingCard';
import { formatCount } from './format';

const NOTICE_SX = { mb: 1.5 };

/** The "Team" section of a member, with "Team verlassen". */
export function TeamSection({ api = defaultBillingApi, team, projectLabel = (ref) => ref, onLeft, onError, sx }) {
  const { t, i18n } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (team?.role !== 'member') return null;

  const leave = async () => {
    const { name } = team;
    setFailed(false);
    setBusy(true);
    try {
      try {
        await api.leaveTeam();
      } catch {
        if (onError) onError('Billing.TEAM_ERR_LEAVE');
        else setFailed(true);
        return;
      }
      // The button stays busy until the host's reload, if it returns one, has replaced the section.
      await onLeft?.(name);
    } finally {
      setBusy(false);
    }
  };

  const projects = team.projects ?? [];

  return (
    <BillingCard title={t('Billing.TEAM_SECTION_TITLE')} status={t('Billing.TEAM_SECTION_MEMBER')} sx={sx}>
      {failed ? <Box sx={NOTICE_SX}><BillingNotice severity="error">{t('Billing.TEAM_ERR_LEAVE')}</BillingNotice></Box> : null}
      <Box>
        <BillingLine label={t('Billing.TEAM_ROW_NAME')} value={team.name} />
        <BillingLine label={t('Billing.TEAM_PAYER')} value={team.payer_name} />
        <BillingLine label={t('Billing.TEAM_POOL')} value={t('Billing.TEAM_TOKENS', { tokens: formatCount(team.pool_balance, i18n.language) })} />
        <BillingLine
          label={t('Billing.TEAM_ROW_PROJECTS')}
          value={projects.length ? projects.map((ref) => projectLabel(ref)).join(', ') : t('Billing.TEAM_PROJECTS_NONE')}
        />
        <BillingLine>
          <Button size="small" variant="outlined" disabled={busy} onClick={leave}>{t('Billing.TEAM_LEAVE')}</Button>
        </BillingLine>
      </Box>
    </BillingCard>
  );
}

export default TeamSection;
