// The one IndexedDB database `ucm-offline` and the rules that keep it private to one account.
//
// Every write goes through `writeAs`, which checks inside the same transaction that the database is still the one
// (`dbId`) and the account (`account`) the work started with. A save, a file download, a send or an answer that was
// started before a removal therefore cannot write again: the removed database is gone, and a later one has a new
// `dbId`. The same holds across windows, because the check reads the stored database, not memory.

import {
  OFFLINE_CHANNEL_NAME,
  OFFLINE_DB_NAME,
  dropSessionAccount,
  getSessionAccount,
} from './sessionHook';
import { newUuid } from './values';

/** While a cache with this name exists, the offline part is switched off: nothing is saved or queued. */
export const OFFLINE_OFF_MARKER = 'ucm-offline-off';

const DB_VERSION = 1;
const BLOCKED_WAIT_MS = 2000;
const STORES = ['meta', 'content', 'files', 'queue', 'results'];

/** The browser (or the switch) does not allow saving. `reason`: `off`, `unavailable` or `no-account`. */
export class OfflineUnavailableError extends Error {
  constructor(reason, cause) {
    super(`Offline storage not available: ${reason}`);
    this.name = 'OfflineUnavailableError';
    this.reason = reason;
    this.cause = cause;
  }
}

/** The saved data was removed or replaced after the work began. */
export class StaleSessionError extends Error {
  constructor() {
    super('The saved data was removed or replaced.');
    this.name = 'StaleSessionError';
  }
}

/** True for the browser's "no room left" error. */
export function isQuotaError(error) {
  return error?.name === 'QuotaExceededError' || error?.code === 22;
}

/** Turns an IndexedDB request into a promise. */
export function request(idbRequest) {
  return new Promise((resolve, reject) => {
    idbRequest.onsuccess = () => resolve(idbRequest.result);
    idbRequest.onerror = () => reject(idbRequest.error);
  });
}

/** A promise that settles when the transaction commits (resolve) or aborts (reject). */
export function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error || new DOMException('The transaction was aborted.', 'AbortError'));
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Removal coordination
// ---------------------------------------------------------------------------------------------------------------

let connection = null;
let opening = null;
let removal = null;
let epoch = 0;
const controllers = new Set();
const removalListeners = new Set();
const messageListeners = new Set();
let channel;

/** Counts removals seen by this window. Work remembers the number it started with. */
export function getEpoch() {
  return epoch;
}

/**
 * Calls `listener(remote)` whenever everything was removed, by this window (`false`) or another one (`true`).
 * Returns the function that stops the calls.
 */
export function onOfflineRemoval(listener) {
  removalListeners.add(listener);
  return () => removalListeners.delete(listener);
}

/** An abort signal that a removal triggers. Call `release` when the work is done. */
export function trackAbort() {
  const controller = new AbortController();
  controllers.add(controller);
  return { signal: controller.signal, release: () => controllers.delete(controller) };
}

function closeConnection() {
  if (connection) {
    connection.close();
    connection = null;
  }
}

function noteRemoval(remote) {
  epoch += 1;
  for (const controller of controllers) controller.abort();
  controllers.clear();
  if (remote) {
    dropSessionAccount();
    closeConnection();
  }
  for (const listener of [...removalListeners]) {
    try {
      listener(remote);
    } catch {
      // A listener must not stop a removal.
    }
  }
}

function getChannel() {
  if (channel === undefined) {
    try {
      channel = new BroadcastChannel(OFFLINE_CHANNEL_NAME);
      channel.unref?.();
      channel.onmessage = (event) => {
        const message = event?.data;
        if (message?.type === 'removed') {
          noteRemoval(true);
          return;
        }
        for (const listener of [...messageListeners]) listener(message);
      };
    } catch {
      channel = null;
    }
  }
  return channel;
}

/** Sends a message to the other windows of this origin. */
export function broadcast(message) {
  try {
    getChannel()?.postMessage(message);
  } catch {
    // No channel available.
  }
}

/** Calls `listener(message)` for messages of other windows (not for `removed`, which is handled here). */
export function onBroadcast(listener) {
  getChannel();
  messageListeners.add(listener);
  return () => messageListeners.delete(listener);
}

getChannel();

// ---------------------------------------------------------------------------------------------------------------
// Opening and removing
// ---------------------------------------------------------------------------------------------------------------

/** True while the marker cache exists (the app is switched off through the server). Never throws. */
export async function isOfflineSwitchedOff() {
  try {
    return typeof caches !== 'undefined' && (await caches.has(OFFLINE_OFF_MARKER));
  } catch {
    return false;
  }
}

/** Whether the database exists on the device. `true` when the browser cannot tell. */
export async function databaseExists() {
  if (typeof indexedDB === 'undefined' || !indexedDB) return false;
  if (typeof indexedDB.databases !== 'function') return true;
  try {
    const databases = await indexedDB.databases();
    return databases.some((database) => database.name === OFFLINE_DB_NAME);
  } catch {
    return true;
  }
}

function createSchema(database, transaction) {
  database.createObjectStore('meta', { keyPath: 'key' });
  database.createObjectStore('content', { keyPath: 'name' });
  database.createObjectStore('files', { keyPath: 'id' });
  const queue = database.createObjectStore('queue', { keyPath: 'seq', autoIncrement: true });
  queue.createIndex('byThing', 'thing');
  database.createObjectStore('results', { keyPath: 'id' });
  transaction.objectStore('meta').put({ key: 'dbId', value: newUuid() });
}

/** Opens the database (once per window). Closes itself when anyone deletes or upgrades it. */
export function openDatabase() {
  if (connection) return Promise.resolve(connection);
  if (opening) return opening;
  if (typeof indexedDB === 'undefined' || !indexedDB) {
    return Promise.reject(new OfflineUnavailableError('unavailable'));
  }
  const attempt = new Promise((resolve, reject) => {
    let idbRequest;
    try {
      idbRequest = indexedDB.open(OFFLINE_DB_NAME, DB_VERSION);
    } catch (error) {
      reject(new OfflineUnavailableError('unavailable', error));
      return;
    }
    idbRequest.onupgradeneeded = () => createSchema(idbRequest.result, idbRequest.transaction);
    idbRequest.onsuccess = () => {
      const database = idbRequest.result;
      database.onversionchange = (event) => {
        database.close();
        if (connection === database) connection = null;
        if (event.newVersion === null) noteRemoval(true);
      };
      connection = database;
      resolve(database);
    };
    idbRequest.onerror = () => reject(new OfflineUnavailableError('unavailable', idbRequest.error));
  });
  opening = attempt.finally(() => {
    opening = null;
  });
  return opening;
}

function clearStores(database) {
  const transaction = database.transaction(STORES, 'readwrite');
  for (const name of STORES) transaction.objectStore(name).clear();
  return transactionDone(transaction);
}

async function deleteDatabase() {
  if (typeof indexedDB === 'undefined' || !indexedDB) return;
  try {
    if (opening) await opening.catch(() => {});
    const database = connection;
    connection = null;
    if (database) {
      // Empty it first: the content is gone even when another window delays the deletion.
      await clearStores(database).catch(() => {});
      database.close();
    }
  } catch {
    // Go on with the deletion.
  }
  await new Promise((resolve) => {
    let deletion;
    try {
      deletion = indexedDB.deleteDatabase(OFFLINE_DB_NAME);
    } catch {
      resolve();
      return;
    }
    deletion.onsuccess = () => resolve();
    deletion.onerror = () => resolve();
    deletion.onblocked = () => setTimeout(resolve, BLOCKED_WAIT_MS);
  });
}

/**
 * Removes everything saved on the device: stops running work of this window at once, empties and deletes the
 * database and tells the other windows. Needs no network. A second call while one runs joins it.
 * The other windows are told also when there is no database, because a removal reports the end of the account.
 */
export function removeEverything() {
  noteRemoval(false);
  if (!removal) {
    removal = (async () => {
      if (await databaseExists()) await deleteDatabase();
      // Also without a database: another window may know the account and must stop saving for it.
      broadcast({ type: 'removed' });
    })().finally(() => {
      removal = null;
    });
  }
  return removal;
}

// ---------------------------------------------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------------------------------------------

/** The stored database id and account record (`{ value, since }`) as they are now. */
export async function readMeta(database) {
  const store = database.transaction(['meta'], 'readonly').objectStore('meta');
  const [dbId, account] = await Promise.all([request(store.get('dbId')), request(store.get('account'))]);
  return { dbId: dbId?.value ?? null, account: account ?? null };
}

async function claimAccount(database, wanted) {
  const transaction = database.transaction(['meta'], 'readwrite');
  const done = transactionDone(transaction);
  const store = transaction.objectStore('meta');
  const existing = await request(store.get('account'));
  const record = existing ?? { key: 'account', value: wanted, since: Date.now() };
  if (!existing) await request(store.put(record));
  await done;
  return record;
}

/**
 * Starts work on the saved data. Resolves to a session `{ db, dbId, account, epoch }` that `readAs` and `writeAs`
 * check later. Rejects with `OfflineUnavailableError` (`off`, `unavailable`, `no-account`).
 *
 * The account is the one the shared sign-in (or the app) reported. While none was reported in this window (for
 * example without a network at start) it is the account the saved content belongs to. Saved data of another account
 * is removed, never shown. Only a session with `claim` marks an empty database as belonging to the signed-in person.
 */
export async function openSession({ claim = false } = {}) {
  if (await isOfflineSwitchedOff()) throw new OfflineUnavailableError('off');
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (removal) await removal;
    const wanted = getSessionAccount();
    if (wanted === null) throw new OfflineUnavailableError('no-account');
    const startEpoch = epoch;
    const database = await openDatabase();
    if (epoch !== startEpoch || connection !== database) continue;
    const meta = await readMeta(database);
    let account = meta.account;
    if (!account && claim && wanted) account = await claimAccount(database, wanted);
    if (account && wanted && account.value !== wanted) {
      await removeEverything();
      continue;
    }
    if (!account) throw new OfflineUnavailableError('no-account');
    if (epoch !== startEpoch || connection !== database) continue;
    return { db: database, dbId: meta.dbId, account: account.value, epoch: startEpoch };
  }
  throw new StaleSessionError();
}

/** Throws `StaleSessionError` when a removal, another person or another window ended the session. */
export function assertLive(session) {
  const current = getSessionAccount();
  const otherPerson = current === null || (current !== undefined && current !== session.account);
  if (session.epoch !== epoch || connection !== session.db || otherPerson) throw new StaleSessionError();
}

async function inTransaction(session, stores, mode, work) {
  assertLive(session);
  let transaction;
  try {
    transaction = session.db.transaction(['meta', ...stores], mode);
  } catch (error) {
    if (error?.name === 'InvalidStateError') throw new StaleSessionError();
    throw error;
  }
  const finished = transactionDone(transaction);
  finished.catch(() => {});
  try {
    const meta = transaction.objectStore('meta');
    const [dbId, account] = await Promise.all([request(meta.get('dbId')), request(meta.get('account'))]);
    if (dbId?.value !== session.dbId || account?.value !== session.account) throw new StaleSessionError();
    const result = await work(transaction);
    await finished;
    return result;
  } catch (error) {
    try {
      transaction.abort();
    } catch {
      // Already finished.
    }
    throw error;
  }
}

/**
 * Runs `work(transaction)` in a read-only transaction over `stores` after checking that the session is still the
 * stored one. `work` may only await IndexedDB requests.
 */
export function readAs(session, stores, work) {
  return inTransaction(session, stores, 'readonly', work);
}

/**
 * Runs `work(transaction)` in a read-write transaction over `stores` after checking that the session is still the
 * stored one. All changes commit together or not at all. `work` may only await IndexedDB requests.
 */
export function writeAs(session, stores, work) {
  return inTransaction(session, stores, 'readwrite', work);
}
