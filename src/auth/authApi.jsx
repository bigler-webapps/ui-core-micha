import apiClient from './apiClient';
import { HEADLESS_BASE, USERS_BASE, ACCESS_CODES_BASE } from './authConfig';
import { normaliseApiError } from '../utils/auth-errors'; // Beachte den Pfad zu deiner errors.js
import { sendPendingSignOut } from './pendingSignOut';

// --- Internal Helper for CSRF ---
function getCsrfToken() {
  if (typeof document === 'undefined' || !document.cookie) return null;
  const match = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/);
  return match ? match[1] : null;
}

// -----------------------------
// Session & User Core
// -----------------------------

export async function fetchCurrentUser() {
  // Bootstrap-Probe: 401 darf nicht in einen Login-Redirect umschlagen,
  // damit Public-Landings auf "/" sichtbar bleiben. `skipAuthRedirect` ist eine
  // client-seitige axios-Config-Property und wird nicht ans Backend gesendet.
  const res = await apiClient.get(`${USERS_BASE}/current/`, {
    skipAuthRedirect: true,
  });
  return res.data;
}

export async function fetchBootstrap(url) {
  const res = await apiClient.get(url, { skipAuthRedirect: true });
  return res.data;
}

export async function fetchAuthMethods() {
  const res = await apiClient.get('/api/auth-methods/');
  return res.data || {};
}

export async function fetchAuthPolicy() {
  try {
    const res = await apiClient.get(`${USERS_BASE}/auth-policy/`);
    return res.data || {};
  } catch (error) {
    throw normaliseApiError(error, 'Auth.AUTH_POLICY_FETCH_FAILED');
  }
}

export async function updateAuthPolicy(payload) {
  try {
    const res = await apiClient.patch(`${USERS_BASE}/auth-policy/`, payload);
    return res.data || {};
  } catch (error) {
    throw normaliseApiError(error, 'Auth.AUTH_POLICY_UPDATE_FAILED');
  }
}

export async function updateUserProfile(data) {
  try {
    const res = await apiClient.patch(`${USERS_BASE}/current/`, data);
    return res.data;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.PROFILE_UPDATE_FAILED');
  }
}

function normalizeStatementText(data) {
  if (typeof data === 'string') return data;
  if (data && typeof data.content === 'string') return data.content;
  return '';
}

export async function fetchPrivacyStatement() {
  const res = await apiClient.get('/api/utils/privacy/');
  return normalizeStatementText(res.data);
}

export async function fetchCookieStatement() {
  const res = await apiClient.get('/api/utils/cookie/');
  return normalizeStatementText(res.data);
}

export async function fetchHeadlessSession() {
  const res = await apiClient.get(`${HEADLESS_BASE}/auth/session`);
  return res.data;
}

/**
 * Ends the server session. Always resolves, with the outcome:
 * - `'confirmed'`: the server ended the session or said there is none (success, 401, 404, 410),
 * - `'not_reached'`: no response, or a server error (status 500 and above),
 * - `'refused'`: the server answered with another status.
 */
export async function logoutSession() {
  const headers = {};
  const token = getCsrfToken();
  if (token) headers['X-CSRFToken'] = token;

  try {
    await apiClient.delete(`${HEADLESS_BASE}/auth/session`, { headers });
    return 'confirmed';
  } catch (error) {
    const status = error?.response?.status;
    if (!status || status >= 500) return 'not_reached';
    if ([401, 404, 410].includes(status)) return 'confirmed';
    return 'refused';
  }
}

// -----------------------------
// Authentication: Password & MFA
// -----------------------------

export async function loginWithPassword(email, password) {
  // A sign-out that never reached the server goes first, so it cannot end the session opened now.
  const signOutPending = (await sendPendingSignOut()) === 'pending';
  try {
    await apiClient.post(`${HEADLESS_BASE}/auth/login`, { email, password });
    // Nach erfolgreichem Login User holen
    const user = await fetchCurrentUser();
    return { user, needsMfa: false };
  } catch (error) {
    const status = error.response?.status;
    const body = error.response?.data;
    
    // Prüfen auf Allauth Headless MFA Flow (401 + flows)
    const flows = body?.data?.flows || body?.flows || [];
    const mfaFlow = Array.isArray(flows) ? flows.find((f) => f.id === 'mfa_authenticate') : null;

    if (status === 401 && mfaFlow && mfaFlow.is_pending) {
      return { needsMfa: true, availableTypes: mfaFlow.types || [] };
    }
    
    // 409 = Already logged in
    if (status === 409) {
        // While the old sign-out is unconfirmed the current session is the one to be ended: never hand it back.
        if (signOutPending) throw normaliseApiError(error, 'Auth.LOGIN_FAILED');
        try {
          const user = await fetchCurrentUser();
          return { user, needsMfa: false };
        } catch (retryError) {
          throw normaliseApiError(retryError, 'Auth.LOGIN_FAILED');
        }
    }

    throw normaliseApiError(error, 'Auth.LOGIN_FAILED');
  }
}

export async function authenticateWithMFA({ code, credential }) {
  const payload = {};
  if (code) payload.code = code;
  if (credential) payload.credential = credential;

  try {
    const res = await apiClient.post(`${HEADLESS_BASE}/auth/2fa/authenticate`, payload);
    return res.data;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.MFA_AUTHENTICATE_FAILED');
  }
}

// -----------------------------
// Password Management
// -----------------------------

export async function requestPasswordReset(email) {
  try {
    await apiClient.post(`${USERS_BASE}/reset-request/`, { email });
  } catch (error) {
    throw normaliseApiError(error, 'Auth.RESET_REQUEST_FAILED');
  }
}

export async function resetPasswordWithKey(key, newPassword) {
  try {
    await apiClient.post(`${HEADLESS_BASE}/auth/password/reset/key`, { key, password: newPassword });
  } catch (error) {
    throw normaliseApiError(error, 'Auth.RESET_WITH_KEY_FAILED');
  }
}

/** `currentPassword` is left out for an account that has no password yet. */
export async function changePassword(currentPassword, newPassword) {
  try {
    await apiClient.post(`${HEADLESS_BASE}/account/password/change`, {
      ...(currentPassword ? { current_password: currentPassword } : {}),
      new_password: newPassword,
    });
  } catch (error) {
    throw normaliseApiError(error, 'Auth.PASSWORD_CHANGE_FAILED');
  }
}

// Custom UID/Token Reset Flow
// uid and token come from a link the user clicked, so they are untrusted path
// segments: encode them, and refuse the ones encoding cannot make safe
// (`encodeURIComponent` leaves `.` and `..` alone, and URL parsers resolve
// those dot segments out of the reset path).
function resetLinkPath(uid, token) {
  if (typeof uid !== 'string' || typeof token !== 'string') {
    throw new Error('Invalid reset link segment');
  }
  const segments = [uid, token].map((segment) => encodeURIComponent(segment));
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
    throw new Error('Invalid reset link segment');
  }
  return `${USERS_BASE}/password-reset/${segments[0]}/${segments[1]}/`;
}

export async function verifyResetToken(uid, token) {
  try {
    const res = await apiClient.get(resetLinkPath(uid, token));
    return res.data;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.RESET_LINK_INVALID');
  }
}

export async function setNewPassword(uid, token, newPassword) {
  try {
    const res = await apiClient.post(resetLinkPath(uid, token), { new_password: newPassword });
    return res.data;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.RESET_PASSWORD_FAILED');
  }
}

// -----------------------------
// WebAuthn / Passkeys (API Calls Only)
// -----------------------------

export async function getPasskeyRegistrationOptions() {
  const res = await apiClient.get(`${HEADLESS_BASE}/account/authenticators/webauthn`, {
    params: { passwordless: true }
  });
  // Extrahiere nested data Struktur von Allauth
  const data = res.data?.data || res.data;
  return data.creation_options || data;
}

export async function completePasskeyRegistration(credentialJson, name) {
  const res = await apiClient.post(`${HEADLESS_BASE}/account/authenticators/webauthn`, {
    credential: credentialJson,
    name
  });
  return res.data;
}

export async function getPasskeyLoginOptions() {
  const res = await apiClient.get(`${HEADLESS_BASE}/auth/webauthn/login`);
  const data = res.data?.data || res.data;
  return data.request_options || data;
}

export async function completePasskeyLogin(credentialJson) {
  const res = await apiClient.post(`${HEADLESS_BASE}/auth/webauthn/login`, {
    credential: credentialJson
  });
  return res.data;
}

export async function fetchPasskeys() {
  try {
    const res = await apiClient.get(`${USERS_BASE}/passkeys/`);
    return Array.isArray(res.data) ? res.data : [];
  } catch (error) {
    throw normaliseApiError(error, 'Auth.PASSKEY_LIST_FAILED');
  }
}

export async function deletePasskey(id) {
  try {
    await apiClient.delete(`${USERS_BASE}/passkeys/${id}/`);
  } catch (error) {
    throw normaliseApiError(error, 'Auth.PASSKEY_DELETE_FAILED');
  }
}

// -----------------------------
// Authenticators (TOTP & Recovery)
// -----------------------------

export async function fetchAuthenticators() {
  const res = await apiClient.get(`${HEADLESS_BASE}/account/authenticators`);
  const body = res.data || {};
  return Array.isArray(body.data) ? body.data : (Array.isArray(body) ? body : []);
}

export async function requestTotpKey() {
  try {
    const res = await apiClient.get(`${HEADLESS_BASE}/account/authenticators/totp`);
    const data = res.data?.data || res.data;
    return { exists: true, authenticator: data };
  } catch (error) {
    // 404 bedeutet: Noch kein TOTP eingerichtet -> Wir bekommen das Secret zum Einrichten
    if (error.response?.status === 404) {
      const meta = error.response.data?.meta || {};
      return {
        exists: false,
        secret: meta.secret,
        key_uri: meta.totp_url || meta.totp_uri || meta.key_uri,
      };
    }
    throw normaliseApiError(error, 'Auth.TOTP_REQUEST_FAILED');
  }
}

export async function activateTotp(code) {
  try {
    await apiClient.post(`${HEADLESS_BASE}/account/authenticators/totp`, { code });
  } catch (error) {
    throw normaliseApiError(error, 'Auth.TOTP_ACTIVATE_FAILED');
  }
}

export async function deactivateTotp() {
  try {
    await apiClient.delete(`${HEADLESS_BASE}/account/authenticators/totp`);
  } catch (error) {
    throw normaliseApiError(error, 'Auth.TOTP_DEACTIVATE_FAILED');
  }
}

export async function fetchRecoveryCodes() {
  try {
    // Versuch, Codes zu laden
    const res = await apiClient.get(`${HEADLESS_BASE}/account/authenticators/recovery-codes`);
    return res.data?.data || res.data;
  } catch (error) {
    // 404 -> Noch keine Codes -> Generieren
    if (error.response?.status === 404) {
      const resPost = await apiClient.post(`${HEADLESS_BASE}/account/authenticators/recovery-codes`, {});
      return resPost.data?.data || resPost.data;
    }
    throw normaliseApiError(error, 'Auth.RECOVERY_CODES_FETCH_FAILED');
  }
}

export async function generateRecoveryCodes() {
  try {
    const res = await apiClient.post(`${HEADLESS_BASE}/account/authenticators/recovery-codes`, {});
    return res.data?.data || res.data;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.RECOVERY_CODES_GENERATE_FAILED');
  }
}

// -----------------------------
// Connected accounts (Google, Microsoft)
// -----------------------------

/** The provider accounts connected to the signed-in account: `[{ uid, display, provider: { id, name } }]`. */
export async function fetchConnectedAccounts() {
  try {
    const res = await apiClient.get(`${HEADLESS_BASE}/account/providers`);
    const accounts = res.data?.data;
    // Anything else is not a list of connections and must not be read as "none connected".
    if (!Array.isArray(accounts)) throw new Error('Auth.CONNECTIONS_LIST_FAILED');
    return accounts;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.CONNECTIONS_LIST_FAILED');
  }
}

/**
 * Disconnects one provider account and returns the remaining list. The server refuses to remove the last way in
 * (`error.code`: `no_password`, `no_verified_email` or `disconnect_last`).
 */
export async function disconnectAccount(provider, account) {
  try {
    const res = await apiClient.delete(`${HEADLESS_BASE}/account/providers`, {
      data: { provider, account },
    });
    return Array.isArray(res.data?.data) ? res.data.data : [];
  } catch (error) {
    throw normaliseApiError(error, 'Auth.SOCIAL_DISCONNECT_FAILED');
  }
}

// -----------------------------
// Invitations & Access Codes
// -----------------------------

export async function fetchAccessCodes() {
  try {
    const res = await apiClient.get(`${ACCESS_CODES_BASE}/`);
    return res.data || [];
  } catch (error) {
    throw normaliseApiError(error, 'Auth.ACCESS_CODE_LIST_FAILED');
  }
}

export async function createAccessCode(code) {
  try {
    const res = await apiClient.post(`${ACCESS_CODES_BASE}/`, { code });
    return res.data;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.ACCESS_CODE_SAVE_FAILED');
  }
}

export async function deleteAccessCode(id) {
  try {
    await apiClient.delete(`${ACCESS_CODES_BASE}/${id}/`);
  } catch (error) {
    throw normaliseApiError(error, 'Auth.ACCESS_CODE_DELETE_FAILED');
  }
}

export async function validateAccessCode(code) {
  try {
    const res = await apiClient.post(`${ACCESS_CODES_BASE}/validate/`, { code });
    return res.data;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.ACCESS_CODE_INVALID_OR_INACTIVE');
  }
}

export async function sendAdminInvite(email) {
  try {
    const res = await apiClient.post(`${USERS_BASE}/invite/`, { email });
    return res.data;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.INVITE_FAILED');
  }
}

/**
 * The invitation link of a person who never signed in; it leads into their account, so fetch it on demand and do not keep it.
 * Backend: GET /api/users/{id}/invite-link/ answers `{ invite_link }`; 409 `Auth.USE_PASSWORD_RESET` after a first
 * sign-in, 403 `Auth.RANK_INSUFFICIENT` by rank.
 */
export async function fetchInviteLink(userId) {
  try {
    const res = await apiClient.get(`${USERS_BASE}/${userId}/invite-link/`);
    const link = res.data?.invite_link;
    if (typeof link !== 'string' || !link.trim()) throw new Error('Missing invitation link');
    return link;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.INVITE_LINK_FAILED');
  }
}

export async function submitRegistrationRequest({
  email,
  mode,
  accessCode,
  registrationContextToken,
  registrationContext,
  turnstileToken,
  additionalRegistrationData,
}) {
  const payload = { email, mode };
  if (accessCode) payload.access_code = accessCode;
  if (registrationContextToken) {
    payload.registration_context_token = registrationContextToken;
  }
  if (registrationContext) {
    payload.registration_context = registrationContext;
  }
  if (turnstileToken) payload.turnstile_token = turnstileToken;

  const protectedRegistrationFields = new Set([
    'email',
    'mode',
    'accessCode',
    'access_code',
    'registrationContextToken',
    'registration_context_token',
    'registrationContext',
    'registration_context',
    'turnstileToken',
    'turnstile_token',
    '__proto__',
    'prototype',
    'constructor',
  ]);
  if (additionalRegistrationData && typeof additionalRegistrationData === 'object') {
    for (const [key, value] of Object.entries(additionalRegistrationData)) {
      if (
        !protectedRegistrationFields.has(key)
        && value !== undefined
        && value !== null
        && value !== ''
      ) {
        payload[key] = value;
      }
    }
  }

  try {
    const res = await apiClient.post(`${USERS_BASE}/register-request/`, payload);
    return res.data;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.INVITE_FAILED');
  }
}

/**
 * S13: confirm a pending registration. The token comes from the email link;
 * the password is the new account's first password.
 */
export async function confirmRegistration({ token, password }) {
  try {
    const res = await apiClient.post(`${USERS_BASE}/register-confirm/`, {
      token,
      password,
    });
    return res.data;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.PENDING_TOKEN_INVALID');
  }
}

export async function createSignupQr(payload = {}) {
  try {
    const res = await apiClient.post(`${USERS_BASE}/signup-qr/`, payload);
    return res.data || {};
  } catch (error) {
    throw normaliseApiError(error, 'Auth.SIGNUP_QR_CREATE_FAILED');
  }
}

// -----------------------------
// Recovery Support (Admin/Support Side)
// -----------------------------

export async function requestMfaSupportHelp(emailOrIdentifier, message = '') {
  const res = await apiClient.post(`${USERS_BASE}/mfa/support-help/`, {
    email: emailOrIdentifier,
    message
  });
  return res.data;
}

export async function fetchRecoveryRequests(status = 'pending') {
  const res = await apiClient.get('/api/support/recovery-requests/', { params: { status } });
  return res.data;
}

export async function approveRecoveryRequest(id, supportNote) {
  const res = await apiClient.post(`/api/support/recovery-requests/${id}/approve/`, {
    support_note: supportNote || ''
  });
  return res.data;
}

export async function rejectRecoveryRequest(id, supportNote) {
  const res = await apiClient.post(`/api/support/recovery-requests/${id}/reject/`, {
    support_note: supportNote || ''
  });
  return res.data;
}

// S164: server-side session handoff. After the email-link redirect lands the
// SPA on `/login#recovery=ok`, the LoginPage fetches the plaintext recovery
// token from the user's server session (set by `recovery_complete_view`).
// The endpoint pops the token on every read — a single shot per browser
// navigation — so a navigated-away tab cannot reuse the entry.
export async function fetchRecoverySessionToken() {
  try {
    const res = await apiClient.get('/api/auth/recovery/session-token/', {
      // Visiting `/login` without a pending recovery session is the common
      // case; the 404 it returns must not bubble up as a global "session
      // expired" auth error in the app shell.
      skipAuthRedirect: true,
    });
    return res?.data?.token || null;
  } catch (err) {
    if (err?.response?.status === 404) {
      // No pending recovery in this session — treat as a non-error so the
      // LoginPage can decide whether to surface a "link expired" message
      // based on the `#recovery=` hash sentinel it already inspects.
      return null;
    }
    throw normaliseApiError(err, 'Auth.RECOVERY_TOKEN_INVALID');
  }
}

export async function loginWithRecoveryPassword(email, password, token) {
  await sendPendingSignOut();
  try {
    // S50 (django-core-micha >=2.13.1): token wird im POST-Body übergeben,
    // nicht mehr als URL-Path-Segment. Vermeidet Token-Leak in Referer-Headern,
    // Server-Access-Logs und Browser-History (POST-Credentials-Exchange).
    await apiClient.post('/api/support/recovery-requests/recovery-login/', {
      token,
      email,
      password
    });
  } catch (error) {
    throw normaliseApiError(error, 'Auth.RECOVERY_LOGIN_FAILED');
  }
  const user = await fetchCurrentUser();
  return { user, needsMfa: false };
}
/**
 * Ruft eine Liste von Benutzern ab (oft mit Pagination/Search).
 * Backend: GET /api/users/
 */
export async function fetchUsersList(params = {}) {
  try {
    // params kann { page: 1, search: "...", ordering: "email" } enthalten
    const res = await apiClient.get(`${USERS_BASE}/`, { params });
    return res.data;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.USER_LIST_FAILED');
  }
}

/**
 * Löscht einen Benutzer.
 * Backend: DELETE /api/users/{id}/
 */
export async function deleteUser(userId) {
  try {
    await apiClient.delete(`${USERS_BASE}/${userId}/`);
  } catch (error) {
    throw normaliseApiError(error, 'Auth.USER_DELETE_FAILED');
  }
}

/**
 * Aktualisiert die Rolle eines Benutzers über die Custom Action.
 * Backend: PATCH /api/users/{id}/update-role/
 */
export async function updateUserRole(userId, newRole) {
  try {
    const res = await apiClient.patch(`${USERS_BASE}/${userId}/update-role/`, {
      role: newRole,
    });
    return res.data;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.USER_ROLE_UPDATE_FAILED');
  }
}

/**
 * Aktualisiert den Support-Status (z.B. is_support_agent Flag).
 * Backend: PATCH /api/users/{id}/ (Standard DRF Update mit Nested Profile)
 */
export async function updateUserSupportStatus(userId, isSupportAgent) {
  try {
    // Backend expects flat field names, DRF maps via `source="profile.is_support_agent"`
    const payload = {
      is_support_agent: isSupportAgent,
    };
    const res = await apiClient.patch(`${USERS_BASE}/${userId}/`, payload);
    return res.data;
  } catch (error) {
    throw normaliseApiError(error, 'Auth.USER_SUPPORT_UPDATE_FAILED');
  }
}
