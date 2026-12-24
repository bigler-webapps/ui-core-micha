// Saved content of the signed-in account (F05, F06): named pieces with a value, optional files, a saving time,
// an optional end time and a priority. A piece (value and files) is written in one transaction, so it either
// stands there whole or not at all.

import {
  OfflineUnavailableError,
  StaleSessionError,
  assertLive,
  isQuotaError,
  onOfflineRemoval,
  openSession,
  readAs,
  request,
  trackAbort,
  writeAs,
} from './database';
import { toMillis } from './values';

const SEPARATOR = '\u0000';

const contentListeners = new Set();

function emitContentChanged() {
  for (const listener of [...contentListeners]) {
    try {
      listener();
    } catch {
      // A listener must not break the store.
    }
  }
}

/**
 * Calls `listener` after saved content changed in this window (saved, removed, made room, ended) and after everything
 * was removed (by any window). Returns the function that stops listening.
 * @param {() => void} listener
 * @returns {() => void}
 */
export function subscribeContent(listener) {
  contentListeners.add(listener);
  return () => contentListeners.delete(listener);
}

onOfflineRemoval(emitContentChanged);

class DownloadError extends Error {
  constructor(url, status) {
    super(`File download failed (${status ?? 'network'}): ${url}`);
    this.name = 'DownloadError';
  }
}

function fileRange(name) {
  return IDBKeyRange.bound(`${name}${SEPARATOR}`, `${name}\u0001`);
}

function fileId(name, key) {
  return `${name}${SEPARATOR}${key}`;
}

function isExpired(record, now = Date.now()) {
  return record.expiresAt !== null && record.expiresAt !== undefined && record.expiresAt <= now;
}

function assertName(name) {
  if (typeof name !== 'string' || !name || name.includes(SEPARATOR)) {
    throw new TypeError('Saved content needs a non-empty name without a NUL character.');
  }
}

function failureReason(error) {
  if (error instanceof OfflineUnavailableError) return error.reason;
  if (error instanceof StaleSessionError || error?.name === 'AbortError') return 'removed';
  if (error instanceof DownloadError) return 'download';
  if (error?.name === 'DataCloneError') return 'invalid';
  return 'error';
}

function failure(error, name, evicted = []) {
  return { ok: false, reason: failureReason(error), evicted, missing: [name] };
}

/**
 * Removes the piece that matters least to make room: expired pieces first, then the lowest priority (strictly below
 * `belowPriority`), the oldest first. Resolves to the removed name, or `null` when nothing may go.
 */
export async function evictOneContent(session, belowPriority, keepName = null) {
  return writeAs(session, ['content', 'files'], async (tx) => {
    const now = Date.now();
    const records = await request(tx.objectStore('content').getAll());
    const victim = records
      .filter((record) => record.name !== keepName && (isExpired(record, now) || record.priority < belowPriority))
      .sort((a, b) => (
        Number(isExpired(b, now)) - Number(isExpired(a, now))
        || a.priority - b.priority
        || a.savedAt - b.savedAt
      ))[0];
    if (!victim) return null;
    await request(tx.objectStore('files').delete(fileRange(victim.name)));
    await request(tx.objectStore('content').delete(victim.name));
    return victim.name;
  }).then((name) => {
    if (name) emitContentChanged();
    return name;
  });
}

async function collectFiles(spec, session) {
  const files = {};
  const entries = spec ? Object.entries(spec) : [];
  if (!entries.length) return files;
  assertLive(session);
  const tracker = trackAbort();
  try {
    for (const [key, source] of entries) {
      if (typeof Blob !== 'undefined' && source instanceof Blob) {
        files[key] = source;
        continue;
      }
      const url = typeof source === 'string' ? source : source?.url;
      if (typeof url !== 'string' || !url) throw new TypeError(`File "${key}" needs a Blob or a URL.`);
      let response;
      try {
        response = await fetch(url, { credentials: 'same-origin', signal: tracker.signal });
      } catch (error) {
        if (error?.name === 'AbortError') throw error;
        throw new DownloadError(url, null);
      }
      if (!response.ok) throw new DownloadError(url, response.status);
      files[key] = await response.blob();
      assertLive(session);
    }
  } finally {
    tracker.release();
  }
  return files;
}

async function putPiece(tx, record, files) {
  const fileStore = tx.objectStore('files');
  await request(fileStore.delete(fileRange(record.name)));
  const writes = [request(tx.objectStore('content').put(record))];
  for (const [key, blob] of Object.entries(files)) {
    writes.push(request(fileStore.put({ id: fileId(record.name, key), name: record.name, key, blob })));
  }
  await Promise.all(writes);
}

/**
 * Saves a piece of content under a name of the app's own for the signed-in person. A piece of the same name is
 * replaced as a whole.
 *
 * Lack of room: the less important goes first. Pieces whose end time has passed go first, then pieces with a
 * strictly lower `priority` than this one (lowest first, the oldest first among equals). A piece is never half
 * saved: if it still does not fit, nothing of it is written and the old version of the same name stays as it was.
 *
 * Never rejects for a missing capability: when the browser allows no saving, the offline part is switched off, or
 * nobody is signed in, the result says so and the app works as without this part. It throws a `TypeError` only for a
 * wrong call.
 *
 * @param {string} name The app's own name for the piece.
 * @param {*} value Anything IndexedDB can store (JSON-like data, Date, Blob...).
 * @param {object} [options]
 * @param {Date|number|string} [options.expiresAt] From this moment the piece is not given out any more, also without a network.
 * @param {number} [options.priority=0] Higher matters more.
 * @param {Object<string, Blob|string|{url: string}>} [options.files] Files by key. A string or `{url}` is downloaded
 *   (a removal stops the download).
 * @returns {Promise<{ ok: boolean, reason?: 'off'|'unavailable'|'no-account'|'quota'|'expired'|'download'|'removed'|'invalid'|'error', savedAt?: number, evicted: string[], missing: string[] }>}
 *   `missing` lists the names the app does not have now (this piece when it was not saved); `evicted` the ones removed for room.
 */
export async function saveContent(name, value, options = {}) {
  assertName(name);
  const priority = Number.isFinite(options.priority) ? options.priority : 0;
  let expiresAt = null;
  if (options.expiresAt !== undefined && options.expiresAt !== null) {
    expiresAt = toMillis(options.expiresAt);
    if (expiresAt === null) throw new TypeError('expiresAt must be a Date, a number or a date string.');
    if (expiresAt <= Date.now()) return { ok: false, reason: 'expired', evicted: [], missing: [name] };
  }

  let session;
  try {
    session = await openSession({ claim: true });
  } catch (error) {
    return failure(error, name);
  }
  let files;
  try {
    files = await collectFiles(options.files, session);
  } catch (error) {
    if (error instanceof TypeError) throw error;
    return failure(error, name);
  }

  const record = {
    name,
    account: session.account,
    value,
    savedAt: Date.now(),
    expiresAt,
    priority,
    fileKeys: Object.keys(files),
  };
  const evicted = [];
  for (;;) {
    try {
      await writeAs(session, ['content', 'files'], (tx) => putPiece(tx, record, files));
      emitContentChanged();
      return { ok: true, savedAt: record.savedAt, evicted, missing: [] };
    } catch (error) {
      if (!isQuotaError(error)) return failure(error, name, evicted);
      let gone = null;
      try {
        gone = await evictOneContent(session, priority, name);
      } catch {
        gone = null;
      }
      if (!gone) return { ok: false, reason: 'quota', evicted, missing: [name] };
      evicted.push(gone);
    }
  }
}

function describe(record) {
  return {
    name: record.name,
    savedAt: record.savedAt,
    expiresAt: record.expiresAt ?? null,
    priority: record.priority,
  };
}

async function purge(session, names) {
  if (!names.length) return;
  try {
    await writeAs(session, ['content', 'files'], async (tx) => {
      for (const name of names) {
        await request(tx.objectStore('files').delete(fileRange(name)));
        await request(tx.objectStore('content').delete(name));
      }
    });
    emitContentChanged();
  } catch {
    // Best effort: an expired piece is never given out anyway.
  }
}

/**
 * Gets a saved piece back with the time it is from. Resolves to `null` when there is none, when it ended, when it
 * belongs to nobody who is signed in, or when nothing can be read. Needs no network. Without a reported account it
 * reads for the account the saved content belongs to (see `getSavedAccount`).
 * @param {string} name
 * @returns {Promise<{ name: string, value: *, savedAt: number, expiresAt: number|null, priority: number, files: Object<string, Blob> } | null>}
 *   `savedAt` is milliseconds since the epoch.
 */
export async function getContent(name) {
  assertName(name);
  let session;
  try {
    session = await openSession();
  } catch {
    return null;
  }
  try {
    const found = await readAs(session, ['content', 'files'], async (tx) => {
      const record = await request(tx.objectStore('content').get(name));
      if (!record || record.account !== session.account) return null;
      if (isExpired(record)) return { expired: true };
      const rows = record.fileKeys.length ? await request(tx.objectStore('files').getAll(fileRange(name))) : [];
      if (rows.length !== record.fileKeys.length) return null;
      return { record, rows };
    });
    if (!found) return null;
    if (found.expired) {
      await purge(session, [name]);
      return null;
    }
    const files = {};
    for (const row of found.rows) files[row.key] = row.blob;
    return { ...describe(found.record), value: found.record.value, files };
  } catch {
    return null;
  }
}

/**
 * Lists what is saved for the signed-in person, without the values: `{ name, savedAt, expiresAt, priority }`.
 * Ended pieces are not listed.
 * @returns {Promise<Array<{ name: string, savedAt: number, expiresAt: number|null, priority: number }>>}
 */
export async function listContent() {
  let session;
  try {
    session = await openSession();
  } catch {
    return [];
  }
  try {
    const records = await readAs(session, ['content'], (tx) => request(tx.objectStore('content').getAll()));
    const now = Date.now();
    const mine = records.filter((record) => record.account === session.account);
    await purge(session, mine.filter((record) => isExpired(record, now)).map((record) => record.name));
    return mine.filter((record) => !isExpired(record, now)).map(describe);
  } catch {
    return [];
  }
}

/**
 * Removes one saved piece (value and files). Resolves to whether it could be removed.
 * @param {string} name
 * @returns {Promise<boolean>}
 */
export async function removeContent(name) {
  assertName(name);
  try {
    const session = await openSession();
    await writeAs(session, ['content', 'files'], async (tx) => {
      await request(tx.objectStore('files').delete(fileRange(name)));
      await request(tx.objectStore('content').delete(name));
    });
    emitContentChanged();
    return true;
  } catch {
    return false;
  }
}
