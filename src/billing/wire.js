export const PURCHASE_KINDS = { PERSONAL: 'personal_monthly', TEAM: 'team_monthly', PACKAGE: 'token_package' };
export const PURCHASE_STATUSES = { PENDING: 'pending', ACTIVE: 'active', CANCEL_SCHEDULED: 'cancel_scheduled', ENDED: 'ended', REFUNDED: 'refunded' };
export const CURRENCIES = ['chf', 'usd', 'eur'];
export const BILLING_GROUPS = { USER: 'user', PRIVILEGED: 'privileged', OPERATOR: 'operator' };
export const CHECKOUT_LOCALES = ['de', 'en', 'fr'];

const withSlash = (base) => base.replace(/\/$/, '') + '/';
const segment = (value) => encodeURIComponent(value);

// An empty or dot segment would change which route the URL addresses.
const isPathSegment = (value) => !['', '.', '..'].includes(value.trim());
export const isProjectRef = (value) => typeof value === 'string' && value.split('/').every(isPathSegment);
// The core's attempt references are url-safe tokens; the value may come from a query parameter.
export const isAttemptReference = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);

export const billingApiUrls = (base = '/api/billing/') => {
  const root = withSlash(base);
  return {
    me: root + 'me/',
    checkout: root + 'checkout/',
    checkoutAttempt: (reference) => root + `checkout/attempts/${segment(reference)}/`,
    trial: root + 'trial/',
    purchaseCancel: (id) => root + `purchases/${segment(id)}/cancel/`,
    purchaseResume: (id) => root + `purchases/${segment(id)}/resume/`,
    team: root + 'team/',
    teamName: root + 'team/name/',
    teamInvitations: root + 'team/invitations/',
    teamInvitation: (id) => root + `team/invitations/${segment(id)}/`,
    teamInvitationAccept: (id) => root + `team/invitations/${segment(id)}/accept/`,
    teamInvitationDecline: (id) => root + `team/invitations/${segment(id)}/decline/`,
    teamMember: (userId) => root + `team/members/${segment(userId)}/`,
    // Seats where projects count by their owner: the people of own projects, and giving one of them a seat.
    teamPeople: root + 'team/people/',
    teamSeats: root + 'team/seats/',
    // A project reference is opaque and may contain slashes, which stay path separators.
    teamBinding: (projectRef) => root + `team/bindings/${String(projectRef).split('/').map(segment).join('/')}/`,
    teamLeave: root + 'team/leave/',
    teamSources: root + 'team/sources/',
    operatorOverview: root + 'operator/overview/',
    operatorAccounts: root + 'operator/accounts/',
  };
};

export const groupsApiUrls = (base = '/api/ai-policy/') => {
  const root = withSlash(base);
  return {
    list: root + 'groups/',
    detail: (userId) => root + `groups/${segment(userId)}/`,
  };
};
