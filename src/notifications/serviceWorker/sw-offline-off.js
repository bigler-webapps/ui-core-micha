/*
 * Canonical service-worker source for an app that switched offline opening off. Copy this file
 * verbatim, together with sw.js and sw-offline.js, to the application's public/ folder; the server
 * delivers the chosen one at /sw.js (no caching). The push part below is identical to sw.js.
 *
 * Off part: when this worker activates it removes, by itself and without the page, every cache
 * named ucm-offline-* and the IndexedDB database ucm-offline, then creates the empty marker cache
 * ucm-offline-off (first, before anything is removed, and never removed itself). While the marker
 * exists the page code saves nothing and queues nothing. A removal that was cut short is repeated
 * when a page sends this worker any message with source 'ucm-offline'.
 * sw-offline.js removes the marker when it activates. The worker never unregisters itself, so a
 * push subscription stays valid across every change between the three files.
 */
const PUSH_CSRF_URL = '/api/notifications/push/csrf/';
const PUSH_DONE_URL = '/api/notifications/push/done/';
const KNOWN_ACTIONS = new Set(['open', 'done']);
const doneActionsInFlight = new WeakSet();

const appUrl = (value) => {
  try {
    if (typeof value !== 'string' || !value) return undefined;
    const resolvedUrl = new URL(value, self.location.origin);
    if (resolvedUrl.origin !== self.location.origin || !['http:', 'https:'].includes(resolvedUrl.protocol) || resolvedUrl.username || resolvedUrl.password) return undefined;
    return resolvedUrl.href;
  } catch {
    return undefined;
  }
};

const safeAppUrl = (value) => appUrl(value) || new URL('/', self.location.origin).href;

const notificationAction = (actions, name) => (Array.isArray(actions)
  ? actions.find((action) => action && action.action === name && typeof action.title === 'string' && action.title)
  : undefined);

const displayOptions = (payload) => {
  const openAction = notificationAction(payload.actions, 'open');
  const doneAction = notificationAction(payload.actions, 'done');
  const hasDoneToken = typeof payload.done_token === 'string' && payload.done_token;
  const actions = [];
  if (openAction) actions.push({ action: 'open', title: openAction.title });
  if (doneAction && hasDoneToken) actions.push({ action: 'done', title: doneAction.title });

  const base = {
    body: typeof payload.body === 'string' ? payload.body : '',
    data: { url: safeAppUrl(payload.url), openUrl: appUrl(openAction?.url) || safeAppUrl(payload.url), doneToken: hasDoneToken ? payload.done_token : undefined },
  };
  const optional = {};
  if (typeof payload.icon === 'string' && payload.icon) optional.icon = payload.icon;
  if (typeof payload.badge === 'string' && payload.badge) optional.badge = payload.badge;
  if (typeof payload.tag === 'string' && payload.tag) optional.tag = payload.tag;
  if (optional.tag && typeof payload.renotify === 'boolean') optional.renotify = payload.renotify;
  if (actions.length) optional.actions = actions;
  return { base, optional };
};

const showPushNotification = async (payload) => {
  const { base, optional } = displayOptions(payload);
  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'Notification';
  try {
    await self.registration.showNotification(title, { ...base, ...optional });
  } catch {
    await self.registration.showNotification(title, base);
  }
};

const openAppWindow = async (url) => {
  const target = safeAppUrl(url);
  const clientList = await clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clientList) {
    if (appUrl(client.url) && 'focus' in client) {
      await client.navigate(target);
      return client.focus();
    }
  }
  return clients.openWindow ? clients.openWindow(target) : undefined;
};

const completeNotification = async (token) => {
  try {
    const csrfResponse = await fetch(PUSH_CSRF_URL, { method: 'GET', mode: 'same-origin', credentials: 'same-origin', redirect: 'error', cache: 'no-store' });
    if (csrfResponse.status !== 200 || csrfResponse.redirected) return false;
    const csrfPayload = await csrfResponse.json();
    if (!csrfPayload || typeof csrfPayload.csrf_token !== 'string' || !csrfPayload.csrf_token) return false;
    const doneResponse = await fetch(PUSH_DONE_URL, {
      method: 'POST', mode: 'same-origin', credentials: 'same-origin', redirect: 'error', cache: 'no-store', referrerPolicy: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrfPayload.csrf_token }, body: JSON.stringify({ token }),
    });
    return doneResponse.status === 204 && !doneResponse.redirected;
  } catch {
    return false;
  }
};

self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload;
  try { payload = event.data.json(); } catch { payload = { body: event.data.text() }; }
  event.waitUntil(showPushNotification(payload && typeof payload === 'object' ? payload : {}));
});

self.addEventListener('notificationclick', (event) => {
  const { notification } = event;
  if (event.action === 'done') {
    const token = notification.data?.doneToken;
    if (!token || doneActionsInFlight.has(notification)) return;
    doneActionsInFlight.add(notification);
    event.waitUntil(completeNotification(token).then((completed) => { if (completed) notification.close(); }).finally(() => doneActionsInFlight.delete(notification)));
    return;
  }
  if (event.action && !KNOWN_ACTIONS.has(event.action)) return;
  notification.close();
  const target = event.action === 'open'
    ? appUrl(notification.data?.openUrl) || safeAppUrl(notification.data?.url)
    : notification.data?.url;
  event.waitUntil(openAppWindow(target));
});

(() => {
  const OFFLINE_PREFIX = 'ucm-offline-';
  const OFF_MARKER = 'ucm-offline-off';
  const DATABASE_NAME = 'ucm-offline';
  // Page code closes the database on versionchange, so a wait this long means an old page.
  const DATABASE_WAIT_MS = 15000;

  const removeCaches = async () => {
    if (typeof caches === 'undefined' || !caches || typeof caches.keys !== 'function') return;
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.indexOf(OFFLINE_PREFIX) === 0 && name !== OFF_MARKER)
      .map((name) => caches.delete(name).catch(() => false)));
  };

  // The marker comes first, so no open page saves while the removal runs.
  const createMarker = async () => {
    try { await caches.open(OFF_MARKER); } catch { /* no Cache Storage: nothing was saved either */ }
  };

  const removeDatabase = () => new Promise((resolve) => {
    if (typeof indexedDB === 'undefined' || !indexedDB) { resolve(true); return; }
    let timer = null;
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };
    timer = setTimeout(() => finish(false), DATABASE_WAIT_MS);
    try {
      const request = indexedDB.deleteDatabase(DATABASE_NAME);
      request.onsuccess = () => finish(true);
      request.onerror = () => finish(false);
      // onblocked is only a notice: the removal goes on as soon as the open windows let go.
    } catch {
      finish(false);
    }
  });

  const removeEverything = async () => {
    await createMarker();
    await Promise.all([removeCaches().catch(() => undefined), removeDatabase()]);
  };

  self.addEventListener('install', (event) => {
    if (typeof self.skipWaiting === 'function') event.waitUntil(self.skipWaiting());
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(removeEverything().then(() => (typeof clients.claim === 'function' ? clients.claim() : undefined)));
  });

  // A removal cut short (worker stopped, database still held) is finished when a page says hello.
  self.addEventListener('message', (event) => {
    const data = event && event.data;
    if (!data || typeof data !== 'object' || data.source !== 'ucm-offline') return;
    event.waitUntil(removeEverything());
  });
})();
