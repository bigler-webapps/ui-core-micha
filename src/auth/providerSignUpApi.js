import apiClient, { ensureCsrfToken } from './apiClient';
import { HEADLESS_BASE } from './authConfig';
import { normaliseApiError } from '../utils/auth-errors';

// An account that Google has vouched for and that waits for the person to ask for it (django-core-micha 5.9.0).
// The server keeps it in the session for 15 minutes.
const PROVIDER_SIGNUP_URL = `${HEADLESS_BASE}/auth/provider/signup`;

/** The address of the started registration. */
export async function fetchProviderSignUpEmail() {
  try {
    const res = await apiClient.get(PROVIDER_SIGNUP_URL, { skipAuthRedirect: true });
    const data = res.data?.data;
    const emails = data?.email || [];
    return (emails.find((entry) => entry.primary) || emails[0])?.email || data?.user?.email || '';
  } catch (error) {
    throw normaliseApiError(error, 'Auth.PROVIDER_SIGNUP_FAILED');
  }
}

/** Opens the account and signs the person in. */
export async function confirmProviderSignUp() {
  try {
    await ensureCsrfToken();
    await apiClient.post(PROVIDER_SIGNUP_URL, {}, { skipAuthRedirect: true });
  } catch (error) {
    throw normaliseApiError(error, 'Auth.PROVIDER_SIGNUP_FAILED');
  }
}
