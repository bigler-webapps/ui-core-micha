// The one thing the browser keeps after a sign-out for push: the internal number (id) of the account whose push was
// on, so that the same person signing in again gets push back without a question. It holds no personal data.
export const PUSH_RESUME_KEY = 'ucm-push-resume-account';

function storage() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** The kept account id as a string, or `null`. */
export function readPushResume() {
  try {
    return storage()?.getItem(PUSH_RESUME_KEY) || null;
  } catch {
    return null;
  }
}

export function keepPushResume(accountId) {
  if (accountId === null || accountId === undefined || accountId === '') return;
  try {
    storage()?.setItem(PUSH_RESUME_KEY, String(accountId));
  } catch {
    // Without storage push is simply not switched on again.
  }
}

export function clearPushResume() {
  try {
    storage()?.removeItem(PUSH_RESUME_KEY);
  } catch {
    // Nothing more can be done.
  }
}
