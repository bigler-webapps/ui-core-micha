// The names of roles as "Verwaltung" shows them. The server keeps working with the codes.
const ROLE_NAME_KEYS = {
  admin: 'PeopleAdmin.ROLE_ADMIN',
  supervisor: 'PeopleAdmin.ROLE_SUPERVISOR',
  collaborator: 'PeopleAdmin.ROLE_MEMBER',
  member: 'PeopleAdmin.ROLE_MEMBER',
  user: 'PeopleAdmin.ROLE_MEMBER',
  participant: 'PeopleAdmin.ROLE_PARTICIPANT',
  team: 'PeopleAdmin.ROLE_TEAM',
  teacher: 'PeopleAdmin.ROLE_TEACHER',
  student: 'PeopleAdmin.ROLE_STUDENT',
  none: 'PeopleAdmin.ROLE_NONE',
};

const own = (map, key) => Boolean(map) && Object.prototype.hasOwnProperty.call(map, key);

/** The app's own name (`roleLabels[code]`) wins over the package's; a code nobody named is shown as it is. */
export function roleName(code, t, roleLabels) {
  const role = code || 'none';
  if (own(roleLabels, role) && roleLabels[role]) return roleLabels[role];
  return own(ROLE_NAME_KEYS, role) ? t(ROLE_NAME_KEYS[role]) : role;
}
