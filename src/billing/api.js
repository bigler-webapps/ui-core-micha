import apiClient from '../auth/apiClient';
import {
  BILLING_GROUPS, CHECKOUT_LOCALES, CURRENCIES, billingApiUrls, groupsApiUrls, isAttemptReference, isProjectRef,
} from './wire';

const MAX_SOURCE_REFS = 100;
const ASSIGNABLE_GROUPS = [BILLING_GROUPS.USER, BILLING_GROUPS.PRIVILEGED];

const nonEmpty = (value) => typeof value === 'string' && value.trim() !== '';
const invalid = (message) => Promise.reject(new TypeError(message));

// The core knows only some languages; for any other the key is omitted and the core chooses.
const checkoutLocale = (locale) => {
  const language = typeof locale === 'string' ? locale.split(/[-_]/)[0] : '';
  return CHECKOUT_LOCALES.includes(language) ? language : null;
};

/** HTTP client of the core's app API: billing under `apiBase`, user groups under `groupsBase`. */
export function createBillingApi(overrides = {}, { apiBase = '/api/billing/', groupsBase = '/api/ai-policy/' } = {}) {
  const urls = billingApiUrls(apiBase);
  const groupUrls = groupsApiUrls(groupsBase);
  const data = (request) => request.then((response) => response.data);
  const binding = (method, projectRef) => (isProjectRef(projectRef)
    ? data(apiClient[method](urls.teamBinding(projectRef)))
    : invalid('A project reference is required.'));
  const defaults = {
    getMe: () => data(apiClient.get(urls.me)),
    startCheckout: ({ productId, currency, locale } = {}) => {
      if (!nonEmpty(productId) || !CURRENCIES.includes(currency)) return invalid('A product and a supported currency are required.');
      const body = { product_id: productId, currency };
      const language = checkoutLocale(locale);
      if (language) body.locale = language;
      return data(apiClient.post(urls.checkout, body));
    },
    resolveCheckoutAttempt: (reference) => (isAttemptReference(reference)
      ? data(apiClient.get(urls.checkoutAttempt(reference)))
      : invalid('A checkout attempt reference is required.')),
    startTrial: () => data(apiClient.post(urls.trial)),
    cancelPurchase: (id) => data(apiClient.post(urls.purchaseCancel(id))),
    resumePurchase: (id) => data(apiClient.post(urls.purchaseResume(id))),
    getTeam: () => data(apiClient.get(urls.team)),
    // An empty name returns the team to the product name.
    renameTeam: (name) => data(apiClient.post(urls.teamName, { name })),
    invite: (email) => data(apiClient.post(urls.teamInvitations, { email })),
    withdrawInvitation: (id) => data(apiClient.delete(urls.teamInvitation(id))),
    acceptInvitation: (id) => data(apiClient.post(urls.teamInvitationAccept(id))),
    declineInvitation: (id) => data(apiClient.post(urls.teamInvitationDecline(id))),
    removeMember: (userId) => data(apiClient.delete(urls.teamMember(userId))),
    leaveTeam: () => data(apiClient.post(urls.teamLeave)),
    getTeamPeople: () => data(apiClient.get(urls.teamPeople)),
    giveSeat: (userId) => (Number.isInteger(userId)
      ? data(apiClient.post(urls.teamSeats, { user_id: userId }))
      : invalid('A user id is required.')),
    bindProject: (projectRef) => binding('put', projectRef),
    unbindProject: (projectRef) => binding('delete', projectRef),
    getTeamSources: (refs = []) => {
      if (!Array.isArray(refs) || refs.length > MAX_SOURCE_REFS) return invalid(`At most ${MAX_SOURCE_REFS} project references are allowed.`);
      if (refs.length === 0) return Promise.resolve({ sources: {} });
      return data(apiClient.get(urls.teamSources, { params: { projects: refs.join(',') } }));
    },
    getOperatorOverview: ({ month } = {}) => data(month === undefined ? apiClient.get(urls.operatorOverview) : apiClient.get(urls.operatorOverview, { params: { month } })),
    listOperatorAccounts: ({ q, page, pageSize } = {}) => {
      const params = {};
      if (q !== undefined) params.q = q;
      if (page !== undefined) params.page = page;
      if (pageSize !== undefined) params.page_size = pageSize;
      return data(apiClient.get(urls.operatorAccounts, { params }));
    },
    listGroups: () => data(apiClient.get(groupUrls.list)),
    setGroup: (userId, group) => (ASSIGNABLE_GROUPS.includes(group)
      ? data(apiClient.put(groupUrls.detail(userId), { group }))
      : invalid('The group must be user or privileged.')),
  };
  return { ...defaults, ...overrides };
}

export const defaultBillingApi = createBillingApi();
