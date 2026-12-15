import apiClient from '../auth/apiClient';
import { billingApiUrls } from './wire';

export const isTeamUuid = (value) => typeof value === 'string'
  && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);

// Object-bound consumers supply their own project endpoints. A newly constructed
// personal client has different function identities from defaultBillingApi.
const personalEndpoints = new WeakSet();
export const hasProjectEndpoint = (method) => typeof method === 'function' && !personalEndpoints.has(method);

/**
 * Billing HTTP client. `startCheckout(planKey)` keeps the legacy request shape.
 * Contextual checkout and `resolveCheckoutAttempt` require django-core-micha >= 3.16.0;
 * contextual calls require `{ context, idempotencyKey }` and never accept redirect URLs.
 */
export function createBillingApi(overrides = {}, { apiBase = '/api/billing/' } = {}) {
  const urls = billingApiUrls(apiBase);
  const data = (request) => request.then((response) => response.data);
  const validToken = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(value);
  const defaults = {
    getTeamSubscription: () => data(apiClient.get(urls.me, { params: { team_subscriptions: 1 } })),
    startTeamSubscription: ({ key, interval, currency, offer_revision, team_uuid, idempotencyKey, locale }) => {
      if (!validToken(idempotencyKey) || !isTeamUuid(team_uuid) || !['month', 'year'].includes(interval)
        || !Number.isSafeInteger(offer_revision) || offer_revision <= 0 || !['chf', 'eur'].includes(currency)
        || !['de', 'en', 'fr'].includes(locale) || typeof key !== 'string' || !key.trim()) {
        return Promise.reject(new TypeError('Invalid team subscription selection'));
      }
      return data(apiClient.post(urls.checkout, {
        plan_key: key, term: interval, currency, offer_revision, team_uuid, idempotency_key: idempotencyKey, locale,
      }));
    },
    getMe: () => data(apiClient.get(urls.me)),
    startCheckout: (planKey, options) => {
      const published = ['offerRevision', 'term', 'currency', 'locale'].some((key) => Object.prototype.hasOwnProperty.call(options || {}, key));
      const body = { plan_key: planKey };
      if (published) {
        if (typeof planKey !== 'string' || !planKey.trim() || !Number.isSafeInteger(options.offerRevision) || options.offerRevision <= 0 || !['month', 'year', 'once'].includes(options.term) || !['chf', 'eur'].includes(options.currency) || !['de', 'en', 'fr'].includes(options.locale)) return Promise.reject(new TypeError('A complete published offer selection is required.'));
        Object.assign(body, { offer_revision: options.offerRevision, term: options.term, currency: options.currency, locale: options.locale });
      }
      if (options?.context === undefined || options?.context === null) return data(apiClient.post(urls.checkout, body));
      if (!validToken(options?.idempotencyKey)) return Promise.reject(new TypeError('A valid idempotencyKey is required for contextual checkout.'));
      return data(apiClient.post(urls.checkout, { ...body, context: options.context, idempotency_key: options.idempotencyKey }));
    },
    resolveCheckoutAttempt: (reference) => {
      if (!validToken(reference)) return Promise.reject(new TypeError('A valid checkout attempt reference is required.'));
      return data(apiClient.get(urls.checkoutAttempt(reference)));
    },
    openPortal: (contractReference) => contractReference === undefined ? data(apiClient.post(urls.portal)) : data(apiClient.post(urls.portal, { contract_reference: contractReference })),
    listSeats: () => data(apiClient.get(urls.seats)),
    addSeat: ({ userId, email } = {}) => data(apiClient.post(urls.seats, userId !== undefined ? { user_id: userId } : { email })),
    removeSeat: ({ userId, email } = {}) => data(apiClient.delete(urls.seats, { data: userId !== undefined ? { user_id: userId } : { email } })),
    listWithdrawals: () => data(apiClient.get(urls.withdrawals)),
    previewWithdrawal: (id) => data(apiClient.get(urls.withdrawalPreview(id))),
    confirmWithdrawal: (id) => data(apiClient.post(urls.withdrawalConfirm(id), { confirm: true })),
    listContracts: () => data(apiClient.get(urls.contracts)),
    cancelContract: (reference, body) => data(apiClient.post(urls.contractCancel(reference), body)),
    withdrawContract: (reference) => data(apiClient.post(urls.contractWithdraw(reference), { confirm: true })),
    primeDeclarationCsrf: () => data(apiClient.get(urls.declarationCsrf)),
    submitDeclaration: (body) => data(apiClient.post(urls.declarations, body)),
    confirmDeclaration: (token) => data(apiClient.post(urls.declarationConfirm, { token })),
    getOperatorOverview: ({ month } = {}) => data(month === undefined ? apiClient.get(urls.operatorOverview) : apiClient.get(urls.operatorOverview, { params: { month } })),
    listOperatorAccounts: ({ q, page, pageSize } = {}) => {
      const params = {};
      if (q !== undefined) params.q = q;
      if (page !== undefined) params.page = page;
      if (pageSize !== undefined) params.page_size = pageSize;
      return data(apiClient.get(urls.operatorAccounts, { params }));
    },
    grantFreeAccess: (userId, reason) => data(apiClient.post(urls.operatorFreeAccess(userId), { reason })),
    revokeFreeAccess: (userId) => data(apiClient.delete(urls.operatorFreeAccess(userId))),
  };
  personalEndpoints.add(defaults.startCheckout);
  personalEndpoints.add(defaults.openPortal);
  personalEndpoints.add(defaults.listSeats);
  personalEndpoints.add(defaults.addSeat);
  personalEndpoints.add(defaults.removeSeat);
  personalEndpoints.add(defaults.resolveCheckoutAttempt);
  return { ...defaults, ...overrides };
}

export function createCheckoutIdempotencyKey() {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === 'function') return cryptoApi.randomUUID().replace(/-/g, '_');
  if (typeof cryptoApi?.getRandomValues === 'function') {
    const bytes = new Uint8Array(24);
    cryptoApi.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  throw new Error('A cryptographic random source is required to create a checkout key.');
}

export const defaultBillingApi = createBillingApi();
