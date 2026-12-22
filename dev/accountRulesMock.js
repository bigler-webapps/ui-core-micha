import { enablePeopleHarness, peopleResponse } from './peopleMock';

const initialPolicy = {
  allow_admin_invite: true,
  allow_self_signup_access_code: true,
  allow_self_signup_open: true,
  allow_self_signup_email_domain: false,
  allow_self_signup_qr: true,
  allowed_email_domains: ['example.org'],
  signup_qr_expiry_days: 30,
  required_auth_factor_count: 1,
  access_code_single_use: true,
};
const initialRequests = [
  { id: 'mia', user: 2, user_email:'mia.muster@example.org', created_at: '2026-12-21T18:40:00', status: 'pending', message: 'Neues Handy, die App mit den Codes ist weg.' },
  { id: 'nils', user: 3, user_email:'nils.beispiel@example.org', created_at: '2026-11-12T12:00:00', status: 'approved' },
];
let state;

export function enableRulesHarness() {
  if (state) return;
  enablePeopleHarness('personen');
  state = {
    policy: { ...initialPolicy },
    codes: [{ id: 1, code: 'FRUEHLING27' }, { id: 2, code: 'TEAM-4821' }],
    codeId: 2,
    qrId: 0,
    requests: initialRequests.map((request) => ({ ...request })),
    helpers: new Set([7]),
  };
}

export function rulesResponse(method, url, config) {
  if (!state) return null;
  const body = () => JSON.parse(config.data || '{}');
  if (method === 'get' && url === '/api/users/') {
    return peopleResponse(method, url, config).map((person) => ({
      ...person,
      ...(person.id === 7 ? { last_name: 'Muster', email: 'sam.muster@example.org' } : {}),
      is_support_agent: state.helpers.has(person.id),
    }));
  }
  const person = url.match(/^\/api\/users\/(\d+)\/$/);
  if (method === 'patch' && person) {
    const id = Number(person[1]);
    if (body().is_support_agent) state.helpers.add(id);
    else state.helpers.delete(id);
    return { id, is_support_agent: state.helpers.has(id) };
  }
  if (url === '/api/users/auth-policy/') {
    if (method === 'patch') state.policy = { ...state.policy, ...body() };
    return state.policy;
  }
  if (method === 'post' && url === '/api/users/signup-qr/') {
    state.qrId += 1;
    return { signup_url: 'https://example.org/signup?fixture=' + state.qrId, expires_at: '2027-01-21T18:40:00',
      max_redemptions: state.qrId === 1 ? 50 : body().max_redemptions };
  }
  if (url === '/api/access-codes/') {
    if (method === 'get') return [...state.codes];
    if (method === 'post') {
      const code = { id: ++state.codeId, code: body().code };
      state.codes.push(code);
      return code;
    }
  }
  if (method === 'delete' && url.startsWith('/api/access-codes/')) {
    state.codes = state.codes.filter((code) => url !== '/api/access-codes/' + code.id + '/');
    return {};
  }
  if (method === 'get' && url === '/api/support/recovery-requests/') {
    return state.requests.filter((request) => !config.params?.status || request.status === config.params.status);
  }
  const decision = url.match(/^\/api\/support\/recovery-requests\/([^/]+)\/(approve|reject)\/$/);
  if (method === 'post' && decision) {
    const request = state.requests.find((entry) => entry.id === decision[1]);
    request.status = decision[2] === 'approve' ? 'approved' : 'rejected';
    return request;
  }
  return null;
}

