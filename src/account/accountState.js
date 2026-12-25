// Pure rules of the "My account" page: what the app offers, whether a second factor is required, and how the
// states of the server read.

export function accountOffers(authMethods) {
  const providers = Array.isArray(authMethods?.social_providers) ? authMethods.social_providers : [];
  return {
    password: Boolean(authMethods?.password_change),
    twoFactor: Boolean(authMethods?.mfa_enabled),
    totp: authMethods?.mfa_totp !== false,
    recoveryCodes: authMethods?.mfa_recovery_codes !== false,
    passkeys: Boolean(authMethods?.passkeys_manage),
    providers: authMethods?.social_login ? providers : [],
  };
}

/** The count of the person includes the stricter rule for administrators; the project values apply to everybody. */
export function isSecondFactorRequired(user, authMethods) {
  const count = Math.max(
    Number(user?.security_state?.required_auth_factor_count) || 1,
    Number(authMethods?.required_auth_factor_count) || 1,
  );
  return count >= 2 || Boolean(authMethods?.two_factor_required);
}

export function accountIdentity(user) {
  return user ? (user.id ?? user.email ?? 'signed-in') : null;
}

const PROVIDER_NAMES = { google: 'Google', microsoft: 'Microsoft' };

export function providerName(provider) {
  return PROVIDER_NAMES[provider] || String(provider).charAt(0).toUpperCase() + String(provider).slice(1);
}

export function optionalPurposes(privacy) {
  return (privacy?.manifest?.purposes || []).filter((purpose) => !purpose.required);
}

/** `null` while nothing may be claimed: no provider, not ready, or no optional purpose. */
export function privacyChoiceState(privacy) {
  if (!privacy || privacy.status !== 'ready' || !privacy.manifest) return null;
  const states = optionalPurposes(privacy).map((purpose) => privacy.choices?.choices?.[purpose.id]?.state || 'unset');
  if (states.length === 0) return null;
  if (states.every((state) => state === 'unset')) return 'unset';
  if (states.every((state) => state === 'granted')) return 'all';
  // Nothing granted and something refused: only what is necessary runs, whatever is still unset.
  if (!states.includes('granted')) return 'necessary';
  return 'partly';
}

function accountDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(typeof value === 'number' ? value * 1000 : value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function accountLocale(language) {
  // `de_informal` is a code of the kit, not of Intl.
  const base = String(language || 'en').split(/[-_]/)[0];
  return { de: 'de-CH', fr: 'fr-CH', en: 'en-GB' }[base] || base;
}

/** A server date (Unix seconds or ISO string) as a date of the screen language; empty when unreadable. */
export function formatAccountDate(value, language) {
  const date = accountDate(value);
  if (!date) return '';
  return new Intl.DateTimeFormat(accountLocale(language), { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
}

/** Day (month written out) and time of a server date in the screen language; `null` when unreadable. */
export function accountDayAndTime(value, language) {
  const date = accountDate(value);
  if (!date) return null;
  const locale = accountLocale(language);
  return {
    date: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(date),
    time: new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date),
  };
}

/** A name for a new passkey, taken from the device so that nobody has to type one. */
export function deviceName(nav = typeof navigator === 'undefined' ? null : navigator) {
  const agent = nav?.userAgent || '';
  const platform = nav?.userAgentData?.platform || nav?.platform || '';
  const source = `${platform} ${agent}`;
  if (/iPhone/i.test(source)) return 'iPhone';
  if (/iPad/i.test(source) || (/Mac/i.test(platform) && nav?.maxTouchPoints > 1)) return 'iPad';

  let device = '';
  if (/Android/i.test(source)) device = 'Android';
  else if (/\bCrOS\b|Chrome ?OS/i.test(source)) device = 'Chromebook';
  else if (/Win/i.test(platform) || /Windows/i.test(agent)) device = 'Windows';
  else if (/Mac/i.test(source)) device = 'Mac';
  else if (/Linux/i.test(source)) device = 'Linux';

  let browser = '';
  if (/Edg(A|iOS)?\//.test(agent)) browser = 'Edge';
  else if (/OPR\//.test(agent)) browser = 'Opera';
  else if (/Firefox\//.test(agent)) browser = 'Firefox';
  else if (/Chrome\//.test(agent)) browser = 'Chrome';
  else if (/Safari\//.test(agent)) browser = 'Safari';

  if (device && browser) return `${device} (${browser})`;
  return device || browser || platform || 'Passkey';
}
