import React, { useEffect, useId, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogTitle, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useTranslation } from 'react-i18next';
import { PeopleSidePanel } from '../../people/PeopleSidePanel';
import { ATTEMPT_KEY } from '../CheckoutStatus';
import { priceOf } from '../billingState';
import { errorCode, errorStatus } from '../errors';
import { formatCount, formatMoney } from '../format';
import { isTrustedPaymentUrl } from '../safeUrl';
import { PURCHASE_KINDS } from '../wire';
import { LegalLinks, hasLegalLinks } from './LegalFooter';
import { PurchaseBody } from './PurchaseBody';
import { subscriptionName } from './SubscriptionCard';

// 409 answers that no repetition can change; the page reports them and reloads.
const REFUSALS = {
  already_subscribed: 'Billing.SUB_ERR_ALREADY',
  already_in_team: 'Billing.SUB_ERR_IN_TEAM',
};

const PANEL_LEGAL_SX = { flex: 1, justifyContent: 'center' };
const WINDOW_LEGAL_SX = { flex: 'none', justifyContent: 'center', borderTop: 1, borderColor: 'divider', px: 3, py: 1.5 };

const rememberAttempt = (reference) => {
  if (!reference) return;
  try {
    window.sessionStorage.setItem(ATTEMPT_KEY, reference);
  } catch {
    // Without storage the return page still has the reference of the query parameter.
  }
};

/**
 * Confirms one product before the payment page: a side panel from the right from 600 px, a compact window in the
 * middle below. Both hold the same content, so the state of a running request survives a change of the width. Before
 * the payment stand price with tax, the facts (tokens, seats, notice, seller) and the legal links. `accessHint` says
 * that tokens alone give no access.
 */
export function PurchaseDialog({
  api, offer, currency, legal = {}, byOwner = false, accessHint = null, navigate, allowedHosts, onStart, onRefused, onClose,
}) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const compact = useMediaQuery(theme.breakpoints.down('sm'), { noSsr: true });
  const titleId = useId();
  // 'leaving': the browser is on its way to the payment page, so only "Zurück" stays usable.
  const [phase, setPhase] = useState('idle');
  const [failed, setFailed] = useState(false);
  // A late checkout answer must not redirect after the dialog is gone (leaving the page, another account). The effect
  // sets the flag on every run: React's strict mode runs it, cleans it up and runs it again.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const isPackage = offer.kind === PURCHASE_KINDS.PACKAGE;
  const isTeam = offer.kind === PURCHASE_KINDS.TEAM;
  const count = (value) => formatCount(value, i18n.language);
  const tokens = Number.isFinite(offer.tokens) ? count(offer.tokens) : null;
  const seats = isTeam && Number.isFinite(offer.max_members) ? count(offer.max_members) : null;
  const title = isPackage
    ? t('Billing.BUY_PACKAGE_TITLE', { tokens: count(offer.tokens) })
    : t('Billing.BUY_SUBSCRIBE_TITLE', { name: subscriptionName(t, { kind: offer.kind, product: offer }) });
  const seller = [t('Billing.BUY_LABEL_SELLER'), legal.seller];
  // A notice of blanks is none: the kit's sentence must not give way to an empty line before a payment.
  const notice = typeof legal.notice === 'string' ? legal.notice.trim() : legal.notice;
  const rows = isPackage ? [
    [t('Billing.BUY_LABEL_TOKENS'), tokens],
    [t('Billing.BUY_LABEL_CREDIT'), t('Billing.BUY_CREDIT_OWN')],
    seller,
  ] : [
    [t('Billing.BUY_LABEL_TOKENS'), tokens === null ? null : t('Billing.BUY_VALUE_PER_MONTH', { amount: tokens })],
    seats === null ? null : byOwner
      ? [t('Billing.BUY_LABEL_SEATS'), t('Billing.BUY_SEATS', { max: seats })]
      : [t('Billing.BUY_LABEL_MEMBERS'), t('Billing.BUY_MEMBERS_UP_TO', { max: seats })],
    [t('Billing.BUY_LABEL_NOTICE'), notice || t('Billing.BUY_NOTICE')],
    seller,
  ].filter(Boolean);

  const proceed = async () => {
    onStart?.();
    setFailed(false);
    setPhase('pending');
    try {
      const result = await api.startCheckout({ productId: offer.id, currency, locale: i18n.language });
      if (!mounted.current) return;
      if (!isTrustedPaymentUrl(result?.url, allowedHosts)) throw new Error('The checkout answer carries no trusted payment link.');
      rememberAttempt(result.attempt?.reference);
      navigate(result.url);
      setPhase('leaving');
    } catch (error) {
      if (!mounted.current) return;
      const refusal = errorStatus(error) === 409 ? REFUSALS[errorCode(error)] : undefined;
      if (refusal) {
        onRefused(refusal);
        return;
      }
      setFailed(true);
      setPhase('idle');
    }
  };

  const close = phase === 'pending' ? undefined : onClose;
  const body = (
    <PurchaseBody
      price={formatMoney(priceOf(offer, currency), currency, i18n.language)}
      recurring={!isPackage}
      rows={rows}
      accessHint={accessHint}
      failed={failed}
      phase={phase}
      onProceed={proceed}
      onClose={onClose}
    />
  );

  if (compact) {
    return (
      <Dialog open maxWidth="xs" fullWidth aria-labelledby={titleId} onClose={close}>
        <DialogTitle id={titleId}>{title}</DialogTitle>
        <DialogContent>{body}</DialogContent>
        <LegalLinks legal={legal} sx={WINDOW_LEGAL_SX} />
      </Dialog>
    );
  }
  return (
    <PeopleSidePanel
      open
      title={title}
      onClose={close}
      actions={hasLegalLinks(legal) ? <LegalLinks legal={legal} sx={PANEL_LEGAL_SX} /> : undefined}
    >
      {body}
    </PeopleSidePanel>
  );
}

export default PurchaseDialog;
