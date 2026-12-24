// The account the saved content belongs to, and what the shared sign-in's reports do to it.
// Loading this module registers it with the import-free hook (`sessionHook.js`).

import {
  OfflineUnavailableError,
  databaseExists,
  isOfflineSwitchedOff,
  openDatabase,
  readMeta,
  removeEverything,
} from './database';
import { registerOfflineSessionHandler } from './sessionHook';

async function savedAccountRecord() {
  if (await isOfflineSwitchedOff()) return null;
  if (!(await databaseExists())) return null;
  try {
    const meta = await readMeta(await openDatabase());
    return meta.account;
  } catch (error) {
    if (error instanceof OfflineUnavailableError) return null;
    throw error;
  }
}

/**
 * The account the saved content on this device belongs to, or `null` when nothing is saved or the offline part is
 * switched off. Works without a network: an app restores its person from it. `since` is when the content started
 * to belong to the account (milliseconds since the epoch).
 * @returns {Promise<{ accountId: string, since: number } | null>}
 */
export async function getSavedAccount() {
  try {
    const record = await savedAccountRecord();
    return record ? { accountId: record.value, since: record.since } : null;
  } catch {
    return null;
  }
}

/** What the hook calls: compare the reported account with the saved one, or remove everything. */
export const sessionHandler = {
  async account(id) {
    const record = await savedAccountRecord();
    if (record && record.value !== id) await removeEverything();
  },
  end() {
    return removeEverything();
  },
};

registerOfflineSessionHandler(sessionHandler);
