const SIGNUP_MODES = ['self_signup_access_code', 'self_signup_open', 'self_signup_email_domain', 'self_signup_qr'];

// The ways a person can register without having been given a link or a QR code.
const MODES_WITHOUT_LINK = ['self_signup_open', 'self_signup_email_domain', 'self_signup_access_code'];

const MAX_NAMED_ENDINGS = 3;

export function resolveSignupModes(authMethods) {
  const modes = Array.isArray(authMethods?.signup_modes)
    ? authMethods.signup_modes.filter((mode) => SIGNUP_MODES.includes(mode))
    : [];
  if (modes.length > 0) return modes;
  return authMethods?.signup ? ['self_signup_access_code'] : [];
}

export function canRegisterWithoutLink(authMethods) {
  return resolveSignupModes(authMethods).some((mode) => MODES_WITHOUT_LINK.includes(mode));
}

/**
 * What the registration form asks for, by the rules of the app; the person does not choose between ways.
 * An open registration needs the address only, an address ending restricts it, an access code is an extra
 * that can be asked for (`codeOffered`) or, where it is the only way, has to be given (`codeRequired`).
 * Only the access code can be preferred: `preferredMode` `self_signup_access_code` asks for it right away
 * (`codeFirst`) where it is offered; every other value changes nothing.
 */
export function registrationRules(authMethods, preferredMode) {
  const modes = resolveSignupModes(authMethods);
  const open = modes.includes('self_signup_open');
  const byEnding = !open && modes.includes('self_signup_email_domain');
  const codeOffered = modes.includes('self_signup_access_code');
  const codeRequired = codeOffered && !open && !byEnding;
  let mode = null;
  if (open) mode = 'self_signup_open';
  else if (byEnding) mode = 'self_signup_email_domain';
  else if (codeRequired) mode = 'self_signup_access_code';
  return {
    mode,
    open,
    byEnding,
    codeOffered,
    codeRequired,
    codeFirst: codeOffered && preferredMode === 'self_signup_access_code',
  };
}

/** The allowed address endings as text ("@a.org, @b.org"), or null where there are too many to name. */
export function namedEndings(hint, joiner) {
  const endings = String(hint || '')
    .split(',')
    .map((ending) => ending.trim().replace(/^@/, ''))
    .filter(Boolean)
    .map((ending) => `@${ending}`);
  if (endings.length === 0 || endings.length > MAX_NAMED_ENDINGS) return null;
  if (endings.length === 1) return endings[0];
  return `${endings.slice(0, -1).join(', ')} ${joiner} ${endings[endings.length - 1]}`;
}
