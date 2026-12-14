const offerKinds = new Set(['subscription', 'object_subscription']);
const packageKinds = new Set(['team_package', 'token_package']);
const positiveInteger = (value) => Number.isSafeInteger(value) && value > 0;
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// Canonical comparison makes property order irrelevant while preserving every published field.
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (record(value)) return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

export function isPublishedOffer(row) {
  return record(row) && (Object.hasOwn(row, 'offer_revision') || Object.hasOwn(row, 'prices'));
}

export function publishedTerm(row) {
  if (offerKinds.has(row?.kind) && ['month', 'year'].includes(row.interval)) return row.interval;
  if (packageKinds.has(row?.kind) && row.interval === undefined) return 'once';
  return null;
}

export function publishedPrice(row, currency) {
  if (!['chf', 'eur'].includes(currency) || !record(row?.prices) || !positiveInteger(row.prices[currency])) return null;
  return row.prices[currency];
}

function validRow(row) {
  return isPublishedOffer(row) && typeof row.key === 'string' && !!row.key.trim()
    && positiveInteger(row.offer_revision) && publishedTerm(row) !== null
    && publishedPrice(row, 'chf') !== null
    && (row.prices.eur === undefined || publishedPrice(row, 'eur') !== null);
}

// Identity includes the term because a catalogue can publish both terms under one key.
export const publishedIdentity = (row) => JSON.stringify([row?.kind, row?.key, publishedTerm(row)]);

export function validatePublishedSelection(me, selected, currency, { objectPurchaseAllowed = false, paidTermActive = false } = {}) {
  if (!validRow(selected) || publishedPrice(selected, currency) === null || !Array.isArray(me?.plans)) return false;
  const matches = me.plans.filter((row) => publishedIdentity(row) === publishedIdentity(selected));
  if (matches.length !== 1 || !validRow(matches[0]) || canonical(matches[0]) !== canonical(selected)) return false;
  const active = paidTermActive || (me.access?.status === 'active' && me.access.source === 'subscription')
    || (record(me.subscription) && !['cancelled', 'canceled', 'expired', 'ended'].includes(me.subscription.status));
  if (selected.kind === 'object_subscription') return objectPurchaseAllowed === true && !active;
  if (me.object_permissions != null || !['user', 'privileged'].includes(me?.effective?.group) || me.effective.purchase_allowed !== true) return false;
  return selected.kind !== 'subscription' || !active;
}

// Only a currency code is remembered, never an amount, return URL or grant.
export function checkoutCurrency(attempt, selected) {
  const valid = (value) => ['chf', 'eur'].includes(value);
  if (valid(attempt?.currency)) return attempt.currency;
  if (typeof attempt?.reference !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(attempt.reference)) return null;
  try {
    const key = 'billing.currency.' + attempt.reference;
    if (valid(selected)) sessionStorage.setItem(key, selected);
    const stored = sessionStorage.getItem(key);
    return valid(stored) ? stored : null;
  } catch { return null; }
}

export function isStalePublishedCatalogue(previous, incoming, family) {
  const kinds = family === 'offers' ? offerKinds : family === 'packages' ? packageKinds : null;
  if (!kinds || !Array.isArray(previous) || !Array.isArray(incoming)) return true;
  const index = (rows) => {
    const result = new Map(); let revision = null;
    for (const row of rows.filter((item) => kinds.has(item?.kind) && isPublishedOffer(item))) {
      if (!validRow(row) || result.has(publishedIdentity(row)) || (revision !== null && revision !== row.offer_revision)) return null;
      revision = row.offer_revision; result.set(publishedIdentity(row), row);
    }
    return { result, revision };
  };
  const before = index(previous); const after = index(incoming);
  if (!before || !after) return true;
  if (before.revision === null) return false;
  if (after.revision === null || after.revision < before.revision) return true;
  if (after.revision > before.revision) return false;
  return canonical([...before.result.entries()].sort()) !== canonical([...after.result.entries()].sort());
}
