// The action queue (F08): an action waits with id, time and what it changes, survives closing the app, and is sent
// in order when the app is open with a network again, by one window only.
//
// Sending follows the server contract: `X-Action-Id` (made once, reused for every retry), `X-Action-Time` (when the
// person acted) and `X-Device-Time` (this send), all ISO 8601 with offset, through `apiClient` (CSRF, session refusal).
// An HTTP 200 whose `answer` is `applied`, `overtaken`, `refused`, `gone` or `repeated` is final. Network failure,
// 429 and 5xx stop the pass and send again later with the same id. 400 is final without a retry. Anything else keeps
// the action waiting; the pass goes on with the next one.

import apiClient, { ensureCsrfToken } from '../../auth/apiClient';
import { evictOneContent } from './content';
import {
  OfflineUnavailableError,
  StaleSessionError,
  assertLive,
  broadcast,
  isQuotaError,
  onBroadcast,
  onOfflineRemoval,
  openSession,
  trackAbort,
} from './database';
import { addAction, deleteResult, finishAction, noteAttempt, readResults, readWaiting } from './queueStore';
import { getSessionAccount, probeOfflineSession } from './sessionHook';
import { newUuid, toIsoWithOffset, toMillis } from './values';

const FINAL_ANSWERS = new Set(['applied', 'overtaken', 'refused', 'gone', 'repeated']);
const SEND_TIMEOUT_MS = 30000;
const RETRY_START_MS = 5000;
const RETRY_MAX_MS = 300000;
const LOCK_NAME = 'ucm-offline-queue';
// A path of the own origin: exactly one leading slash, no backslash, no control characters (the request carries the session cookie).
// eslint-disable-next-line no-control-regex
const OWN_PATH = /^\/(?![/\\])[^\\\u0000-\u001f\u007f]*$/;
let rerun = false;

const listeners = new Set();
let flushing = null;
let retryTimer = null;
let retryDelay = RETRY_START_MS;
let networkDown = false;
let stopSync = null;

function emit(event) {
  for (const listener of [...listeners]) {
    try {
      listener(event);
    } catch {
      // A listener must not break the queue.
    }
  }
}

/**
 * Listens to the queue. Events: `{ type: 'changed', account, count }` (what waits changed, also by another window),
 * `{ type: 'result', result }` (an action ended: see `listQueueResults`), `{ type: 'network-failure', error }` (a send
 * failed for lack of network) and `{ type: 'network-restored' }` (an answer came after such a failure).
 * Returns the function that stops listening.
 * @param {(event: object) => void} listener
 * @returns {() => void}
 */
export function subscribeQueue(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * What waits for the account that is signed in (or that the saved content belongs to, without a network).
 * There is one account per device, so `account` is that one, or `null` when there is none.
 * @returns {Promise<{ account: string|null, count: number }>}
 */
export async function getQueueCount() {
  const waiting = await listWaitingActions();
  return { account: waiting.account, count: waiting.actions.length };
}

/**
 * The waiting actions of the account in the order they will be sent: `{ id, thing, time, method, url, data, params,
 * attempts, lastStatus }`.
 * @returns {Promise<{ account: string|null, actions: object[] }>}
 */
export async function listWaitingActions() {
  try {
    const session = await openSession();
    return { account: session.account, actions: await readWaiting(session) };
  } catch {
    return { account: null, actions: [] };
  }
}

/**
 * The ended results the app has not acknowledged yet, oldest first: `{ id, thing, status, httpStatus, detail,
 * time, endedAt }`. `status` is `applied`, `repeated`, `overtaken`, `refused`, `gone` or `invalid` (the server
 * answered 400; the action is not sent again).
 * @returns {Promise<object[]>}
 */
export async function listQueueResults() {
  try {
    return await readResults(await openSession());
  } catch {
    return [];
  }
}

/**
 * Forgets an ended result once the app has shown it.
 * @param {string} id The action id of the result.
 * @returns {Promise<void>}
 */
export async function acknowledgeQueueResult(id) {
  try {
    await deleteResult(await openSession(), id);
  } catch {
    // Nothing to forget.
  }
}

function announceChange() {
  broadcast({ type: 'queue' });
  emitChanged();
}

async function emitChanged() {
  const { account, count } = await getQueueCount();
  emit({ type: 'changed', account, count });
}

function unavailable(error) {
  if (error instanceof OfflineUnavailableError) return { queued: false, reason: error.reason, evicted: [] };
  if (error instanceof StaleSessionError) return { queued: false, reason: 'removed', evicted: [] };
  if (error?.name === 'DataCloneError') return { queued: false, reason: 'invalid', evicted: [] };
  return { queued: false, reason: 'error', evicted: [] };
}

/**
 * Puts an action in the queue for the signed-in person. It is sent as soon as there is a network (at once when the
 * device is online), in the order of queueing, by one window only.
 *
 * Two waiting actions on the same `thing` become the last one: the older is removed and the new one has a new id.
 * Without room the least important saved content is removed to make room for the action; if that is not enough the
 * result says `quota`.
 *
 * When `queued` is false (`off`, `unavailable`, `no-account`, `quota`, `removed`, `invalid`, `error`) nothing waits
 * and the app works as without this part: it sends the action itself.
 *
 * @param {object} action
 * @param {string} action.thing What the action changes (for example `"task:42"`). Actions on the same thing are merged.
 * @param {string} action.url Where to send it (a path of the app's API).
 * @param {string} [action.method='POST']
 * @param {*} [action.data] The request body (anything IndexedDB can store, no FormData).
 * @param {object} [action.params] Query parameters.
 * @param {Date|number|string} [action.time] When the person acted; defaults to now (device clock).
 * @returns {Promise<{ queued: boolean, id?: string, time?: string, reason?: string, evicted: string[] }>}
 */
export async function enqueueAction(action) {
  if (!action || typeof action.thing !== 'string' || !action.thing) {
    throw new TypeError('An action needs a `thing`: what it changes.');
  }
  if (typeof action.url !== 'string' || !action.url) throw new TypeError('An action needs a `url`.');
  if (!OWN_PATH.test(action.url)) {
    throw new TypeError('The `url` of an action must be a path of the own origin: one leading `/`, no `//`, no backslash, no control characters.');
  }
  const acted = action.time === undefined ? Date.now() : toMillis(action.time);
  if (acted === null) throw new TypeError('The action time must be a Date, a number or a date string.');

  let session;
  try {
    session = await openSession({ claim: true });
  } catch (error) {
    return unavailable(error);
  }
  const entry = {
    id: newUuid(),
    account: session.account,
    thing: action.thing,
    method: String(action.method || 'POST').toUpperCase(),
    url: action.url,
    data: action.data,
    params: action.params,
    time: toIsoWithOffset(new Date(acted)),
    createdAt: Date.now(),
    attempts: 0,
    lastStatus: null,
  };
  const evicted = [];
  for (;;) {
    try {
      await addAction(session, entry);
      break;
    } catch (error) {
      if (!isQuotaError(error)) return { ...unavailable(error), evicted };
      let gone = null;
      try {
        gone = await evictOneContent(session, Infinity);
      } catch {
        gone = null;
      }
      if (!gone) return { queued: false, reason: 'quota', evicted };
      evicted.push(gone);
    }
  }
  announceChange();
  const online = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (online) setTimeout(flushQuietly, 0);
  return { queued: true, id: entry.id, time: entry.time, evicted };
}

// ---------------------------------------------------------------------------------------------------------------
// Sending
// ---------------------------------------------------------------------------------------------------------------

function clearRetry() {
  if (retryTimer !== null) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

function scheduleRetry(afterMs) {
  clearRetry();
  const delay = afterMs ?? retryDelay;
  retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    flushQuietly();
  }, delay);
  retryTimer?.unref?.();
}

function retryAfterMs(error) {
  const seconds = Number(error?.response?.headers?.['retry-after']);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.min(seconds * 1000, 3600000) : null;
}

function noteReachable() {
  if (networkDown) {
    networkDown = false;
    emit({ type: 'network-restored' });
  }
}

async function ended(session, entry, outcome) {
  const result = await finishAction(session, entry, outcome);
  if (result) {
    emit({ type: 'result', result });
    announceChange();
  }
}

async function sendOne(session, entry) {
  await ensureCsrfToken();
  assertLive(session);
  if (getSessionAccount() !== entry.account) return { kind: 'stop', reason: 'account' };
  const tracker = trackAbort();
  let response;
  try {
    response = await apiClient.request({
      method: entry.method,
      url: entry.url,
      data: entry.data,
      params: entry.params,
      headers: {
        'X-Action-Id': entry.id,
        'X-Action-Time': entry.time,
        'X-Device-Time': toIsoWithOffset(new Date()),
      },
      signal: tracker.signal,
      timeout: SEND_TIMEOUT_MS,
    });
  } catch (error) {
    return handleSendError(session, entry, error);
  } finally {
    tracker.release();
  }
  noteReachable();
  const answer = response?.data?.answer;
  if (response.status === 200 && FINAL_ANSWERS.has(answer)) {
    await ended(session, entry, { status: answer, httpStatus: 200, detail: response.data });
    return { kind: 'ended' };
  }
  await noteAttempt(session, entry, response.status);
  return { kind: 'skip' };
}

async function handleSendError(session, entry, error) {
  if (error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError') return { kind: 'stop', reason: 'removed' };
  const status = error?.response?.status ?? null;
  if (status === null) {
    networkDown = true;
    emit({ type: 'network-failure', error });
    return { kind: 'stop', reason: 'network' };
  }
  noteReachable();
  if (status === 400) {
    await ended(session, entry, { status: 'invalid', httpStatus: 400, detail: error.response.data });
    return { kind: 'ended' };
  }
  if (status === 429 || status >= 500) return { kind: 'stop', reason: 'transient', retryAfter: retryAfterMs(error) };
  await noteAttempt(session, entry, status);
  return { kind: 'skip' };
}

// Asks the server who is signed in. Resolves to `null`, or to the outcome of a pass that sends nothing because the
// question got no answer (a session refusal is reported by the probe itself and does not reject).
async function askServer(outcome) {
  try {
    await probeOfflineSession();
    return null;
  } catch (error) {
    const stopped = error?.response?.status == null ? 'network' : 'transient';
    scheduleRetry(stopped === 'transient' ? retryAfterMs(error) : null);
    return { ...outcome, remaining: (await getQueueCount()).count, stopped };
  }
}

async function runPass() {
  const outcome = { sent: 0, remaining: 0, stopped: null };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ...outcome, stopped: 'offline' };
  let probed = false;
  if (getSessionAccount() === undefined) {
    probed = true;
    const failed = await askServer(outcome);
    if (failed) return failed;
  }
  let known = getSessionAccount();
  if (!known) return { ...outcome, stopped: 'account' };
  let session;
  try {
    session = await openSession();
  } catch {
    return { ...outcome, stopped: 'unavailable' };
  }
  if (session.account !== known) return { ...outcome, stopped: 'account' };
  if (!probed) {
    // The session cookie may have changed without this window noticing: ask before anything is sent.
    let waiting;
    try {
      waiting = (await readWaiting(session)).length;
    } catch (error) {
      return { ...outcome, stopped: error instanceof StaleSessionError ? 'removed' : 'unavailable' };
    }
    if (waiting > 0) {
      const failed = await askServer(outcome);
      if (failed) return failed;
      known = getSessionAccount();
      if (!known || session.account !== known) return { ...outcome, stopped: 'account' };
    }
  }

  const skipped = new Set();
  let retryAfter = null;
  try {
    for (;;) {
      const next = (await readWaiting(session)).find((entry) => !skipped.has(entry.id));
      if (!next) break;
      const step = await sendOne(session, next);
      if (step.kind === 'ended') {
        outcome.sent += 1;
      } else if (step.kind === 'skip') {
        skipped.add(next.id);
      } else {
        outcome.stopped = step.reason;
        retryAfter = step.retryAfter ?? null;
        break;
      }
    }
    outcome.remaining = (await readWaiting(session)).length;
  } catch (error) {
    outcome.stopped = error instanceof StaleSessionError ? 'removed' : 'error';
  }

  if (outcome.stopped === 'network' || outcome.stopped === 'transient' || outcome.stopped === 'error') {
    scheduleRetry(retryAfter);
  } else if (skipped.size > 0) {
    scheduleRetry(RETRY_MAX_MS);
  } else if (outcome.stopped === null) {
    retryDelay = RETRY_START_MS;
    clearRetry();
  }
  return outcome;
}

function withQueueLock(work) {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : null;
  if (!locks?.request) return work();
  // The lock is released by the browser when a window closes, even in the middle of a send. The action then still
  // waits and is sent again by the next window with the same id, which the server answers once.
  return locks.request(LOCK_NAME, { ifAvailable: true }, (lock) => (
    lock ? work() : { sent: 0, remaining: 0, stopped: 'locked' }
  )).then((outcome) => {
    if (outcome.stopped === 'locked') scheduleRetry(RETRY_START_MS);
    return outcome;
  });
}

/**
 * Sends the waiting actions now, one after the other in queue order, unless another window is already doing it.
 * Called by itself on enqueue, on a returning network and by a timer after a failed send; an app rarely needs it.
 * Several calls in one window share one promise; a call made while a pass runs makes one further pass follow it, so an
 * action queued at the end of a pass is not left waiting, but only when the pass that just ran ended with `stopped`
 * `null` or `offline`. After any other stop the retry timer or the next trigger takes over, so a call made during a
 * failing pass does not bypass the backoff. `sent` adds up over those passes.
 * @returns {Promise<{ sent: number, remaining: number, stopped: string|null }>}
 *   `stopped`: `null` when the pass ran through, else `offline`, `network`, `transient`, `account`, `unavailable`, `removed`, `locked` or `error`.
 */
export function flushQueue() {
  if (flushing) {
    // An action queued while a pass is finishing must not wait for the next trigger: one more pass follows.
    rerun = true;
    return flushing;
  }
  flushing = runPasses();
  return flushing;
}

async function runPasses() {
  await null;
  let sent = 0;
  for (;;) {
    rerun = false;
    let outcome;
    try {
      outcome = await withQueueLock(runPass);
    } catch (error) {
      flushing = null;
      throw error;
    }
    sent += outcome.sent;
    if (!rerun || (outcome.stopped !== null && outcome.stopped !== 'offline')) {
      flushing = null;
      return { ...outcome, sent };
    }
  }
}

function flushQuietly() {
  flushQueue().catch(() => {});
}

/**
 * Starts sending the queue whenever the window comes online or becomes visible again, and once now. Safe to call
 * more than once. Returns the function that stops it.
 * @returns {() => void}
 */
export function startQueueSync() {
  if (stopSync) return stopSync;
  if (typeof window === 'undefined') return () => {};
  const trigger = flushQuietly;
  const onVisible = () => {
    if (document.visibilityState === 'visible') trigger();
  };
  window.addEventListener('online', trigger);
  document.addEventListener('visibilitychange', onVisible);
  trigger();
  stopSync = () => {
    window.removeEventListener('online', trigger);
    document.removeEventListener('visibilitychange', onVisible);
    stopSync = null;
  };
  return stopSync;
}

onBroadcast((message) => {
  if (message?.type === 'queue') emitChanged();
});

onOfflineRemoval(() => {
  clearRetry();
  retryDelay = RETRY_START_MS;
  emit({ type: 'changed', account: null, count: 0 });
});
