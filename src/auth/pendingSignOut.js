// A sign-out that did not reach the server leaves a mark on the device, so the next contact ends the server session
// before anything restores it. The mark is a random identity and holds no personal data.
import { ensureCsrfToken } from './apiClient';
import { logoutSession } from './authApi';

const MARK_KEY = 'ucm-auth-signout-pending';

// Holds the mark when the browser storage cannot be written; it wins over a stored (older) mark.
let memoryMark = null;
let inFlight = null;

function storage() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function newMarkId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function currentMark() {
  if (memoryMark) return memoryMark;
  try {
    const store = storage();
    return (store && store.getItem(MARK_KEY)) || null;
  } catch {
    return null;
  }
}

/** Sets a new mark and returns its identity. It stays for the page lifetime even when the storage refuses it. */
export function markPendingSignOut() {
  const id = newMarkId();
  try {
    const store = storage();
    if (!store) throw new Error('No storage');
    store.setItem(MARK_KEY, id);
    memoryMark = null;
  } catch {
    memoryMark = id;
  }
  return id;
}

/** Removes the mark. With an identity only that mark is removed (an older attempt never clears a newer one). */
export function clearPendingSignOut(markId) {
  if (markId !== undefined && currentMark() !== markId) return;
  memoryMark = null;
  try {
    const store = storage();
    if (store) store.removeItem(MARK_KEY);
  } catch {
    // Nothing more can be done; the mark then stays and is sent again.
  }
}

/** Whether this very sign-out is still the latest mark: a new sign-in, in any window, removes it. */
export function isPendingSignOut(markId) {
  return currentMark() === markId;
}

export function hasPendingSignOut() {
  return currentMark() !== null;
}

async function drain() {
  let confirmed = false;
  try {
    for (;;) {
      const id = currentMark();
      if (!id) return confirmed ? 'confirmed' : 'none';
      let outcome = 'not_reached';
      try {
        await ensureCsrfToken();
        // A sign-in in this or another window may have removed the mark meanwhile: never end that newer session.
        if (currentMark() !== id) continue;
        outcome = await logoutSession();
      } catch {
        // stays "not_reached"
      }
      const now = currentMark();
      // The mark is gone: a new sign-in removed it while the request ran, so there is nothing to confirm.
      if (!now) return 'none';
      // A newer sign-out was marked meanwhile: this answer is not about it, send again for that one.
      if (now !== id) continue;
      if (outcome !== 'confirmed') return 'pending';
      clearPendingSignOut(id);
      confirmed = true;
    }
  } finally {
    inFlight = null;
  }
}

/**
 * Sends the pending sign-out. Resolves, and never rejects, with
 * - `'confirmed'`: this call got the sign-out confirmed (success, or "no session": 401, 404, 410),
 * - `'none'`: nothing is pending (any more), for example a new sign-in removed the mark,
 * - `'pending'`: it is still unconfirmed.
 * A caller signs its window out on `'confirmed'` and `'pending'`, never on `'none'`.
 */
export function sendPendingSignOut() {
  if (!hasPendingSignOut()) return Promise.resolve('none');
  // One request at a time; it keeps going until no mark is left, so a newer mark is never lost.
  if (!inFlight) inFlight = drain();
  return inFlight;
}
