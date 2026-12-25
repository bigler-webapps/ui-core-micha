import { providerName } from '../account/accountState';

/**
 * What to say when a provider sends the browser back with `?error=<code>`. The server does not name the
 * provider, so the one the person pressed is remembered for the round trip.
 */

const STORAGE_KEY = 'ui-core:sign-in-provider';

const REASON_KEYS = {
  no_account: 'Auth.PROVIDER_NO_ACCOUNT',
  invitation_pending: 'Auth.PROVIDER_INVITATION_PENDING',
  not_connected: 'Auth.PROVIDER_NOT_CONNECTED',
};

export function rememberProvider(provider) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, provider);
  } catch {
    // Storage is switched off: the message then names a provider only where the app offers just one.
  }
}

function startedProvider(offered) {
  try {
    const remembered = window.sessionStorage.getItem(STORAGE_KEY);
    if (remembered) return remembered;
  } catch {
    // Same as above.
  }
  return offered.length === 1 ? offered[0] : null;
}

export function providerReturnMessage(t, code, offered = []) {
  const started = startedProvider(offered);
  const provider = started ? providerName(started) : 'Google/Microsoft';
  const values = { provider, interpolation: { escapeValue: false } };
  if (REASON_KEYS[code]) return t(REASON_KEYS[code], values);
  return started ? t('Auth.SOCIAL_RETURN_FAILED', values) : t('Auth.SOCIAL_LOGIN_FAILED');
}
