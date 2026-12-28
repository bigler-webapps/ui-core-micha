// The calls of "delete my account" (django-core-micha `docs/design/account-deletion.md`). Every failure is
// normalised: `code` is the server's code (else the fallback), `status` is null when no answer arrived, `raw` is the
// body of the answer.
import apiClient from '../auth/apiClient';
import { HEADLESS_BASE, USERS_BASE } from '../auth/authConfig';
import { normaliseApiError } from '../utils/auth-errors';
import { ensureWebAuthnSupport, serializeCredential } from '../utils/webauthn';

const DELETION_URL = `${USERS_BASE}/current/account-deletion/`;
const PASSKEY_URL = `${HEADLESS_BASE}/auth/webauthn/reauthenticate`;

async function call(request, fallbackCode) {
  try {
    const response = await request();
    return response.data;
  } catch (error) {
    throw normaliseApiError(error, fallbackCode);
  }
}

/** What is open, what goes and stays, and how the person confirms. */
export async function fetchAccountDeletion(config) {
  const data = await call(() => apiClient.get(DELETION_URL, config), 'MyAccount.LOAD_FAILED');
  // Anything else is not an answer of this route and must not be read as "nothing is open".
  if (!data?.confirmation) throw normaliseApiError(new Error('MyAccount.LOAD_FAILED'), 'MyAccount.LOAD_FAILED');
  return data;
}

/** Starts the window in which an account without a password confirms by signing in again. */
export function prepareAccountDeletion() {
  return call(() => apiClient.post(`${DELETION_URL}prepare/`, {}), 'MyAccount.DELETE_PREPARE_FAILED');
}

/** Has the one-time code sent to the address of the account. */
export function sendAccountDeletionCode() {
  return call(() => apiClient.post(`${DELETION_URL}code/`, {}), 'MyAccount.DELETE_SEND_FAILED');
}

/** Deletes the own account: `{ password, code }`, or `{ code }` after confirming by sign-in. */
export function deleteOwnAccount(body) {
  return call(() => apiClient.post(DELETION_URL, body), 'MyAccount.DELETE_FAILED');
}

/** The library's "confirm it is you" with a passkey. */
export async function confirmAccountDeletionWithPasskey() {
  const failed = 'MyAccount.DELETE_PASSKEY_FAILED';
  try {
    ensureWebAuthnSupport();
  } catch (error) {
    throw normaliseApiError(error, 'Auth.PASSKEY_NOT_SUPPORTED');
  }
  // `skipReauth`: this is itself a way to confirm again and must not open the dialog.
  const answer = await call(() => apiClient.get(PASSKEY_URL, { skipReauth: true }), failed);
  const data = answer?.data || answer;
  const options = data?.request_options || data;
  let assertion;
  try {
    const publicKey = window.PublicKeyCredential.parseRequestOptionsFromJSON(options?.publicKey || options);
    assertion = await navigator.credentials.get({ publicKey });
  } catch (error) {
    throw normaliseApiError(error, error?.name === 'NotAllowedError' ? 'Auth.PASSKEY_CANCELLED' : failed);
  }
  await call(() => apiClient.post(PASSKEY_URL, { credential: serializeCredential(assertion) }, { skipReauth: true }), failed);
}
