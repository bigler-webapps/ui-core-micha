// Server answers for the "My account" entry (UCM-AUTH-21). Invented data, held in memory; the responses are active
// only after `enableAccountHarness()`, so other entries keep their own.

const HEADLESS = '/api/auth/browser/v1/account';
const TOTP_SECRET = 'JBSWY3DPEHPK3PXP';
const RECOVERY_CODES = [
  '4f7a-91kd', 'm2xq-77pt', 'c8rn-30ve', 'h5wj-64zs', 'b9ty-18fu',
  'q3lk-52ga', 'v6dm-85xh', 'n1ps-40cw', 'r7ze-29bj', 'k4uh-63yt',
];

export const accountHarnessUser = {
  id: 5,
  email: 'lina.exempel@example.org',
  first_name: 'Lina',
  last_name: 'Exempel',
  language: 'de',
  security_state: { has_totp: false, has_webauthn: true, required_auth_factor_count: 1 },
  account_deletion_offered: true,
};

// "Delete account" (UCM-AUTH-25): the code of the invented mail, and a password the server refuses.
export const DELETION_CODE = '123456';
export const DELETION_WRONG_PASSWORD = 'nicht-mein-passwort';
const DELETION = '/api/users/current/account-deletion/';
const OPEN_MATTERS = [
  {
    code: 'events.registration',
    title: 'Skiweekend 2027',
    summary: 'Du bist angemeldet. Melde dich zuerst ab.',
    path: '/events/7',
    action_label: 'Öffnen',
  },
  {
    code: 'expenses.unpaid',
    title: 'Auslage «Znüni»',
    summary: '42.50 CHF sind noch nicht ausbezahlt.',
    path: '/expenses/3',
    action_label: 'Ansehen',
  },
];

/** What the server says about deleting, by scene. */
function deletionStatus(scene) {
  const withoutPassword = scene === 'loeschengoogle' || scene === 'loeschenbestaetigt';
  const matters = scene === 'loeschenoffen' ? OPEN_MATTERS : [];
  // Without an offset: the screen shows this day and time wherever the preview runs.
  const availableFrom = scene === 'loeschengesperrt' ? '2026-12-30T14:30:00' : null;
  return {
    offered: true,
    can_delete: !matters.length && !availableFrom,
    available_from: availableFrom,
    open_matters: matters,
    deleted: ['Dein Profil, deine Anmeldungen und deine Einstellungen werden gelöscht.'],
    kept: ['Deine Nachrichten bleiben bei den anderen ohne deinen Namen stehen. Zahlungen bleiben in der Abrechnung.'],
    confirmation: withoutPassword
      ? { method: 'reauthentication', providers: ['google'], passkey: false, window_seconds: 300 }
      : { method: 'password' },
  };
}

let state = null;

export function enableAccountHarness(scene) {
  if (state) return;
  state = {
    scene,
    user: { ...accountHarnessUser },
    totp: false,
    passkeys: [{ id: 1, name: 'iPhone', created_at: '2026-05-04T10:00:00Z', last_used_at: '2026-12-20T10:00:00Z' }],
    connections: [{
      uid: 'google-1',
      display: 'lina.exempel@example.org',
      provider: { id: 'google', name: 'Google', flows: ['provider_redirect'] },
    }],
  };
}

const notSetUp = (config) => Promise.reject({
  config,
  response: {
    status: 404,
    data: {
      status: 404,
      meta: {
        secret: TOTP_SECRET,
        totp_url: `otpauth://totp/JG:lina.exempel%40example.org?secret=${TOTP_SECRET}&issuer=JG`,
      },
    },
  },
});

function authenticators() {
  const list = [];
  if (state.totp) list.push({ type: 'totp' });
  if (state.passkeys.length) list.push({ type: 'webauthn' });
  if (state.totp) list.push({ type: 'recovery_codes', total_code_count: 10, unused_code_count: 10 });
  return list;
}

const refused = (config, status, code) => Promise.reject({ config, response: { status, data: { code } } });

function deletionResponse(request, config) {
  if (request === `get ${DELETION}`) return deletionStatus(state.scene);
  if (request === `post ${DELETION}prepare/`) return { method: 'reauthentication', window_seconds: 300 };
  if (request === `post ${DELETION}code/`) {
    if (state.scene === 'loeschenohnemail') return refused(config, 503, 'Auth.ACCOUNT_DELETION_CODE_NOT_SENT');
    return { code: 'Auth.ACCOUNT_DELETION_CODE_SENT', expires_in: 600 };
  }
  if (request === `post ${DELETION}`) {
    const { password, code } = JSON.parse(config.data || '{}');
    if (password === DELETION_WRONG_PASSWORD) return refused(config, 400, 'Auth.ACCOUNT_DELETION_PASSWORD_INVALID');
    if (code !== DELETION_CODE) return refused(config, 400, 'Auth.ACCOUNT_DELETION_CODE_INVALID');
    return { code: 'Auth.ACCOUNT_DELETED' };
  }
  return null;
}

// "Confirm it is you" (UCM-AUTH-30): the password the server refuses is the one of the deletion; codes are the same.
const REAUTH = '/api/auth/browser/v1/auth';

function reauthResponse(request, config) {
  const { password, code } = JSON.parse(config.data || '{}');
  if (request === `post ${REAUTH}/reauthenticate`) {
    return password === DELETION_WRONG_PASSWORD ? refused(config, 400, 'incorrect_password') : { status: 200 };
  }
  if (request === `post ${REAUTH}/reauthenticate/code/request`) return { status: 200 };
  if (request === `post ${REAUTH}/reauthenticate/code/confirm` || request === `post ${REAUTH}/2fa/reauthenticate`) {
    return code === DELETION_CODE ? { status: 200 } : refused(config, 400, 'incorrect_code');
  }
  return null;
}

/** The body for a request of the account page, or `null` when the request is not one of them. */
export function accountResponse(method, url, config) {
  if (!state) return null;
  const request = `${method} ${url}`;
  const body = () => JSON.parse(config.data || '{}');

  if (request === `post ${HEADLESS}/password/change`) return { status: 200 };
  if (request === `get ${HEADLESS}/authenticators`) return { status: 200, data: authenticators() };
  if (request === `get ${HEADLESS}/authenticators/totp`) {
    return state.totp ? { status: 200, data: { type: 'totp' } } : notSetUp(config);
  }
  if (request === `post ${HEADLESS}/authenticators/totp`) {
    state.totp = true;
    return { status: 200 };
  }
  if (request === `delete ${HEADLESS}/authenticators/totp`) {
    state.totp = false;
    return { status: 200 };
  }
  if (url === `${HEADLESS}/authenticators/recovery-codes`) {
    return { status: 200, data: { unused_codes: RECOVERY_CODES, total_code_count: 10, unused_code_count: 10 } };
  }
  if (request === `get ${HEADLESS}/providers`) return { status: 200, data: state.connections };
  if (request === `delete ${HEADLESS}/providers`) {
    const { account } = body();
    state.connections = state.connections.filter((item) => item.uid !== account);
    return { status: 200, data: state.connections };
  }
  if (request === 'get /api/users/passkeys/') return state.passkeys;
  const passkey = method === 'delete' && String(url).match(/^\/api\/users\/passkeys\/(\d+)\/$/);
  if (passkey) {
    state.passkeys = state.passkeys.filter((item) => item.id !== Number(passkey[1]));
    return {};
  }
  if (request === 'patch /api/users/current/') {
    state.user = { ...state.user, ...body() };
    return state.user;
  }
  return deletionResponse(request, config) ?? reauthResponse(request, config);
}
