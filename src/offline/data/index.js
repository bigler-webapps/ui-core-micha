// Public surface of the offline data part: saved content, the account it belongs to, and the action queue.
// `src/entries/offline.js` re-exports this. Nothing here is exported from `src/index.js`.

import { reportOfflineAccount, reportOfflineAccountEnded } from './sessionHook';
import { OfflineUnavailableError, isOfflineSwitchedOff, openDatabase } from './database';

export { getSavedAccount } from './accountSession';
export { getContent, listContent, removeContent, saveContent, subscribeContent } from './content';
export {
  acknowledgeQueueResult,
  enqueueAction,
  flushQueue,
  getQueueCount,
  listQueueResults,
  listWaitingActions,
  startQueueSync,
  subscribeQueue,
} from './queue';
export { isOfflineSwitchedOff } from './database';

/**
 * For apps with their own sign-in: tells the offline part who is signed in. Saved content and waiting actions of
 * anyone else are removed. The shared sign-in does this by itself.
 * @param {string|number} id The person's id.
 * @returns {Promise<void>}
 */
export function setOfflineAccount(id) {
  return reportOfflineAccount(id);
}

/**
 * Removes everything saved for the account: content, files, waiting actions and ended results. Works without a
 * network, stops a saving or sending that is running, and holds for all open windows (they may not write again until
 * told who is signed in). The shared sign-out, another person signing in and a refused session call it by themselves;
 * an app with its own sign-in calls it at sign-out. Never rejects.
 * @returns {Promise<void>}
 */
export function removeOfflineData() {
  return reportOfflineAccountEnded();
}

/**
 * Whether the browser lets the app save on the device right now (and the offline part is not switched off).
 * @returns {Promise<boolean>}
 */
export async function isOfflineStorageAvailable() {
  if (await isOfflineSwitchedOff()) return false;
  try {
    await openDatabase();
    return true;
  } catch (error) {
    if (error instanceof OfflineUnavailableError) return false;
    throw error;
  }
}
