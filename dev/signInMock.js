// Server answers for the sign-in pages entry. Invented data; the responses are active only after
// `enableSignInHarness()`, so other entries keep their own.

const HEADLESS = '/api/auth/browser/v1/auth';

export const SIGN_IN_PERSON = 'lina.exempel@example.org';
export const WRONG_PASSWORD = 'falsches-passwort';
export const EXPIRED_TOKEN = 'expired';
export const OTHER_ENDING = '@anderswo.example';

let active = false;

export function enableSignInHarness() {
  active = true;
}

const refused = (config, status, data) => Promise.reject({ config, response: { status, data } });

/** The body for a request of the sign-in pages, or `null` when the request is not one of them. */
export function signInResponse(method, url, config) {
  if (!active) return null;
  const request = `${method} ${url}`;
  const body = () => JSON.parse(config.data || '{}');

  if (request === `post ${HEADLESS}/login`) {
    if (body().password === WRONG_PASSWORD) {
      return refused(config, 400, {
        status: 400,
        errors: [{ code: 'email_password_mismatch', param: 'password', message: 'Wrong address or password.' }],
      });
    }
    // Any other password leads to the second step.
    return refused(config, 401, {
      status: 401,
      data: { flows: [{ id: 'mfa_authenticate', is_pending: true, types: ['totp', 'recovery_codes', 'webauthn'] }] },
    });
  }
  if (request === `get ${HEADLESS}/provider/signup`) {
    return { status: 200, data: { email: [{ email: SIGN_IN_PERSON, verified: true, primary: true }] } };
  }
  if (request === 'post /api/users/reset-request/') return {};
  if (request === `get /api/users/password-reset/abc/${EXPIRED_TOKEN}/`) {
    return refused(config, 400, { code: 'Auth.RESET_LINK_INVALID' });
  }
  if (request === 'get /api/users/password-reset/abc/valid/') return { email: SIGN_IN_PERSON };
  if (request === 'post /api/users/register-request/') {
    const { email, registration_context_token: token } = body();
    if (token === EXPIRED_TOKEN) return refused(config, 400, { code: 'Auth.SIGNUP_QR_EXPIRED' });
    if (email.endsWith(OTHER_ENDING)) return refused(config, 400, { code: 'Auth.EMAIL_DOMAIN_NOT_ALLOWED' });
    return { code: 'Auth.INVITE_SENT' };
  }
  return null;
}
