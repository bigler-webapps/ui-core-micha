import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { defaultBillingApi } from './api';
import { BillingNotice } from './BillingCard';
import {
  groupOf, hasOffers, offersOf, paysWithTokens, soleTeamProductName, subscriptionBlocksPurchase, subscriptionOf, trialOf,
} from './billingState';
import { CheckoutStatus } from './CheckoutStatus';
import { errorCode, errorStatus } from './errors';
import { focusIfLost } from './focus';
import { formatDate } from './format';
import { InvitationSection } from './InvitationSection';
import { BalanceSection } from './subscription/BalanceSection';
import { CancelDialog } from './subscription/CancelDialog';
import { LegalFooter } from './subscription/LegalFooter';
import { OffersSection } from './subscription/OffersSection';
import { PurchaseDialog } from './subscription/PurchaseDialog';
import { SubscriptionCard, subscriptionName } from './subscription/SubscriptionCard';
import { TokenPricesSection } from './subscription/TokenPricesSection';
import { TrialSection } from './subscription/TrialSection';
import { UsageSection } from './subscription/UsageSection';
import { TeamSection } from './TeamSection';
import { useBilling, useTeamData } from './useBilling';
import { BILLING_GROUPS } from './wire';

const PAGE_SX = { maxWidth: 900, mx: 'auto', width: '100%', boxSizing: 'border-box', px: { xs: 1.5, sm: 3 }, py: { xs: 2, sm: 3.5 } };
const SECTIONS_SX = { mt: { xs: 1.75, sm: 2.5 } };

const goTo = (url) => window.location.assign(url);

/** "Abo und Token" of the signed-in user; "Nutzung" for everyone who does not pay with tokens. */
export function SubscriptionPage({
  api = defaultBillingApi,
  defaultCurrency = 'chf',
  legal = {},
  featureLabels = {},
  tokenPriceLabels = {},
  projectLabel,
  onManageTeam,
  onChanged,
  navigate = goTo,
  allowedHosts,
  sx,
}) {
  const { t, i18n } = useTranslation();
  const { state, me, reload, refresh, refreshError } = useBilling(api);
  const { state: teamState, team, invitations, reload: reloadTeam, error: teamError } = useTeamData(api);
  const [currency, setCurrency] = useState(defaultCurrency);
  const [notice, setNotice] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [offer, setOffer] = useState(null);
  const [busy, setBusy] = useState(null);
  const pageSx = [PAGE_SX, ...(Array.isArray(sx) ? sx : [sx])];
  const onChangedRef = useRef(onChanged);
  onChangedRef.current = onChanged;
  const headingRef = useRef(null);
  const subscriptionRef = useRef(null);
  const [focusRequest, setFocusRequest] = useState(null);

  // In an effect, so that it runs after a closing dialog has handed the focus back to its opener.
  useEffect(() => {
    if (!focusRequest) return;
    if (focusRequest === 'cancelled') (subscriptionRef.current ?? headingRef.current)?.focus();
    else focusIfLost(headingRef.current);
    setFocusRequest(null);
  }, [focusRequest]);

  // Resolves once both reloads have settled, with the fresh `me/` answer or null.
  const changed = useCallback(async () => {
    const teamReload = reloadTeam();
    onChangedRef.current?.();
    const [fresh] = await Promise.all([refresh(), teamReload]);
    return fresh;
  }, [refresh, reloadTeam]);

  const reloadAll = () => {
    reload();
    void reloadTeam();
  };

  if (state === 'error') {
    return (
      <Box sx={pageSx}>
        <BillingNotice severity="error" action={<Button color="inherit" size="small" onClick={reload}>{t('Billing.RELOAD')}</Button>}>
          {t('Billing.SUB_LOAD_ERROR')}
        </BillingNotice>
      </Box>
    );
  }
  if (state !== 'ready') {
    return <Box sx={pageSx}><Typography color="text.secondary" role="status">{t('Billing.LOADING')}</Typography></Box>;
  }

  const isUser = groupOf(me) === BILLING_GROUPS.USER;
  const tokens = paysWithTokens(me);
  const offers = hasOffers(me);
  const subscription = subscriptionOf(me);
  const trial = tokens && !subscriptionBlocksPurchase(me) ? trialOf(me) : null;
  const stale = refreshError || (teamState === 'ready' && teamError);

  const showError = (key) => setNotice({ severity: 'error', key });

  // The control stays busy until the reloaded answer has replaced it.
  const run = async (action, request, errorKey) => {
    setNotice(null);
    setBusy(action);
    try {
      await request();
    } catch (error) {
      showError(errorKey);
      if (errorStatus(error) === 409 && errorCode(error) === 'trial_already_used') await refresh();
      setBusy(null);
      return;
    }
    await changed();
    setBusy(null);
  };

  const confirmCancel = async () => {
    await api.cancelPurchase(subscription.id);
    // The dialog stays busy until the page shows the result. The cancellation succeeded, so a failing host
    // callback must not reach the dialog as a refusal.
    await changed().catch(() => {});
    setCancelling(false);
    setFocusRequest('cancelled');
  };

  const refuseCheckout = (key) => {
    setOffer(null);
    showError(key);
    reloadAll();
  };

  return (
    <Box sx={pageSx}>
      <Typography ref={headingRef} tabIndex={-1} variant="h4" component="h1">{t(tokens && offers ? 'Billing.PAGE_TITLE' : 'Billing.USAGE_TITLE')}</Typography>
      <Stack sx={SECTIONS_SX} spacing={{ xs: 1.5, sm: 2 }}>
        {notice ? <BillingNotice severity={notice.severity}>{t(notice.key, notice.values)}</BillingNotice> : null}
        {stale ? (
          <BillingNotice severity="warning" action={<Button color="inherit" size="small" onClick={reloadAll}>{t('Billing.RELOAD')}</Button>}>
            {t('Billing.SUB_LOAD_ERROR')}
          </BillingNotice>
        ) : null}
        <CheckoutStatus api={api} onPaid={changed} />
        {isUser && teamState === 'error' ? (
          <BillingNotice severity="error" action={<Button color="inherit" size="small" onClick={() => void reloadTeam()}>{t('Billing.RETRY')}</Button>}>
            {t('Billing.TEAM_LOAD_ERROR')}
          </BillingNotice>
        ) : null}
        {isUser ? (
          <InvitationSection
            api={api}
            invitations={invitations}
            team={team}
            teamProductName={soleTeamProductName(me)}
            onChanged={() => {
              setNotice(null);
              return changed();
            }}
            onAnswered={() => setFocusRequest('answered')}
          />
        ) : null}
        {isUser && tokens ? <BalanceSection me={me} /> : <UsageSection me={me} />}
        {isUser ? (
          <TeamSection
            api={api}
            team={team}
            projectLabel={projectLabel}
            onLeft={(name) => {
              setNotice({ severity: 'success', key: 'Billing.TEAM_LEFT', values: { team: name } });
              return changed();
            }}
            onError={showError}
          />
        ) : null}
        {subscription ? (
          <SubscriptionCard
            subscription={subscription}
            team={team}
            titleRef={subscriptionRef}
            resuming={busy === 'resume'}
            onManageTeam={onManageTeam}
            onCancel={() => {
              setNotice(null);
              setCancelling(true);
            }}
            onResume={() => run('resume', () => api.resumePurchase(subscription.id), 'Billing.SUB_ERR_RESUME')}
          />
        ) : null}
        {isUser ? (
          <>
            {trial ? (
              <TrialSection
                trial={trial}
                offer={offersOf(me).trial}
                starting={busy === 'trial'}
                onStart={() => run('trial', () => api.startTrial(), 'Billing.SUB_ERR_TRIAL')}
              />
            ) : null}
            <OffersSection
              me={me}
              currency={currency}
              onCurrency={setCurrency}
              featureLabels={featureLabels}
              memberTeamName={team?.role === 'member' ? team.name : null}
              onBuy={(row) => {
                setNotice(null);
                setOffer(row);
              }}
            />
            {offers ? <TokenPricesSection me={me} labels={tokenPriceLabels} /> : null}
            {offers ? <LegalFooter currency={currency} legal={legal} /> : null}
          </>
        ) : null}
      </Stack>

      {cancelling && subscription ? (
        <CancelDialog
          name={subscriptionName(t, subscription)}
          date={formatDate(subscription.periodEnd, i18n.language)}
          onConfirm={confirmCancel}
          onClose={() => setCancelling(false)}
        />
      ) : null}
      {isUser && offer ? (
        <PurchaseDialog
          api={api}
          offer={offer}
          currency={currency}
          navigate={navigate}
          allowedHosts={allowedHosts}
          onStart={() => setNotice(null)}
          onRefused={refuseCheckout}
          onClose={() => setOffer(null)}
        />
      ) : null}
    </Box>
  );
}

export default SubscriptionPage;
