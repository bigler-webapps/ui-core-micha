// Conditions about a person that the old user list and the people parts of "Verwaltung" share, so that a later fix
// reaches both.

export function userDisplayName(user) {
  if (user?.first_name || user?.last_name) {
    return `${user.first_name || ''} ${user.last_name || ''}`.trim();
  }
  return user?.username || '';
}

export const userDeleteName = (user) => userDisplayName(user) || user?.email || user?.username || '';

/** A person who ever signed in successfully (the old list's "Successful Login"). */
export const hasSignedIn = (user) => Boolean(user?.successful_login ?? user?.last_login);

export function defaultCanEditUser(targetUser, currentUser) {
  if (!currentUser) return false;
  if (currentUser.is_superuser) return true;

  const myRole = currentUser.role || 'none';
  const targetRole = targetUser.role || 'none';

  if (myRole === 'admin') return true;

  if (myRole === 'teacher') {
    if (targetUser.id === currentUser.id) return false;
    if (['teacher', 'admin', 'supervisor'].includes(targetRole)) return false;
    return true;
  }
  return false;
}

/** The app's `canEditUser` when it gave one, else the default rule. */
export function resolveCanEdit({ canEditUser, targetUser, currentUser, extraContext }) {
  if (typeof canEditUser === 'function') {
    return Boolean(canEditUser({ targetUser, currentUser, extraContext }));
  }
  return defaultCanEditUser(targetUser, currentUser);
}

/** The app's `canDeleteUser` when it gave one, else whoever may edit. */
export function resolveCanDelete({ canDeleteUser, canEditUser, targetUser, currentUser, extraContext }) {
  if (typeof canDeleteUser === 'function') {
    return Boolean(canDeleteUser({ targetUser, currentUser, extraContext }));
  }
  return resolveCanEdit({ canEditUser, targetUser, currentUser, extraContext });
}

/** The lower-case text of a value as it is searched; lists and objects are joined. */
export const toSearchText = (value) => {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(toSearchText).join(' ');
  if (typeof value === 'object') return Object.values(value).map(toSearchText).join(' ');
  return String(value).toLocaleLowerCase();
};

/** The value an app's extra column sorts by; `valueContext` is `{ user, currentUser, extraContext, t }`. */
export function extraColumnSortValue(column, valueContext) {
  const { user } = valueContext;
  if (typeof column.getSortValue === 'function') return column.getSortValue(valueContext);
  if (typeof column.sortValue === 'function') return column.sortValue(valueContext);
  if (typeof column.getSearchValue === 'function') return column.getSearchValue(valueContext);
  if (user?.[column.key] !== undefined) return user[column.key];
  if (user?.profile?.[column.key] !== undefined) return user.profile[column.key];
  return '';
}

/** The text an app's extra column is searched by. */
export function extraColumnSearchValue(column, valueContext) {
  if (typeof column.getSearchValue === 'function') return column.getSearchValue(valueContext);
  return extraColumnSortValue(column, valueContext);
}

export function isOwnUser(targetUser, currentUser) {
  if (currentUser?.id == null || targetUser?.id == null) return false;
  return String(targetUser.id) === String(currentUser.id);
}
