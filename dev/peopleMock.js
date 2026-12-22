// Server answers for the "Verwaltung" entry (UCM-AUTH-22). Invented people, held in memory; the responses are active
// only after `enablePeopleHarness()`, so other entries keep their own.

const USERS = '/api/users';
const NAMES = ['Alex', 'Elia', 'Jonas', 'Levin', 'Lina', 'Mia', 'Nils', 'Noemi', 'Nora', 'Ronja', 'Sam', 'Tim'];
const SURNAMES = ['Beispiel', 'Exempel', 'Muster', 'Vorlage', 'Probe'];

export const peopleHarnessUser = {
  id: 1,
  email: 'lina.exempel@example.org',
  first_name: 'Lina',
  last_name: 'Exempel',
  role: 'admin',
  available_roles: ['member', 'admin'],
  ui_permissions: { can_view_users: true, can_send_invites: true, can_view_auth_policy: true },
};

const person = (id, first, last, role, lastLogin) => ({
  id,
  email: `${first}.${last}@example.org`.toLowerCase(),
  first_name: first,
  last_name: last,
  role,
  last_login: lastLogin,
  successful_login: Boolean(lastLogin),
  is_invited: !lastLogin,
});

const day = (n) => `2026-12-${String((n % 21) + 1).padStart(2, '0')}T09:30:00Z`;

function fewPeople() {
  return [
    person(1, 'Lina', 'Exempel', 'admin', day(20)),
    person(2, 'Mia', 'Muster', 'member', day(18)),
    person(3, 'Nils', 'Beispiel', 'member', day(11)),
    person(4, 'Noemi', 'Probe', 'member', ''),
    person(5, 'Jonas', 'Vorlage', 'admin', day(6)),
    person(6, 'Elia', 'Muster', 'member', day(2)),
    person(7, 'Sam', 'Exempel', 'member', ''),
  ];
}

function manyPeople() {
  return NAMES.flatMap((first, i) => SURNAMES.map((last, j) => {
    const id = i * SURNAMES.length + j + 1;
    return person(id, first, last, i + j === 7 ? 'admin' : 'member', (i * 5 + j) % 9 ? day(i * 7 + j * 3) : '');
  }));
}

let state = null;

export function enablePeopleHarness(scene) {
  if (state) return;
  state = { people: scene === 'viele' ? manyPeople() : fewPeople() };
}

const reject = (config, status, code) => Promise.reject({ config, response: { status, data: { code } } });

/** The body for a request of the people page, or `null` when the request is not one of them. */
export function peopleResponse(method, url, config) {
  if (!state) return null;
  const body = () => JSON.parse(config.data || '{}');
  if (method === 'get' && url === `${USERS}/`) return state.people;
  if (method === 'get' && url === `${USERS}/auth-policy/`) return { allow_admin_invite: true };
  if (method === 'post' && url === `${USERS}/invite/`) return { detail: 'Invitation sent.' };

  const match = String(url).match(new RegExp(`^${USERS}/(\\d+)/(invite-link/|update-role/)?$`));
  if (!match) return null;
  const target = state.people.find((entry) => entry.id === Number(match[1]));
  if (!target) return reject(config, 404, 'not_found');
  if (match[2] === 'invite-link/') {
    return target.successful_login
      ? reject(config, 409, 'Auth.USE_PASSWORD_RESET')
      : { invite_link: `https://example.org/invite/harness-${target.id}` };
  }
  if (match[2] === 'update-role/' && method === 'patch') {
    target.role = body().role;
    return target;
  }
  if (!match[2] && method === 'delete') {
    state.people = state.people.filter((entry) => entry !== target);
    return {};
  }
  return null;
}
