// Reads the ways to confirm again out of an answer of the server. What the server names decides what the dialog
// offers; nothing is guessed here.
import { REAUTH_FLOW_IDS } from '../offline/data/sessionHook';

/** Where the server puts its signal: the body itself, else the first of `errors`, else `detail`. */
export function extractAuthSignal(data) {
  if (!data) return { code: null, i18nKey: null };

  if (typeof data === 'string') {
    try {
      return extractAuthSignal(JSON.parse(data));
    } catch {
      return { code: null, i18nKey: null };
    }
  }

  if (typeof data !== 'object') return { code: null, i18nKey: null };

  const read = (source) => ({
    code: typeof source.code === 'string' ? source.code : null,
    i18nKey: typeof source.i18nKey === 'string' ? source.i18nKey : null,
  });
  if (typeof data.code === 'string' || typeof data.i18nKey === 'string') return read(data);
  if (Array.isArray(data.errors) && data.errors.length > 0) return read(data.errors[0] || {});
  if (data.detail && typeof data.detail === 'object') return read(data.detail);
  return { code: null, i18nKey: null };
}

/** Whether the server says in its signal that the session is not authenticated. */
export function isNotAuthenticatedSignal({ code, i18nKey }) {
  return code === 'not_authenticated' || i18nKey === 'auth.not_authenticated';
}

function recipientAddress(recipient) {
  if (typeof recipient === 'string') return recipient;
  return typeof recipient?.email === 'string' ? recipient.email : null;
}

/**
 * `null` when the answer is not a request to confirm again. Otherwise
 * `{ password, recipients, app, recovery, passkey }`: the password, the confirmed addresses a code can go to, the
 * authenticator app, the recovery codes (only when the app is not a way, as the app code field takes them too) and a
 * passkey. An empty list of ways is a request all the same: nothing can confirm. Only the code `not_authenticated`
 * together with an empty list is a signed-out session. This is the one rule of the interceptor and of the check before
 * leaving the page.
 */
export function readReauthWays(status, data) {
  if (status !== 401) return null;
  const flows = data?.data?.flows ?? data?.flows;
  if (!Array.isArray(flows)) return null;
  const known = flows.filter((flow) => REAUTH_FLOW_IDS.includes(flow?.id));
  // A list of other flows (sign in, sign up) belongs to a signed-out session.
  if (flows.length > 0 && known.length === 0) return null;

  const ways = { password: false, recipients: [], app: false, recovery: false, passkey: false };
  known.forEach((flow) => {
    if (flow.id === 'reauthenticate') ways.password = true;
    if (flow.id === 'reauthenticate_by_code') {
      const addresses = (Array.isArray(flow.recipients) ? flow.recipients : []).map(recipientAddress).filter(Boolean);
      ways.recipients = [...new Set([...ways.recipients, ...addresses])];
    }
    if (flow.id === 'mfa_reauthenticate') {
      const types = Array.isArray(flow.types) ? flow.types : [];
      if (types.includes('totp')) ways.app = true;
      else if (types.includes('recovery_codes')) ways.recovery = true;
      if (types.includes('webauthn')) ways.passkey = true;
    }
  });
  // `totp` in one flow and only `recovery_codes` in another: the app field takes the recovery codes as well.
  if (ways.app) ways.recovery = false;

  const noWayNamed = orderedWays(ways).length === 0;
  if (noWayNamed && isNotAuthenticatedSignal(extractAuthSignal(data))) return null;
  return ways;
}

/** The address a code goes to: the one of the account if it is among the recipients, otherwise the first. */
export function chooseRecipient(recipients, accountEmail) {
  if (!recipients?.length) return null;
  const own = String(accountEmail || '').toLowerCase();
  return recipients.find((address) => address.toLowerCase() === own) || recipients[0];
}

/** The ways in the order they are offered; the first one is shown when the dialog opens. */
export function orderedWays(ways) {
  return [
    ways.password && 'password',
    ways.recipients.length > 0 && 'mail',
    ways.app && 'app',
    ways.passkey && 'passkey',
    ways.recovery && 'recovery',
  ].filter(Boolean);
}
