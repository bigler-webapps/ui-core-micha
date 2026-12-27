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
import { AccessPanel, PanelBlock, PanelFact } from './subscription/AccessPanel';
import { BalanceSection } from './subscription/BalanceSection';
import { CancelDialog } from './subscription/CancelDialog';
import { GoodToKnow } from './subscription/GoodToKnow';
import { HeldSeatBlock } from './subscription/HeldSeatBlock';
import { OffersSection } from './subscription/OffersSection';
import { PageHead } from './subscription/PageHead';
import { PersonsSection } from './subscription/PersonsSection';
import { PurchaseDialog } from './subscription/PurchaseDialog';
import { SubscriptionCard, subscriptionName } from './subscription/SubscriptionCard';
import { TokenPricesSection } from './subscription/TokenPricesSection';
import { TrialSection } from './subscription/TrialSection';
import { UsageSection } from './subscription/UsageSection';
import { TeamSection } from './TeamSection';
import { useBilling, useTeamData } from './useBilling';
import { BILLING_GROUPS, PURCHASE_KINDS } from './wire';

const PAGE_SX = { maxWidth: 900, mx: 'auto', width: '100%', boxSizing: 'border-box', px: { xs: 1.5, sm: 3 }, py: { xs: 2, sm: 3.5 } };
const SECTIONS_SX = { mt: { xs: 1.75, sm: 2.5 } };
const NOTES_SX = {
  display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
  alignItems: 'start', gap: 2, pt: { xs: 1, sm: 2 },
};

// How long the cancel dialog waits for the reload that shows the already successful cancellation.
const CANCEL_RELOAD_LIMIT_MS = 10000;
const CANCELLED_PENDING = 'Billing.SUB_CANCELLED_PENDING';

const goTo = (url) => window.location.assign(url);

/**
 * "Abo und Token" of the signed-in user; "Nutzung" for everyone who does not pay with tokens.
 * `back` is `{ href, onClick, label }` and says where "back" leads; without it the head has no such link.
 */
export function SubscriptionPage({
  api = defaultBillingApi,
  defaultCurrency = 'chf',
  legal = {},
  tokenPriceLabels = {},
  projectLabel,
  onManageTeam,
  onChanged,
  navigate = goTo,
  allowedHosts,
  back,
  sx,
}) {
  const { t, i18n } = useTranslation();
  const { state, me, reload, refresh, refreshError } = useBilling(api);
  const {
    state: teamState, team, invitations, projectsByOwner: byOwner, reload: reloadTeam, error: teamError,
  } = useTeamData(api);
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

  // Any later fresh `me/` answer shows the cancelled subscription, for example after a reload by hand.
  useEffect(() => {
    setNotice((current) => (current?.key === CANCELLED_PENDING ? null : current));
  }, [me]);

  // Tells the host and reloads both answers. A host that throws or rejects never stops the reloads.
  // `fresh` resolves with the new `me/` answer or null; `host` with what the host callback made of it.
  const startReload = useCallback(() => {
    const teamReload = reloadTeam();
    const host = (async () => onChangedRef.current?.())();
    host.catch(() => {});
    return { host, fresh: Promise.all([refresh(), teamReload]).then(([answer]) => answer) };
  }, [refresh, reloadTeam]);
  const changed = useCallback(() => startReload().fresh, [startReload]);
  // For the invitations, which tell the person when the host's reload failed.
  const changedWithHost = () => {
    const { fresh, host } = startReload();
    return Promise.all([fresh, host]);
  };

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
  const blocked = subscriptionBlocksPurchase(me);
  const trial = isUser && tokens && !blocked ? trialOf(me) : null;
  const stale = refreshError || (teamState === 'ready' && teamError);

  // Only a loaded team answer tells whether a seat or membership gives access; a failed load does not.
  const teamReady = teamState === 'ready';
  const member = isUser && team?.role === 'member';
  const holdsSeat = member && byOwner;
  // A running subscription, a running trial, or a seat or membership: tokens alone give no access.
  // A failed renewal whose access has run out gives no access, though the subscription stays open until paid or cancelled.
  const failed = subscription?.renewalFailed === true;
  const gives = blocked && !subscription?.accessOver;
  const hasAccess = gives || trialOf(me)?.state === 'active' || member;
  // Until the team answer is there a seat cannot be ruled out, so the note names all three ways to access.
  let accessHint = null;
  if (isUser && tokens && !hasAccess) {
    if (!teamReady) accessHint = t('Billing.TOKENS_NEED_ANY');
    else accessHint = t(trialOf(me)?.state === 'available' ? 'Billing.TOKENS_NEED_TRIAL' : 'Billing.TOKENS_NEED_SUB');
  }
  const paysTokens = isUser && tokens;
  const showTrial = trial !== null && (trial.state !== 'used' || (!subscription && !holdsSeat));
  const onColour = (gives && !failed) || member || trial?.state === 'active' || (trial?.state === 'available' && !subscription);
  const showPanel = paysTokens || subscription !== null || holdsSeat;
  const endedWithoutAccess = paysTokens && teamReady && !hasAccess && (subscription !== null || trial?.state === 'used');

  // What follows the end of the subscription. Only the projects of those who pay with tokens turn read-only.
  let afterEnd = null;
  if (subscription?.kind === PURCHASE_KINDS.TEAM) afterEnd = t('Billing.SUB_AFTER_TEAM');
  else if (subscription && tokens) afterEnd = t('Billing.SUB_AFTER_SOLO');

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
    // The dialog stays busy until the page shows the result, but not without end. The cancellation succeeded, so
    // neither a slow reload nor a failing host callback reaches the dialog as a refusal.
    // True only with a fresh `me/` answer.
    const arrived = changed().then(Boolean, () => false);
    let timer;
    const inTime = await Promise.race([
      arrived,
      new Promise((resolve) => { timer = setTimeout(() => resolve(false), CANCEL_RELOAD_LIMIT_MS); }),
    ]);
    clearTimeout(timer);
    setCancelling(false);
    if (!inTime) {
      setNotice({ severity: 'success', key: CANCELLED_PENDING });
      void arrived.then((fresh) => {
        if (fresh) setNotice((current) => (current?.key === CANCELLED_PENDING ? null : current));
      });
    }
    setFocusRequest('cancelled');
  };

  const refuseCheckout = (key) => {
    setOffer(null);
    showError(byOwner && key === 'Billing.SUB_ERR_IN_TEAM' ? 'Billing.SUB_ERR_HAS_SEAT' : key);
    reloadAll();
  };

  // A failed renewal ends at once and the access may end with it, so no line refers to a date.
  let afterCancel = afterEnd;
  if (failed) {
    if (subscription.kind === PURCHASE_KINDS.TEAM) afterCancel = t('Billing.SUB_NOW_TEAM');
    else afterCancel = tokens ? t('Billing.SUB_NOW_SOLO') : null;
  }
  const cancelConsequences = () => [afterCancel, tokens ? t('Billing.SUB_AFTER_BALANCE') : null].filter(Boolean);

  const panel = showPanel ? (
    <AccessPanel
      onColour={onColour}
      balance={paysTokens ? (
        <BalanceSection me={me} subscription={subscription} team={team} byOwner={byOwner} hasAccess={hasAccess} teamReady={teamReady} />
      ) : null}
    >
      {holdsSeat ? (
        <HeldSeatBlock
          api={api}
          team={team}
          onColour={onColour}
          onStart={() => setNotice(null)}
          onError={showError}
          onGivenBack={async () => {
            setNotice({ severity: 'success', key: 'Billing.SEAT_BACK_DONE' });
            await changed();
            setFocusRequest('answered');
          }}
        />
      ) : null}
      {subscription ? (
        <SubscriptionCard
          subscription={subscription}
          team={team}
          byOwner={byOwner}
          titleRef={subscriptionRef}
          resuming={busy === 'resume'}
          onColour={onColour}
          afterEnd={afterEnd}
          // Only the team answer says whether there is a team to manage at all.
          onManageTeam={teamReady ? onManageTeam : undefined}
          onCancel={() => {
            setNotice(null);
            setCancelling(true);
          }}
          onResume={() => run('resume', () => api.resumePurchase(subscription.id), 'Billing.SUB_ERR_RESUME')}
        />
      ) : null}
      {showTrial ? (
        <TrialSection
          trial={trial}
          offer={offersOf(me).trial}
          starting={busy === 'trial'}
          onColour={onColour}
          onStart={() => run('trial', () => api.startTrial(), 'Billing.SUB_ERR_TRIAL')}
        />
      ) : null}
      {!holdsSeat && !subscription && !showTrial && teamReady ? (
        <PanelBlock label={t('Billing.NO_SUB_TITLE')} title={t('Billing.NO_SUB_TITLE')}>
          <PanelFact label={t('Billing.NO_SUB_BODY')} />
        </PanelBlock>
      ) : null}
      {endedWithoutAccess ? <PanelFact label={t('Billing.ACCESS_NONE')} /> : null}
    </AccessPanel>
  ) : null;

  return (
    <Box sx={pageSx}>
      <PageHead
        title={t(tokens && offers ? 'Billing.PAGE_TITLE' : 'Billing.USAGE_TITLE')}
        headingRef={headingRef}
        back={back}
        currency={isUser && offers ? currency : null}
        onCurrency={setCurrency}
      />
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
            seats={byOwner}
            onChanged={() => {
              setNotice(null);
              return changedWithHost();
            }}
            onAnswered={() => setFocusRequest('answered')}
          />
        ) : null}
        {paysTokens ? null : <UsageSection me={me} />}
        {paysTokens ? panel : null}
        {isUser && !byOwner ? (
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
        {paysTokens ? null : panel}
        {isUser && byOwner && team?.role === 'payer' ? (
          <PersonsSection api={api} team={team} onChanged={changed} onStart={() => setNotice(null)} />
        ) : null}
        {isUser ? (
          <OffersSection
            me={me}
            currency={currency}
            byOwner={byOwner}
            memberTeamName={member && !byOwner ? team.name : null}
            holdsSeat={holdsSeat}
            accessHint={accessHint}
            plansReady={teamReady}
            onBuy={(row) => {
              setNotice(null);
              setOffer(row);
            }}
          />
        ) : null}
        {isUser && offers ? (
          <Box sx={NOTES_SX}>
            <TokenPricesSection me={me} labels={tokenPriceLabels} />
            <GoodToKnow currency={currency} legal={legal} />
          </Box>
        ) : null}
      </Stack>

      {cancelling && subscription ? (
        <CancelDialog
          name={subscriptionName(t, subscription)}
          date={subscription.periodAhead ? formatDate(subscription.periodEnd, i18n.language) : ''}
          immediate={failed}
          consequences={cancelConsequences()}
          onConfirm={confirmCancel}
          onClose={() => setCancelling(false)}
        />
      ) : null}
      {isUser && offer ? (
        <PurchaseDialog
          api={api}
          offer={offer}
          currency={currency}
          legal={legal}
          byOwner={byOwner}
          accessHint={offer.kind === PURCHASE_KINDS.PACKAGE ? accessHint : null}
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
