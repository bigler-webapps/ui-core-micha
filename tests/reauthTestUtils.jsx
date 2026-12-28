import { act } from '@testing-library/react';

import apiClient from '../src/auth/apiClient';
import { rejectReauth, requestReauth } from '../src/auth/reauth';

const original = apiClient.defaults.adapter;

/**
 * A server behind the real client: every request is recorded and answered by `server.handler({ method, url, body })`,
 * which returns `{ status, data }` (status 200 by default). The real interceptors run.
 */
export function installServer() {
  const server = { calls: [], handler: () => ({}) };
  apiClient.defaults.adapter = async (config) => {
    const call = { method: config.method, url: config.url, body: config.data ? JSON.parse(config.data) : undefined };
    server.calls.push(call);
    const answer = (await server.handler(call, config)) || {};
    const response = { config, headers: {}, statusText: '', status: answer.status ?? 200, data: answer.data ?? {} };
    if (response.status >= 400) throw Object.assign(new Error(`status ${response.status}`), { config, response });
    return response;
  };
  return server;
}

export function removeServer() {
  apiClient.defaults.adapter = original;
}

export const refusal = (status, code) => ({ status, data: { errors: [{ code }] } });
export const askToConfirm = (...flows) => ({ status: 401, data: { status: 401, data: { flows } } });
export const PASSWORD_FLOW = { id: 'reauthenticate' };
export const codeFlow = (...recipients) => ({ id: 'reauthenticate_by_code', recipients });
export const mfaFlow = (...types) => ({ id: 'mfa_reauthenticate', types });

export const noWays = { password: false, recipients: [], app: false, passkey: false };

/** Opens the dialog the way the interceptor does and reports how the wait ended. */
export function openDialog(ways) {
  const outcome = { state: 'pending' };
  act(() => {
    outcome.promise = requestReauth({ ...noWays, ...ways });
  });
  outcome.promise.then(() => { outcome.state = 'resolved'; }, () => { outcome.state = 'rejected'; });
  return outcome;
}

export function closeDialog() {
  act(() => rejectReauth());
}
