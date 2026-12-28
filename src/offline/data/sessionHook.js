// The only part of the offline data code that the shared sign-in (AuthContext, apiClient) imports.
//
// It has no imports on purpose and holds no content: an app that does not switch the offline part on gets
// a few hundred bytes and no request, no storage access and no notice. The data part registers itself here
// (`accountSession.js`). When a sign-out, another person or a refused session is reported and the data part is not
// loaded in this window, the hook loads it only if something is saved on the device, and falls back to deleting the
// database itself when that module cannot be loaded (for example a stale chunk after a new version).

/**
 * The flows of the server that ask to confirm again. Any other flow belongs to a signed-out session. Kept here because
 * this module has no imports; `auth/reauthWays.js` reads the list from here.
 */
export const REAUTH_FLOW_IDS = ['reauthenticate', 'reauthenticate_by_code', 'mfa_reauthenticate'];

/** The one IndexedDB database of the offline part. */
export const OFFLINE_DB_NAME = 'ucm-offline';
/** The channel the windows of one origin use to tell each other about a removal and queue changes. */
export const OFFLINE_CHANNEL_NAME = 'ucm-offline';

const BLOCKED_WAIT_MS = 2000;

// account: undefined = not known yet (no answer of the server in this window), null = nobody, string = the person.
const state = { account: undefined, verified: null, handler: null, probe: null };

/** The account this window acts as: `undefined` while unknown, `null` when nobody is signed in, else the id as text. */
export function getSessionAccount() {
  return state.account;
}

/** Used by the data part when another window removed everything: this window may not write again until it is told who is signed in. */
export function dropSessionAccount() {
  state.account = null;
  state.verified = null;
}

const changeListeners = new Set();

/**
 * Calls `listener` at the moment a sign-out, a refused session or another person is reported, before any answer of the
 * server. Used by parts of the page that hold something tied to the person, such as an open microphone.
 * A refreshed report of the same person does not call it. Returns the function that removes the listener.
 * @param {() => void} listener
 */
export function onSessionChange(listener) {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

function notifySessionChange() {
  for (const listener of [...changeListeners]) {
    try {
      listener();
    } catch {
      // A failing listener must never block the sign-in or sign-out that reported it.
    }
  }
}

/**
 * The data part registers what to do with a reported session. Returns the function that unregisters it.
 * @param {{ account: (id: string) => Promise<void>, end: () => Promise<void> }} handler
 */
export function registerOfflineSessionHandler(handler) {
  state.handler = handler;
  return () => {
    if (state.handler === handler) state.handler = null;
  };
}

/**
 * The shared sign-in registers a function that asks the server who is signed in and reports it here
 * (without changing what the sign-in shows). The queue uses it before it sends. Returns the unregister function.
 * @param {() => Promise<void>} probe
 */
export function registerOfflineSessionProbe(probe) {
  state.probe = probe;
  return () => {
    if (state.probe === probe) state.probe = null;
  };
}

/**
 * Asks the server who is signed in (when a probe is registered) and returns the account this window now acts as.
 * A probe that gets no answer or fails rejects with its error, so the caller can see that the account is unconfirmed
 * (a refused session is reported by the probe itself and does not reject).
 */
export async function probeOfflineSession() {
  const probe = state.probe;
  if (probe) await probe();
  return state.account;
}

async function somethingSaved() {
  if (typeof indexedDB === 'undefined' || !indexedDB) return false;
  if (typeof indexedDB.databases !== 'function') return true;
  try {
    const databases = await indexedDB.databases();
    return databases.some((database) => database.name === OFFLINE_DB_NAME);
  } catch {
    return true;
  }
}

function announceRemoval() {
  try {
    const channel = new BroadcastChannel(OFFLINE_CHANNEL_NAME);
    channel.postMessage({ type: 'removed' });
    channel.close();
  } catch {
    // No channel: the other windows still close on versionchange.
  }
}

function deleteDatabaseWithoutDataPart() {
  return new Promise((resolve) => {
    let request;
    try {
      request = indexedDB.deleteDatabase(OFFLINE_DB_NAME);
    } catch {
      resolve();
      return;
    }
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
    request.onblocked = () => setTimeout(resolve, BLOCKED_WAIT_MS);
  }).then(announceRemoval);
}

async function dispatch(kind, account, replaced = false) {
  try {
    if (!state.handler) {
      if (!(await somethingSaved())) {
        // Nothing saved here, but another window may know the former account and save after the change: it must hear of it.
        if (kind === 'end' || replaced) announceRemoval();
        return;
      }
      try {
        const loaded = await import('./accountSession.js');
        if (!state.handler) state.handler = loaded.sessionHandler;
      } catch {
        // Fall through to the plain removal below.
      }
    }
    if (state.handler) {
      await (kind === 'end' ? state.handler.end() : state.handler.account(account));
      return;
    }
    // The data part cannot be loaded, so the saved account cannot be compared: remove, never keep.
    await deleteDatabaseWithoutDataPart();
  } catch {
    // A failing cleanup must never block the sign-in or sign-out that reported it.
  }
}

// Where the server puts its signal, read like the response interceptor of the shared sign-in reads it: the body itself,
// else the first entry of `errors`, else `detail`. A body that is JSON text is parsed first.
function authSignalOf(body) {
  let data = body;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return {};
    }
  }
  if (!data || typeof data !== 'object') return {};
  if (typeof data.code === 'string' || typeof data.i18nKey === 'string') return data;
  if (Array.isArray(data.errors) && data.errors.length > 0) return data.errors[0] || {};
  if (data.detail && typeof data.detail === 'object') return data.detail;
  return {};
}

/**
 * Whether an error is the server itself saying that the session is not authenticated: HTTP 401 or 403 whose body carries
 * `code: "not_authenticated"` or `i18nKey: "auth.not_authenticated"`. A 401/403 page of a proxy or bot check, a missing
 * network, a timeout, a server error, a permission failure or a CSRF failure is not. A request for re-authentication
 * is not either.
 * @param {unknown} error
 * @returns {boolean}
 */
export function isSessionRefusal(error) {
  const status = error?.response?.status;
  if (status !== 401 && status !== 403) return false;
  let body = error.response.data;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      // Not JSON: it carries no signal.
    }
  }
  const flows = body?.data?.flows ?? body?.flows ?? [];
  // A request to confirm again (any of its ways) is not a signed-out session.
  const asksToConfirm = (flow) => REAUTH_FLOW_IDS.includes(flow?.id);
  if (status === 401 && Array.isArray(flows) && flows.some(asksToConfirm)) return false;
  const { code, i18nKey } = authSignalOf(body);
  return code === 'not_authenticated' || i18nKey === 'auth.not_authenticated';
}

/**
 * Reports who is signed in. If the saved content belongs to someone else it is removed. A missing id means that
 * nobody is signed in, which removes everything. Never rejects.
 * @param {string|number|null|undefined} id
 * @returns {Promise<void>}
 */
export function reportOfflineAccount(id) {
  if (id === null || id === undefined || id === '') return reportOfflineAccountEnded();
  const account = String(id);
  if (state.account === account && state.verified === account) return Promise.resolve();
  // This window knew a different person before (not the first report, not the same person again).
  const replaced = typeof state.account === 'string' && state.account !== account;
  state.account = account;
  state.verified = account;
  if (replaced) notifySessionChange();
  return dispatch('account', account, replaced);
}

/**
 * Reports that the person is gone: sign-out, nobody signed in, or the server no longer accepts the session.
 * Removes everything saved for the account, also without a network. Never rejects.
 * @returns {Promise<void>}
 */
export function reportOfflineAccountEnded() {
  state.account = null;
  state.verified = null;
  notifySessionChange();
  return dispatch('end');
}
