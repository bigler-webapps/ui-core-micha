import apiClient from './apiClient';
import { USERS_BASE } from './authConfig';
import { requestReauth } from './reauth';
import { readReauthWays } from './reauthWays';

const REAUTHENTICATION_URL = `${USERS_BASE}/reauthentication/`;

/**
 * Asks the server whether confirming again is needed before the page leaves for a provider, and shows the dialog
 * first if so. Resolves `true` when the page may go on, `false` when the person cancelled. Only a 401 with ways to
 * confirm opens the dialog; every other answer (204, 404 of an older server, a failed connection, a signed-out session
 * with `not_authenticated` and no way named) lets the page go on as it did before. The rule is the one of the
 * interceptor: `readReauthWays`.
 */
export async function confirmBeforeLeaving() {
  try {
    await apiClient.get(REAUTHENTICATION_URL, { skipReauth: true, skipAuthRedirect: true });
    return true;
  } catch (error) {
    const ways = readReauthWays(error?.response?.status, error?.response?.data);
    if (!ways) return true;
    try {
      await requestReauth(ways);
      return true;
    } catch {
      return false;
    }
  }
}
