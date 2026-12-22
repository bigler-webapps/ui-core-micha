import { hasSignedIn, toSearchText, userDisplayName } from '../components/userListRules';

export const PAGE_SIZES = [25, 50, 100];
export const SORT_FIELDS = ['name', 'role', 'last_login'];

/** The rights of a person for "Verwaltung", read from the same flags as the account page. */
export function peopleRights(user) {
  const perms = user?.ui_permissions || {};
  const isSuperUser = Boolean(user?.is_superuser);
  const flag = (name) => Boolean(isSuperUser || perms[name]);
  const canLoadPolicy = Boolean(user)
    && (flag('can_view_auth_policy') || flag('can_manage_signup_qr') || flag('can_manage_access_codes'));
  return {
    isSuperUser,
    perms,
    canViewUsers: flag('can_view_users'),
    canSendInvites: flag('can_send_invites'),
    canLoadPolicy,
    canViewAuthPolicy: flag('can_view_auth_policy'),
    canWriteAuthPolicy: flag('can_write_auth_policy'),
    canManageAccessCodes: flag('can_manage_access_codes'),
    canManageSignupQr: flag('can_manage_signup_qr'),
    canViewSupport: flag('can_view_support'),
    canManageHelpers: Boolean(isSuperUser || user?.can_manage_support_agents),
  };
}

/** The name shown for a person: their name, else the address. */
export const personLabel = (user) => userDisplayName(user) || user?.email || user?.username || '';

/** The initials for a person's circle: of their names, else the first letter of the address. */
export function userInitials(user) {
  const initials = [user?.first_name, user?.last_name].filter(Boolean).map((part) => part.charAt(0)).join('')
    || String(user?.email || user?.username || '').charAt(0);
  return initials.toUpperCase();
}

const sortName = (user) => personLabel(user);
const compareText = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
const lastLoginTime = (user) => Date.parse(user?.last_login) || 0;

/**
 * Search by name or address (and what an app declares searchable), the filter "never signed in".
 * `extraSearch(user)` returns more text for an app's own columns.
 */
export function filterPeople(users, { query = '', neverSignedIn = false, extraSearch } = {}) {
  const needle = query.trim().toLocaleLowerCase();
  return users.filter((user) => {
    if (neverSignedIn && hasSignedIn(user)) return false;
    if (!needle) return true;
    const haystack = [personLabel(user), user.email, user.username, user.first_name, user.last_name,
      extraSearch ? extraSearch(user) : ''];
    return haystack.some((entry) => toSearchText(entry).includes(needle));
  });
}

const isEmpty = (value) => value === null || value === undefined || value === '';

const isSized = (value) => ['number', 'boolean'].includes(typeof value) || value instanceof Date;

// Values of an app's column, as the old list's grid orders them: empty first, numbers and dates by size, else as text.
function compareValues(a, b) {
  if (isEmpty(a) || isEmpty(b)) return Number(isEmpty(b)) - Number(isEmpty(a));
  if (isSized(a) && isSized(b)) return Number(a) - Number(b);
  return compareText(a, b);
}

/**
 * Sorted copy. People who never signed in stay at the end when sorting by last sign-in, in both directions.
 * The newest sign-in comes first for `desc`. `roleOf(user)` is the role as it is shown; `valueOf(user)`, when given,
 * sorts by that value instead of `field` (a column of an app).
 */
export function sortPeople(users, field, direction, { roleOf = (user) => user.role || 'none', valueOf } = {}) {
  const sign = direction === 'asc' ? 1 : -1;
  return [...users].sort((a, b) => {
    if (valueOf) {
      const byValue = compareValues(valueOf(a), valueOf(b)) * sign;
      return byValue || compareText(sortName(a), sortName(b));
    }
    if (field === 'last_login') {
      const aSigned = hasSignedIn(a);
      const bSigned = hasSignedIn(b);
      if (aSigned !== bSigned) return aSigned ? -1 : 1;
      const byTime = (lastLoginTime(a) - lastLoginTime(b)) * sign;
      return byTime || compareText(sortName(a), sortName(b));
    }
    if (field === 'role') {
      const byRole = compareText(roleOf(a), roleOf(b)) * sign;
      return byRole || compareText(sortName(a), sortName(b));
    }
    return compareText(sortName(a), sortName(b)) * sign;
  });
}

/** The people on one page and the range shown ("from to of total"; `from` is 0 for an empty list). */
export function pageOf(people, page, size) {
  const lastPage = Math.max(0, Math.ceil(people.length / size) - 1);
  const current = Math.min(page, lastPage);
  const rows = people.slice(current * size, (current + 1) * size);
  return {
    rows,
    page: current,
    lastPage,
    from: rows.length ? current * size + 1 : 0,
    to: current * size + rows.length,
    total: people.length,
  };
}
