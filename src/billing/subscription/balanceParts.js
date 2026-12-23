// What is left, split into the parts that served data can tell apart. Pure functions over `me/` and `team/`.
import { expiringOf } from '../billingState';
import { PURCHASE_KINDS } from '../wire';

const positive = (value) => Number.isInteger(value) && value > 0;
const rows = (value) => (Array.isArray(value) ? value.filter((row) => row && typeof row === 'object') : []);
const sum = (grants, key) => grants.reduce((total, grant) => total + grant[key], 0);

// Grants that still count: a remainder, and no end or one that lies ahead.
const openGrants = (me, now) => rows(me?.tokens?.grants).filter((grant) => positive(grant.remaining)
  && (grant.expires_at === null || grant.expires_at === undefined || Date.parse(grant.expires_at) > now.getTime()));

const part = (key, amount, grants, now) => ({
  key,
  amount,
  // The whole is only known where every grant of the part names what was granted.
  total: grants.length > 0 && grants.every((grant) => positive(grant.amount)) && amount <= sum(grants, 'amount')
    ? sum(grants, 'amount')
    : null,
  expiring: expiringOf({ tokens: { grants } }, now),
  // Tokens without an end; only these may be said not to expire.
  lasting: sum(grants.filter((grant) => !grant.expires_at), 'remaining'),
});

const grantedPart = (key, grants, now) => part(key, sum(grants, 'remaining'), grants, now);

// Without the origin of the grants the balance stays one number, with no whole.
const wholeBalance = (balance, grants, now) => ({ ...part('total', balance, grants, now), total: null });

/**
 * The parts of the own tokens: monthly tokens of the own subscription, trial tokens, and the rest.
 * `monthlyPlan` and `trialRunning` keep a used-up part visible, whose grant the core no longer lists.
 */
export function ownBalanceParts(me, { monthlyPlan = false, trialRunning = false } = {}, now = new Date()) {
  const grants = openGrants(me, now);
  const balance = Number.isFinite(me?.balance) ? me.balance : 0;
  const known = grants.every((grant) => typeof grant.origin === 'string');
  const listed = Array.isArray(me?.tokens?.grants);
  if (!known || (!listed && balance > 0)) return [wholeBalance(balance, grants, now)];

  const plan = grants.filter((grant) => grant.origin === 'plan');
  const trial = grants.filter((grant) => grant.origin === 'trial');
  const rest = grants.filter((grant) => !['plan', 'trial'].includes(grant.origin));
  const parts = [];
  if (plan.length || monthlyPlan) parts.push(grantedPart('plan', plan, now));
  if (trial.length || trialRunning) parts.push(grantedPart('trial', trial, now));
  // The server counts credit-back adjustments in `balance` but in no grant; these tokens have no end.
  const adjusted = Math.max(0, balance - sum(grants, 'remaining'));
  if (rest.length || adjusted > 0) {
    const bought = adjusted === 0 && rest.every((grant) => grant.origin === 'package');
    const own = grantedPart(bought ? 'bought' : 'own', rest, now);
    // Bought tokens are not measured against what was bought.
    parts.push({ ...own, amount: own.amount + adjusted, lasting: own.lasting + adjusted, total: null });
  }
  return parts.length ? parts : [wholeBalance(balance, grants, now)];
}

/**
 * The monthly tokens of the plan behind the shared balance. The plan id comes from served data only: the own team
 * purchase, else `effective.plan`. Null when the data do not name it or the catalogue no longer offers it.
 */
export function sharedPlanTokens(me, subscription) {
  const planId = (subscription?.kind === PURCHASE_KINDS.TEAM ? subscription.productId : null) ?? me?.effective?.plan;
  if (planId === null || planId === undefined) return null;
  const plan = rows(me?.catalogue).find((row) => row.kind === PURCHASE_KINDS.TEAM && row.id === planId);
  return positive(plan?.tokens) ? plan.tokens : null;
}

/** The shared balance with its whole, which is left out when the balance is larger (overlapping periods). */
export function sharedBalance(me, subscription, amount) {
  const tokens = sharedPlanTokens(me, subscription);
  return { amount, total: tokens !== null && amount <= tokens ? tokens : null };
}
