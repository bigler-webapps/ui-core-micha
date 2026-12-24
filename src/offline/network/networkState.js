// The network state the notices show (F09).
//
// "No network" is not only what the device reports: a request that gets no answer (no response, timeout) counts too.
// Either signal only starts a short wait. The state turns to "no network" if nothing has answered by the end of the
// wait, so a short gap never makes the bar flicker. Any answer from the server, or the browser's `online` event, ends
// it at once.
//
// Fed by: the browser's `online`/`offline` events, the requests of `apiClient` (an interceptor added while something
// watches, removed again afterwards), the queue (`network-failure`, `network-restored`) and the app itself
// (`reportNetworkFailure`, `reportNetworkSuccess`, for requests that do not use `apiClient`).
// Nothing is active until something watches: an app that does not use the notices pays nothing.

import apiClient from '../../auth/apiClient';
import { subscribeQueue } from '../data/queue';

/** How long a missing answer may last before the notice says "no network". */
export const NETWORK_GAP_MS = 3000;

const listeners = new Set();
let watchers = 0;
let stopWatching = null;
let down = false;
let gapTimer = null;

function deviceSaysOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function setDown(next) {
  if (down === next) return;
  down = next;
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {
      // A listener must not break the others.
    }
  }
}

function clearGap() {
  if (gapTimer !== null) {
    clearTimeout(gapTimer);
    gapTimer = null;
  }
}

/**
 * Something got no answer (no response, timeout, a send that failed for lack of network, the browser says offline).
 * The notice turns on only if nothing has answered after `NETWORK_GAP_MS`.
 */
export function reportNetworkFailure() {
  if (down || gapTimer !== null) return;
  gapTimer = setTimeout(() => {
    gapTimer = null;
    setDown(true);
  }, NETWORK_GAP_MS);
}

/** The server answered (any HTTP status), or the browser says it is online again. */
export function reportNetworkSuccess() {
  clearGap();
  setDown(false);
}

/**
 * Whether there is a network. While nothing watches, this is what the device reports.
 * @returns {boolean}
 */
export function isNetworkUp() {
  if (watchers === 0) return !deviceSaysOffline();
  return !down;
}

function watchRequests() {
  const id = apiClient.interceptors.response.use(
    (response) => {
      reportNetworkSuccess();
      return response;
    },
    (error) => {
      if (error?.response) {
        reportNetworkSuccess();
      } else if (error?.code !== 'ERR_CANCELED' && error?.name !== 'CanceledError') {
        reportNetworkFailure();
      }
      return Promise.reject(error);
    },
  );
  return () => apiClient.interceptors.response.eject(id);
}

function startWatching() {
  down = deviceSaysOffline();
  const stopRequests = watchRequests();
  const stopQueue = subscribeQueue((event) => {
    if (event.type === 'network-failure') reportNetworkFailure();
    else if (event.type === 'network-restored') reportNetworkSuccess();
  });
  const hasWindow = typeof window !== 'undefined';
  if (hasWindow) {
    window.addEventListener('offline', reportNetworkFailure);
    window.addEventListener('online', reportNetworkSuccess);
  }
  return () => {
    stopRequests();
    stopQueue();
    if (hasWindow) {
      window.removeEventListener('offline', reportNetworkFailure);
      window.removeEventListener('online', reportNetworkSuccess);
    }
    clearGap();
    down = false;
  };
}

/**
 * Starts watching the network (counted: every call needs its own stop). The hooks and the notice components do this
 * by themselves; `enableOffline` starts it for the whole app. Returns the function that stops this call.
 * @returns {() => void}
 */
export function startNetworkWatch() {
  if (watchers === 0) stopWatching = startWatching();
  watchers += 1;
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    watchers -= 1;
    if (watchers === 0 && stopWatching) {
      const stop = stopWatching;
      stopWatching = null;
      stop();
    }
  };
}

/**
 * Calls `listener` whenever the network state changes, and watches while it is subscribed.
 * Returns the function that stops listening. (The shape `useSyncExternalStore` wants.)
 * @param {() => void} listener
 * @returns {() => void}
 */
export function subscribeNetwork(listener) {
  const stop = startNetworkWatch();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    stop();
  };
}
