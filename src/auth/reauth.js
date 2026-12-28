// Promise broker for the reauthentication gate.
//
// When the response interceptor encounters a 401 that asks to confirm again, it calls requestReauth(ways) and awaits
// the returned promise. The ReauthModal resolves or rejects that promise after the person confirms (or cancels).
// Concurrent requests share the same pending promise, so only one modal ever appears; the ways of the first one count.

let _pendingResolve = null;
let _pendingReject = null;
let _reauthPromise = null;
let _ways = null;
let _listeners = [];

export function requestReauth(ways) {
  if (_reauthPromise) return _reauthPromise;
  _ways = ways || { password: false, recipients: [], app: false, recovery: false, passkey: false };
  _reauthPromise = new Promise((resolve, reject) => {
    _pendingResolve = resolve;
    _pendingReject = reject;
    _listeners.forEach(fn => fn(true, _ways));
  });
  return _reauthPromise;
}

function close() {
  _pendingResolve = null;
  _pendingReject = null;
  _reauthPromise = null;
  _ways = null;
  _listeners.forEach(fn => fn(false, null));
}

export function resolveReauth() {
  const resolve = _pendingResolve;
  close();
  if (resolve) resolve();
}

export function rejectReauth(error) {
  const reject = _pendingReject;
  close();
  if (reject) reject(error || new Error('Reauthentication cancelled'));
}

/** The listener hears `(true, ways)` when the dialog is needed and `(false, null)` when it is done. */
export function subscribe(fn) {
  _listeners = [..._listeners, fn];
  if (_reauthPromise) fn(true, _ways);
  return () => {
    _listeners = _listeners.filter(l => l !== fn);
  };
}
