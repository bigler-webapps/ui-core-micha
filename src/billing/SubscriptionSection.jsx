import React, { useContext, useEffect, useRef, useState } from 'react';
import { Alert, Button, CircularProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { defaultBillingApi, hasProjectEndpoint } from './api';
import { DEFAULT_PAYMENT_HOSTS, isTrustedPaymentUrl } from './safeUrl';
import { useBilling } from './useBilling';
import { formatDate, formatPrice, formatTokens } from './format';
import { PlanPicker } from './PlanPicker';
import { TokenBalanceBadge } from './TokenBalanceBadge';
import { AccessEndedBanner } from './AccessEndedBanner';
import { WithdrawalSection } from './WithdrawalSection';
import { TokenOriginTable } from './TokenOriginTable';
import { ContractSummary } from './ContractSummary';
import { CancellationDialog } from './CancellationDialog';
import { CheckoutStatus } from './CheckoutStatus';
import { isPublishedOffer } from './publishedOffers';
import { AuthContext } from '../auth/AuthContext';
import { TeamSubscription } from './TeamSubscription';
import { TeamBillingSection } from './TeamBillingSection';

export const SUBSCRIPTION_SECTION_ALERT_SX = { width: '100%' };
export const SUBSCRIPTION_SECTION_SEAT_SELECT_SX = { flex: '1 1 auto', minWidth: 0 };
// The seat button keeps its width and its single line next to a shrinking select (375 px).
export const SUBSCRIPTION_SECTION_SEAT_ADD_SX = { flexShrink: 0, whiteSpace: 'nowrap' };

function isStatus(error, status) { return error?.response?.status === status; }
function activeUntil(access, t, language) {
  const date = formatDate(access?.ends_at, language);
  return date ? t('Billing.ACTIVE_UNTIL', { date }) : null;
}

export function SubscriptionSection(props) {
  if (props.teamSubscriptions === true) return <Stack spacing={2}>
    <TeamSubscription {...props} />
    {typeof props.api?.getMe === 'function' && <LegacySubscriptionSection {...props} />}
  </Stack>;
  return <LegacySubscriptionSection {...props} />;
}

function LegacySubscriptionSection(props) {
  const userId = useContext(AuthContext)?.user?.id;
  const scope = useRef({ api: props.api, key: props.scopeKey, app: props.teamScope?.app, team: props.teamScope?.team_uuid, userId, generation: 0 });
  if (scope.current.api !== props.api || scope.current.key !== props.scopeKey || scope.current.userId !== userId || scope.current.app !== props.teamScope?.app || scope.current.team !== props.teamScope?.team_uuid) {
    scope.current = { api: props.api, key: props.scopeKey, app: props.teamScope?.app, team: props.teamScope?.team_uuid, userId, generation: scope.current.generation + 1 };
  }
  return <SubscriptionSectionContent key={scope.current.generation} {...props} />;
}

function SubscriptionSectionContent({ api = defaultBillingApi, redirect = (url) => window.location.assign(url), allowedHosts = DEFAULT_PAYMENT_HOSTS, onRenew, onChoosePlan, describePlan, withdrawal = true, seatCandidates, scopeKey, checkoutAttempt, checkoutContext, teamName, teamSeatCeiling, teamScope, teamPurchase, sx }) {
  // Apps can hand read-only accounts off to their own plan page.
  const { t, i18n } = useTranslation();
  const { state, me, reload, refresh, refreshError } = useBilling(api, scopeKey, teamScope);
  const [withdrawnPurchases, setWithdrawnPurchases] = useState({});
  const [seats, setSeats] = useState(null);
  const [seatError, setSeatError] = useState(null);
  const [seatInput, setSeatInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [contracts, setContracts] = useState([]);
  const [contractLoadError, setContractLoadError] = useState(false);
  const [selectedContract, setSelectedContract] = useState(null);
  const [reloadAfterCancellation, setReloadAfterCancellation] = useState(false);
  const renewalPickerRef = useRef(null);
  const identity = useRef(refresh);
  useEffect(() => {
    identity.current = refresh;
    return () => { identity.current = null; };
  }, [refresh]);

  useEffect(() => {
    let live = true;
    setSeats(null);
    setSeatError(null);
    if (state === 'ready' && me?.access?.status === 'active' && me.access.source === 'team') {
      api.listSeats().then((result) => { if (live) setSeats(Array.isArray(result?.seats) ? result.seats : []); }).catch((error) => {
        if (!live) return;
        if (isStatus(error, 404)) setSeats(false);
        else setSeatError(error);
      });
    }
    return () => { live = false; };
  }, [api, state, me]);

  useEffect(() => {
    if (state !== 'ready' || me?.team_billing) return undefined;
    let live = true;
    setContractLoadError(false);
    // `me.contract` names only the current subscription's contract; the owner may hold more, so the list wins when it exists.
    const embedded = me?.contract && typeof me.contract === 'object' && !Array.isArray(me.contract) ? [me.contract] : [];
    setContracts(embedded);
    if (me?.object_permissions || typeof api?.listContracts !== 'function') return () => { live = false; };
    Promise.resolve().then(() => api.listContracts()).then((result) => {
      if (live) setContracts(Array.isArray(result?.contracts) ? result.contracts.filter((item) => item && typeof item === 'object') : embedded);
    }).catch((error) => {
      if (!live) return;
      if (!isStatus(error, 404)) setContractLoadError(true);
    });
    return () => { live = false; };
  }, [api, state, me]);

  const safeRedirect = async (operation, errorKey) => {
    const current = refresh;
    setBusy(true); setActionError(null);
    try {
      const result = await operation();
      if (identity.current !== current) return;
      if (!isTrustedPaymentUrl(result?.url, allowedHosts)) throw new Error('invalid_billing_url');
      redirect(result.url);
    } catch (error) { if (identity.current === current) setActionError(errorKey); }
    finally { if (identity.current === current) setBusy(false); }
  };

  const updateSeat = async (operation) => {
    setBusy(true); setSeatError(null);
    try {
      await operation();
      const result = await api.listSeats();
      setSeats(Array.isArray(result?.seats) ? result.seats : []);
      setSeatInput('');
    } catch (error) {
      setSeatError(isStatus(error, 409) ? 'Billing.ERROR_SEAT_LIMIT' : isStatus(error, 400) ? 'Billing.ERROR_SEAT_USER' : 'Billing.ERROR_LOAD');
    } finally { setBusy(false); }
  };

  const closeCancellation = () => {
    setSelectedContract(null);
    if (reloadAfterCancellation) {
      setReloadAfterCancellation(false);
      reload();
    }
  };

  if (state === 'loading') return <Stack sx={sx} role="status" direction="row" spacing={1} alignItems="center"><CircularProgress size={20} /><Typography>{t('Billing.LOADING')}</Typography></Stack>;
  if (me?.team_billing && (!teamScope || !me.team_billing.app || (me.team_billing.app === teamScope.app && me.team_billing.team_uuid === teamScope.team_uuid))) return <TeamBillingSection api={api} team={me.team_billing} teamName={teamName} ceiling={teamSeatCeiling} seatCandidates={seatCandidates} refresh={refresh} teamScope={teamScope} teamPurchase={teamPurchase} refreshError={refreshError} redirect={redirect} allowedHosts={allowedHosts} describePlan={describePlan} sx={sx} />;
  if (teamScope && state !== 'loading') return <TeamBillingSection api={api} team={{}} teamName={teamName} ceiling={teamSeatCeiling} seatCandidates={seatCandidates} refresh={refresh} teamScope={teamScope} teamPurchase={teamPurchase} refreshError={refreshError} redirect={redirect} allowedHosts={allowedHosts} describePlan={describePlan} sx={sx} />;
  if (state === 'error' || !me?.access) return <Stack sx={sx} spacing={1}><Alert severity="error" sx={SUBSCRIPTION_SECTION_ALERT_SX}>{t('Billing.ERROR_LOAD')}</Alert><Button onClick={reload}>{t('Billing.RETRY')}</Button></Stack>;

  const { access, tokens } = me;
  if (!['active', 'read_only'].includes(access.status) || !Number.isFinite(tokens?.balance)) return <Alert severity="error" sx={SUBSCRIPTION_SECTION_ALERT_SX}>{t('Billing.ERROR_LOAD')}</Alert>;
  const dateLine = activeUntil(access, t, i18n.language);
  const packagePlans = (Array.isArray(me.plans) ? me.plans : []).filter((plan) => plan?.kind === 'token_package');
  const publishedPlans = (Array.isArray(me.plans) ? me.plans : []).filter(isPublishedOffer);
  const publishedPackages = publishedPlans.filter((plan) => plan.kind === 'token_package');
  const legacyPackages = packagePlans.filter((plan) => !isPublishedOffer(plan));
  const internal = ['operator', 'internal'].includes(me.effective?.group);
  const project = me.object_permissions != null;
  const personalAllowed = !internal && !project;
  const published = publishedPlans.length > 0;
  const purchaseAllowed = !internal && (project
    ? me.object_permissions.purchase_allowed === true && hasProjectEndpoint(api.startCheckout)
    : ['user', 'privileged'].includes(me.effective?.group) && me.effective.purchase_allowed === true);
  const hasReference = typeof me.contract?.reference === 'string' && !!me.contract.reference;
  const projectPortalAllowed = project
    ? me.object_permissions.portal_allowed === true && hasReference && hasProjectEndpoint(api.openPortal)
    : !published || hasReference;
  const subscriptionPlans = publishedPlans.filter((plan) => plan.kind === (project ? 'object_subscription' : 'subscription'));
  const teamPlans = publishedPlans.filter((plan) => plan.kind === 'team_package');
  const renewalKinds = project ? ['object_subscription'] : published ? ['subscription'] : ['subscription', 'team_package'];
  const renewalPlans = (Array.isArray(me.plans) ? me.plans : []).filter((plan) => renewalKinds.includes(plan?.kind));
  const canChoose = !project && typeof onChoosePlan === 'function';
  const canRenew = !internal && (!(published || project) || purchaseAllowed)
    && (renewalPlans.length > 0 || canChoose || (!project && typeof onRenew === 'function'));
  const focusPicker = () => {
    renewalPickerRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    renewalPickerRef.current?.querySelector('input[type="radio"]:not(:disabled)')?.focus();
  };
  const fractional = published || tokens.fractional === true || me.effective != null;
  const retainedPurchase = Array.isArray(tokens.grants) && tokens.grants.some((grant) =>
    (grant?.origin === 'package' || grant?.source === 'package') && grant.remaining > 0);
  const sourceLine = access.source === 'subscription' ? t(project ? 'Billing.SOURCE_PROJECT' : 'Billing.SOURCE_SUBSCRIPTION') : access.source === 'team' ? t('Billing.SOURCE_TEAM') : access.source === 'free' ? t('Billing.SOURCE_FREE') : null;
  // With a candidate list the app has a team concept, so a full team shows only the message; without one the free text path stays as it always was (the server answers 409 for a full team).
  const hasSeatLimit = Array.isArray(seatCandidates) && Number.isInteger(me.team?.seats_used) && Number.isInteger(me.team?.seats_total) && me.team.seats_used >= me.team.seats_total;
  const occupiedIds = new Set([
    ...(Array.isArray(seats) ? seats.map((seat) => seat?.user_id) : []),
    ...(Array.isArray(me.team?.seat_holders) ? me.team.seat_holders.map((holder) => holder?.user_id) : []),
  ].filter((id) => id != null).map(String));
  const eligibleSeatCandidates = Array.isArray(seatCandidates)
    ? seatCandidates.filter((candidate) => candidate?.id != null && !occupiedIds.has(String(candidate.id)))
    : [];
  const selectedSeatCandidate = eligibleSeatCandidates.find((candidate) => String(candidate.id) === seatInput);
  if (!sourceLine && access.status === 'active') return <Alert severity="error" sx={SUBSCRIPTION_SECTION_ALERT_SX}>{t('Billing.ERROR_LOAD')}</Alert>;

  return <Stack sx={sx} spacing={2}>
    {access.status === 'read_only' ? <>
      {/* The app's plan-page callback takes precedence over the legacy banner override. */}
      {canRenew
        ? <AccessEndedBanner endedAt={access.ends_at} onRenew={canChoose ? () => onChoosePlan() : (!project && onRenew) || focusPicker} />
        : <Alert severity="warning">{t('Billing.ENDED_TITLE')}</Alert>}
      {canRenew && (canChoose
        ? <Button variant="contained" onClick={() => onChoosePlan()}>{t('Billing.CHOOSE_PLAN')}</Button>
        : <div ref={renewalPickerRef}>
          {renewalPlans.length > 0 && <PlanPicker plans={renewalPlans} kinds={renewalKinds} me={me} api={api}
            redirect={redirect} allowedHosts={allowedHosts} describePlan={describePlan} onRefresh={refresh}
            scopeKey={scopeKey} checkoutContext={checkoutContext} />}
        </div>)}
    </> : <>
      <Typography variant="h5">{t('Billing.HEADING')}</Typography>
      <Typography>{sourceLine}</Typography>
      {access.source !== 'free' && dateLine && <Typography>{dateLine}</Typography>}
      {me.subscription && typeof me.subscription === 'object' && typeof me.subscription.plan_key === 'string' && typeof me.subscription.renews === 'boolean' && formatDate(me.subscription.current_period_end, i18n.language) && <Stack spacing={0.5}>
        <Typography>{t('Billing.OP_PLAN', { plan: me.subscription.plan_name || me.subscription.plan_key })}</Typography>
        {formatDate(me.subscription.current_period_end, i18n.language) && <Typography>{formatDate(me.subscription.current_period_start, i18n.language) ? `${formatDate(me.subscription.current_period_start, i18n.language)} – ${formatDate(me.subscription.current_period_end, i18n.language)}` : t('Billing.OP_UNTIL', { date: formatDate(me.subscription.current_period_end, i18n.language) })}</Typography>}
        {typeof me.subscription.renews === 'boolean' && <Typography>{t(me.subscription.renews ? 'Billing.OP_RENEWS' : 'Billing.OP_ENDS')}</Typography>}
      </Stack>}
      {access.source === 'subscription' && projectPortalAllowed && <Stack direction="row" spacing={1} alignItems="center">
        <Button disabled={busy} onClick={() => safeRedirect(() => hasReference && (published || project) ? api.openPortal(me.contract.reference) : api.openPortal(), 'Billing.ERROR_PORTAL')}>{t('Billing.MANAGE')}</Button>
        <Typography>{t('Billing.MANAGE_DETAILS')}</Typography>
      </Stack>}
      {access.source === 'team' && seatError && !seats && <Alert severity="error" sx={SUBSCRIPTION_SECTION_ALERT_SX}>{t('Billing.ERROR_LOAD')}</Alert>}
      {me.team && Number.isInteger(me.team.seats_used) && Number.isInteger(me.team.seats_total) && <Stack spacing={0.5}>
        <Typography>{t('Billing.OP_SEATS_USED', { n: formatTokens(me.team.seats_used, i18n.language), m: formatTokens(me.team.seats_total, i18n.language) })}</Typography>
        {(Array.isArray(me.team.seat_holders) ? me.team.seat_holders : []).map((holder) => <Stack key={holder.user_id}>
          <Typography>{holder.name || holder.email}</Typography>{holder.name && <Typography color="text.secondary">{holder.email}</Typography>}
        </Stack>)}
      </Stack>}
      {access.source === 'team' && seats && <Stack spacing={1}>
        <Typography>{t('Billing.TEAM_SEATS')}</Typography>
        {seats.map((seat) => <Stack key={seat.user_id} direction="row" spacing={1} alignItems="center">
          {(() => { const holder = (me.team?.seat_holders || []).find((entry) => String(entry.user_id) === String(seat.user_id)); return <Stack><Typography>{holder?.name || holder?.email || String(seat.user_id)}</Typography>{holder?.name && <Typography color="text.secondary">{holder.email}</Typography>}</Stack>; })()}
          <Button disabled={busy} onClick={() => updateSeat(() => api.removeSeat({ userId: seat.user_id }))}>{t('Billing.SEAT_REMOVE')}</Button>
        </Stack>)}
        {hasSeatLimit ? <Typography color="text.secondary">{t('Billing.ERROR_SEAT_LIMIT')}</Typography> : <Stack direction="row" spacing={1}>
          {Array.isArray(seatCandidates) ? <TextField select SelectProps={{ displayEmpty: true, SelectDisplayProps: { 'aria-label': t('Billing.SEAT_PICK'), 'aria-labelledby': undefined } }} size="small" value={seatInput} onChange={(event) => setSeatInput(event.target.value)} sx={SUBSCRIPTION_SECTION_SEAT_SELECT_SX}>
            <MenuItem value="">{t('Billing.SEAT_PICK')}</MenuItem>
            {eligibleSeatCandidates.map((candidate) => <MenuItem key={String(candidate.id)} value={String(candidate.id)}><Stack><Typography>{candidate.name}</Typography>{candidate.email && <Typography variant="body2" color="text.secondary">{candidate.email}</Typography>}</Stack></MenuItem>)}
          </TextField> : <TextField size="small" label={t('Billing.SEAT_USER')} value={seatInput} onChange={(event) => setSeatInput(event.target.value)} />}
          <Button sx={SUBSCRIPTION_SECTION_SEAT_ADD_SX} disabled={busy || (Array.isArray(seatCandidates) ? !selectedSeatCandidate : !seatInput.trim())} onClick={() => updateSeat(() => {
            if (Array.isArray(seatCandidates)) {
              return selectedSeatCandidate ? api.addSeat({ userId: selectedSeatCandidate.id }) : undefined;
            }
            return seatInput.includes('@') ? api.addSeat({ email: seatInput.trim() }) : api.addSeat({ userId: seatInput.trim() });
          })}>{t('Billing.SEATS_ADD')}</Button>
        </Stack>}
        {seatError && <Alert severity="error" sx={SUBSCRIPTION_SECTION_ALERT_SX}>{typeof seatError === 'string' ? t(seatError) : t('Billing.ERROR_LOAD')}</Alert>}
      </Stack>}
      {actionError && <Alert severity="error" sx={SUBSCRIPTION_SECTION_ALERT_SX}>{t(actionError)}</Alert>}
      {!internal && access.source === 'free' && subscriptionPlans.length > 0 && <PlanPicker plans={subscriptionPlans} kinds={[project ? 'object_subscription' : 'subscription']} me={me} api={api} redirect={redirect} allowedHosts={allowedHosts} describePlan={describePlan} onRefresh={refresh} scopeKey={scopeKey} checkoutContext={checkoutContext} disabled={!purchaseAllowed} />}
      {me.seat && typeof me.seat === 'object' && formatDate(me.seat.ends_at, i18n.language) && <Stack spacing={0.25}>
        <Typography>{t('Billing.OP_SEAT_UNTIL', { date: formatDate(me.seat.ends_at, i18n.language) })}</Typography>
        {typeof me.seat.payer_name === 'string' && me.seat.payer_name.trim() && <Typography color="text.secondary">{t('Billing.SEAT_PAYER', { name: me.seat.payer_name })}</Typography>}
      </Stack>}
    </>}

    {contracts.length > 0 && <Stack spacing={1}>
      {contracts.map((contract) => <ContractSummary key={contract.reference || contract.plan_key} contract={contract} onCancel={() => setSelectedContract(contract)} />)}
    </Stack>}
    {contractLoadError && <Alert severity="error" sx={SUBSCRIPTION_SECTION_ALERT_SX}>{t('Billing.CONTRACT_LOAD_ERROR')}</Alert>}
    <CancellationDialog open={Boolean(selectedContract)} contract={selectedContract} api={api} onClose={closeCancellation} onCancelled={() => setReloadAfterCancellation(true)} />

    {published && me.effective && <Stack spacing={0.5}>
      {typeof me.effective.purchase_allowed === 'boolean' && <Typography>{t('Billing.PURCHASE_PERMISSION', { value: t(purchaseAllowed ? 'Billing.PERMISSION_YES' : 'Billing.PERMISSION_NO') })}</Typography>}
      {Number.isFinite(me.effective.monthly_tokens) && <Typography>{t('Billing.TOKENS_MONTHLY', { tokens: formatTokens(me.effective.monthly_tokens, i18n.language, { maximumFractionDigits: 12 }) })}</Typography>}
      {Number.isSafeInteger(me.effective.monthly_chf) && <Typography>{t('Billing.MONTHLY_CAP', { amount: formatPrice(me.effective.monthly_chf, i18n.language, 'CHF') })}</Typography>}
      {Number.isSafeInteger(me.effective.request_chf) && <Typography>{t('Billing.REQUEST_CAP', { amount: formatPrice(me.effective.request_chf, i18n.language, 'CHF') })}</Typography>}
    </Stack>}
    <CheckoutStatus api={api} checkoutAttempt={checkoutAttempt} onPaid={refresh} />
    <Stack direction="row" spacing={1} alignItems="center"><Typography>{t('Billing.BALANCE_LABEL')}</Typography><TokenBalanceBadge balance={tokens.balance} fractional={fractional} /></Stack>
    <Typography>{t('Billing.BALANCE', { tokens: formatTokens(tokens.balance, i18n.language, { maximumFractionDigits: fractional ? 12 : 0 }) })}</Typography>
    {access.status === 'read_only' && tokens.balance > 0 && retainedPurchase && <Typography>{t('Billing.RESIDUAL_TOKENS')}</Typography>}
    {tokens.balance === 0 && <Alert severity="info" sx={SUBSCRIPTION_SECTION_ALERT_SX}>{t('Billing.TOKENS_EXHAUSTED')}</Alert>}
    <TokenOriginTable tokens={tokens} />
    {personalAllowed && teamPlans.length > 0 && <PlanPicker plans={teamPlans} kinds={['team_package']} me={me} api={api} redirect={redirect} allowedHosts={allowedHosts} onRefresh={refresh} scopeKey={scopeKey} checkoutContext={checkoutContext} disabled={!purchaseAllowed} />}
    {personalAllowed && packagePlans.length > 0 && <Stack spacing={1}>
      <Typography variant="h6">{t('Billing.BUY_PACKAGE')}</Typography>
      {publishedPackages.length > 0 && <PlanPicker plans={publishedPackages} kinds={['token_package']} me={me} api={api} redirect={redirect} allowedHosts={allowedHosts} onRefresh={refresh} scopeKey={scopeKey} checkoutContext={checkoutContext} disabled={!purchaseAllowed} />}
      {legacyPackages.map((plan) => <Stack key={plan.key} direction="row" spacing={1} alignItems="center">
        <Typography>{formatPrice(plan.amount_cents, i18n.language)} · {t('Billing.PACKAGE_TOKENS', { tokens: formatTokens(plan.tokens, i18n.language) })}</Typography>
        <Button disabled={busy || me.effective?.purchase_allowed === false} onClick={() => safeRedirect(() => api.startCheckout(plan.key), 'Billing.ERROR_CHECKOUT')}>{t('Billing.PACKAGE_BUY')}</Button>
      </Stack>)}
    </Stack>}
    {withdrawal && <WithdrawalSection api={api} plans={me.plans} sessionWithdrawals={withdrawnPurchases} onWithdrawn={(result, purchase) => {
      if (purchase?.id != null) setWithdrawnPurchases((current) => ({ ...current, [purchase.id]: { result, purchase } }));
      reload();
    }} />}
  </Stack>;
}

export default SubscriptionSection;
