// Push on this device follows the account that uses it: it ends with the sign-out and, for the same person, comes
// back with the next sign-in. Every step is best effort; nothing here may block or fail a sign-out or a sign-in.
import {
  getNotificationPreferences,
  getVapidPublicKey,
  listPushSubscriptions,
  removePushSubscription,
} from './api';
import { closeShownMessages, notifyPushDeviceChange, subscribeAndSave } from './pushDevice';
import { clearPushResume, keepPushResume, readPushResume } from './pushResume';

// The request that ends the session starts at most two seconds after the sign-out; the push steps get less.
export const PUSH_SIGN_OUT_LIMIT_MS = 1500;
const PUSH_SIGN_IN_LIMIT_MS = 10000;

// A refused request here must neither open the dialog to confirm again nor leave the page.
const quiet = (timeout) => ({ skipReauth: true, skipAuthRedirect: true, timeout });

// Counts the starts of a sign-out or sign-in sequence; a step of an older one stops as soon as it notices.
let generation = 0;

function within(work, ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    const done = () => { clearTimeout(timer); resolve(); };
    work.then(done, done);
  });
}

// `ready` never resolves in an app without a service worker, so ask for the present registration.
async function presentRegistration() {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.serviceWorker?.getRegistration !== 'function') return null;
    return (await navigator.serviceWorker.getRegistration()) || null;
  } catch {
    return null;
  }
}

async function browserSubscription(registration) {
  try {
    return (await registration?.pushManager?.getSubscription?.()) || null;
  } catch {
    return null;
  }
}

async function dropBrowserSide(registration, subscription) {
  if (subscription) {
    try {
      await subscription.unsubscribe();
    } catch {
      // The server side and the shown messages are still ended.
    }
  }
  await closeShownMessages(registration);
}

// Only an answer that is a list tells whose a subscription is; anything else counts as a failed request.
async function loadList(timeout) {
  const list = await listPushSubscriptions(quiet(timeout));
  if (!Array.isArray(list)) throw new Error('No list of push subscriptions');
  return list;
}

const belongsTo = (list, subscription) => list.some(({ endpoint }) => endpoint === subscription.endpoint);

/**
 * Ends push on this device for the account that signs out. Resolves, never rejects, and after at most
 * `PUSH_SIGN_OUT_LIMIT_MS`. Browser and server are handled independently. `isCurrent` says whether this sign-out is
 * still the latest one: a sign-in meanwhile stops every step that has not begun.
 */
export function endPushOnSignOut({ accountId, accountDeleted = false, isCurrent = () => true }) {
  const mine = ++generation;
  const live = () => mine === generation && isCurrent();

  const run = async () => {
    // Nothing is kept for a deleted account, and its session has no device to remove.
    if (accountDeleted) clearPushResume();
    const registration = await presentRegistration();
    const subscription = await browserSubscription(registration);
    if (!live()) return;

    const server = async () => {
      if (!subscription || accountDeleted) return;
      let owned = null;
      try {
        owned = belongsTo(await loadList(PUSH_SIGN_OUT_LIMIT_MS), subscription);
      } catch {
        // Unknown: still try to remove the device below.
      }
      if (!live() || owned === false) return;
      if (owned === true) keepPushResume(accountId);
      try {
        await removePushSubscription({ endpoint: subscription.endpoint }, quiet(PUSH_SIGN_OUT_LIMIT_MS));
      } catch {
        // The server drops a device whose push service no longer knows it.
      }
    };
    const browser = async () => {
      if (!registration) return;
      await dropBrowserSide(registration, subscription);
    };
    await Promise.allSettled([server(), browser()]);
  };

  return within(run(), PUSH_SIGN_OUT_LIMIT_MS);
}

function isBrowserRefusal(error) {
  return ['NotAllowedError', 'NotSupportedError', 'SecurityError'].includes(error?.name);
}

// Switches push on again for the person who had it on. Never asks the browser for permission and never changes a
// choice of the account.
async function resumePush(registration, accountId, signInLive) {
  // Without a registration nothing can be asked or done; the number stays for the next start.
  if (!registration) return;
  // The generation counter is per window: another window signing in another account removes the kept number.
  const live = () => signInLive() && readPushResume() === String(accountId);
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    clearPushResume();
    return;
  }
  const options = quiet(PUSH_SIGN_IN_LIMIT_MS);
  let preferences;
  try {
    preferences = await getNotificationPreferences(options);
  } catch {
    return; // no network: the next start tries again
  }
  if (!live()) return;
  if (!preferences?.push_opt_in) {
    clearPushResume();
    return;
  }
  let vapidPublicKey;
  try {
    vapidPublicKey = await getVapidPublicKey(options);
  } catch {
    return;
  }
  if (!live()) return;
  let saved;
  try {
    saved = await subscribeAndSave(registration, vapidPublicKey, { config: options, isCurrent: live });
  } catch (error) {
    if (live() && isBrowserRefusal(error)) clearPushResume();
    return;
  }
  if (!saved || !live()) return;
  clearPushResume();
  notifyPushDeviceChange();
}

async function reconcile(accountId, live) {
  let kept = readPushResume();
  // Another account signs in: what was kept for the earlier one goes.
  if (kept !== null && kept !== String(accountId)) {
    clearPushResume();
    kept = null;
  }
  const registration = await presentRegistration();
  const subscription = await browserSubscription(registration);
  if (!live()) return;
  // Nothing to look at: no request.
  if (!subscription && kept === null) return;

  if (subscription) {
    let list;
    try {
      list = await loadList(PUSH_SIGN_IN_LIMIT_MS);
    } catch {
      return; // only a successful list says whom a subscription belongs to
    }
    if (!live()) return;
    if (belongsTo(list, subscription)) {
      clearPushResume();
      return;
    }
    await dropBrowserSide(registration, subscription);
    notifyPushDeviceChange();
    if (!live()) return;
  }
  if (kept !== null) await resumePush(registration, accountId, live);
}

/**
 * Called when an account is signed in on this device (a sign-in or the start of the app with a session): drops a
 * subscription of somebody else and switches push on again for the person who had it on at the sign-out.
 * Resolves, never rejects.
 */
export async function reconcilePushOnSignIn(accountId) {
  if (accountId === null || accountId === undefined) return;
  const mine = ++generation;
  try {
    await reconcile(accountId, () => mine === generation);
  } catch {
    // Push stays as it is.
  }
}
