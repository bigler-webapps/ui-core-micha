import React, { useCallback, useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { defaultBillingApi } from './api';
import { BillingCard, BillingLine, BillingNotice } from './BillingCard';
import { usageOf } from './billingState';
import { errorCode, errorStatus } from './errors';
import { formatCount } from './format';
import { PayingSourceBadge, payingSourceLabel } from './PayingSourceBadge';
import { CapLine } from './subscription/UsageSection';
import { useBilling, useLoad, useTeamData } from './useBilling';

const NOTICE_SX = { mt: 1.5 };
const NO_SOURCES = {};

/**
 * The paying source of one project together with the user's own team, for apps that draw their own UI.
 * `reload` resolves once both answers are in, `error` keeps a failed reload.
 */
export function useProjectSource(api, projectRef) {
  const ref = String(projectRef ?? '').trim();
  const load = useCallback(async () => (ref ? (await api.getTeamSources([ref]))?.sources : NO_SOURCES), [api, ref]);
  const { state: sourceState, data, error: sourceError, refresh: reloadSources } = useLoad(load);
  const sources = data ?? NO_SOURCES;
  const { state: teamState, team, reload: reloadTeam, error: teamError } = useTeamData(api);
  const reload = useCallback(() => Promise.all([reloadSources(), reloadTeam()]), [reloadSources, reloadTeam]);
  const states = [sourceState, teamState];
  let state = 'ready';
  if (states.includes('loading')) state = 'loading';
  if (states.includes('error')) state = 'error';
  return {
    state,
    team,
    source: sources[ref]?.source ?? null,
    balance: sources[ref]?.balance ?? null,
    poolBalance: team?.pool_balance ?? null,
    bound: (team?.projects ?? []).map(String).includes(ref),
    reload,
    error: sourceError || teamError,
  };
}

/** The month's consumption of the user's own account. Shows nothing without a cap or a readable answer. */
function OwnAccountUsage({ api }) {
  const { state, me } = useBilling(api);
  const { capUsd, usedUsd } = usageOf(me);
  if (state !== 'ready' || !(capUsd > 0)) return null;
  return <CapLine capUsd={capUsd} usedUsd={usedUsd} />;
}

/** The "Abrechnung" section of one project. `hidePoolNotice` is for apps that show the empty pool at their own action. */
export function ProjectBillingSection({
  api = defaultBillingApi, projectRef, canBind = false, onChanged, hidePoolNotice = false, sx,
}) {
  const { t, i18n } = useTranslation();
  const { state, team, source, balance, poolBalance, bound, reload, error } = useProjectSource(api, projectRef);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);

  const title = t('Billing.PROJECT_BILLING');

  if (state === 'loading') {
    return (
      <BillingCard title={title} sx={sx}>
        <Typography variant="body2" color="text.secondary" role="status">{t('Billing.PROJECT_LOADING')}</Typography>
      </BillingCard>
    );
  }
  if (state === 'error') {
    return (
      <BillingCard title={title} sx={sx}>
        <BillingNotice severity="error" action={<Button color="inherit" size="small" onClick={reload}>{t('Billing.RETRY')}</Button>}>
          {t('Billing.PROJECT_LOAD_ERROR')}
        </BillingNotice>
      </BillingCard>
    );
  }
  if (!payingSourceLabel(t, source)) return null;

  // A bound project that is paid with own tokens: the team pool cannot cover the call.
  const poolEmpty = bound && source === 'own_tokens';
  const tokens = (value) => t('Billing.TEAM_TOKENS', { tokens: formatCount(value, i18n.language) });
  let via = payingSourceLabel(t, source);
  if (source === 'team_pool' && team?.name) via = t('Billing.PROJECT_VIA_TEAM', { team: team.name });

  const toggle = async () => {
    setFailure(null);
    setBusy(true);
    try {
      await (bound ? api.unbindProject(String(projectRef)) : api.bindProject(String(projectRef)));
    } catch (error) {
      if (errorStatus(error) === 403 && errorCode(error) === 'not_team_payer') void reload();
      setFailure({ projectRef, key: bound ? 'Billing.TEAM_ERR_UNBIND' : 'Billing.TEAM_ERR_BIND' });
      setBusy(false);
      return;
    }
    // The button stays busy until the reloaded answers have replaced it.
    const reloaded = reload();
    onChanged?.();
    await reloaded;
    setBusy(false);
  };

  return (
    <Stack sx={sx} spacing={2}>
      {failure && failure.projectRef === projectRef ? <BillingNotice severity="error">{t(failure.key)}</BillingNotice> : null}
      {error ? (
        <BillingNotice severity="warning" action={<Button color="inherit" size="small" onClick={reload}>{t('Billing.RETRY')}</Button>}>
          {t('Billing.PROJECT_LOAD_ERROR')}
        </BillingNotice>
      ) : null}
      <BillingCard
        title={title}
        status={<PayingSourceBadge source={poolEmpty ? 'team_pool' : source} />}
        actions={canBind && team?.role === 'payer' ? (
          <Button size="small" variant="outlined" disabled={busy} onClick={toggle}>
            {t(bound ? 'Billing.TEAM_UNBIND' : 'Billing.TEAM_BIND')}
          </Button>
        ) : null}
      >
        <Box>
          <BillingLine label={t('Billing.PROJECT_BILLED_VIA')} value={via} />
          {poolEmpty ? (
            <>
              <BillingLine label={t('Billing.PROJECT_BALANCE_POOL')} value={tokens(poolBalance)} />
              <BillingLine label={t('Billing.PROJECT_BALANCE_OWN')} value={tokens(balance)} />
            </>
          ) : null}
          {!poolEmpty && source !== 'own_account' && balance !== null ? (
            <BillingLine label={t('Billing.PROJECT_BALANCE')} value={tokens(balance)} />
          ) : null}
          {source === 'team_pool' ? <BillingLine muted label={t('Billing.PROJECT_POOL_NOTE')} /> : null}
          {source === 'own_account' ? <OwnAccountUsage api={api} /> : null}
        </Box>
        {poolEmpty && !hidePoolNotice ? (
          <Box sx={NOTICE_SX}>
            <BillingNotice severity={balance === 0 ? 'error' : 'warning'}>
              {t(balance === 0 ? 'Billing.PROJECT_POOL_AND_OWN_EMPTY' : 'Billing.PROJECT_POOL_EMPTY')}
            </BillingNotice>
          </Box>
        ) : null}
      </BillingCard>
    </Stack>
  );
}

export default ProjectBillingSection;
