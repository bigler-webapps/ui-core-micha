/*
 * Canonical service-worker source. Copy this file verbatim to each consuming
 * application's public/sw.js so it is served from that application's origin root.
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
