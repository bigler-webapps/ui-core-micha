// The calls of the dialog "confirm it is you". They opt out of the reauthentication gate (`skipReauth`): a refusal
// here is an answer for the dialog, never a reason to open it again.
import { normaliseApiError } from '../utils/auth-errors';
import apiClient from './apiClient';
import { HEADLESS_BASE } from './authConfig';

const OWN = { skipReauth: true };

async function post(path, body) {
  try {
    await apiClient.post(`${HEADLESS_BASE}${path}`, body, OWN);
  } catch (error) {
    throw normaliseApiError(error, 'Auth.REAUTH_ERROR');
  }
}

export const confirmWithPassword = (password) => post('/auth/reauthenticate', { password });
export const requestMailCode = (email) => post('/auth/reauthenticate/code/request', { email });
export const confirmMailCode = (code) => post('/auth/reauthenticate/code/confirm', { code });
export const confirmAppCode = (code) => post('/auth/2fa/reauthenticate', { code });

const CODE_NO_LONGER_VALID = /expire|no_longer|timed_out/i;
const TOO_MANY = /too_many/i;

/**
 * What a refusal means for the dialog: `limit` (too many attempts or codes, later), `expired` (the code is no longer
 * valid, a new one is needed), `wrong` (the password or code is not correct) or `failed` (no answer or a server error).
 * `mailCode`: the refusal answers the confirmation of the code from the mail, where too many wrong tries end the code.
 */
export function refusalKind(error, { mailCode = false } = {}) {
  const status = error?.status;
  const code = String(error?.code || '');
  if (status === 429) return 'limit';
  if (TOO_MANY.test(code)) return mailCode ? 'expired' : 'limit';
  if (status === 409 || CODE_NO_LONGER_VALID.test(code)) return 'expired';
  if (status === 400 || status === 401 || status === 403) return 'wrong';
  return 'failed';
}
