/*
 * Canonical service-worker source with offline opening. Copy this file verbatim, together with
 * sw.js and sw-offline-off.js, to the application's public/ folder; the server delivers the chosen
 * one at /sw.js (no caching). The push part below is identical to sw.js.
 *
 * Offline part: the app names its parts in a JSON block inside its page (see
 * src/offline/shell/vitePlugin.js). This worker reads that block from the page the server serves,
 * saves a whole version (every part plus the page) in one cache named ucm-offline-app-<build>, and
 * marks it complete only as the last step. A navigation always asks the network first; the saved
 * page answers only when the network fails or does not answer within five seconds. Nothing from
 * /api/ and nothing that is not a named part is ever saved. It never touches IndexedDB.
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
  const APP_PREFIX = 'ucm-offline-app-';
  const OFF_MARKER = 'ucm-offline-off';
  const SHELL_PATH = '/__ucm-offline__/shell';
  const DONE_PATH = '/__ucm-offline__/complete';
  const MANIFEST_PATTERN = /<script\b[^>]*\bid=["']ucm-offline-manifest["'][^>]*>([\s\S]*?)<\/script>/i;
  const SOURCE = 'ucm-offline';
  const SLOW_MS = 5000;
  const CHECK_INTERVAL_MS = 30000;
  const RETRY_FAILED_MS = 300000;
  const PARALLEL_FETCHES = 6;
  const MAX_PARTS = 5000;
  const ALWAYS_NOT_OWN = ['/api/', '/static/'];

  const abs = (path) => self.location.origin + path;
  const hasCaches = () => typeof caches !== 'undefined' && !!caches && typeof caches.open === 'function';
  const underPrefix = (path, prefix) => {
    const dir = prefix.charAt(prefix.length - 1) === '/' ? prefix : prefix + '/';
    return path === dir.slice(0, -1) || path.indexOf(dir) === 0;
  };
  const isNotOwn = (path, extra) => ALWAYS_NOT_OWN.concat(extra || []).some((prefix) => underPrefix(path, prefix));
  const isPartPath = (path) => {
    if (typeof path !== 'string' || path.charAt(0) !== '/' || path.charAt(1) === '/') return false;
    try { if (new URL(path, self.location.origin).pathname !== path) return false; } catch { return false; }
    return !underPrefix(path, '/api/') && !underPrefix(path, '/__ucm-offline__/');
  };
  const delay = (ms) => {
    let id;
    const promise = new Promise((resolve) => { id = setTimeout(resolve, ms); });
    return { promise, cancel: () => clearTimeout(id) };
  };
  const broadcast = async (message) => {
    try {
      const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      list.forEach((client) => { try { client.postMessage(message); } catch { /* gone */ } });
    } catch { /* no clients */ }
  };

  // --- Saved versions: one cache per build, complete only with its last entry. ---
  const readVersion = async (name) => {
    try {
      const cache = await caches.open(name);
      const done = await cache.match(abs(DONE_PATH));
      const info = done ? await done.json() : null;
      if (!info || typeof info.build !== 'string' || typeof info.at !== 'number' || !Array.isArray(info.parts)) return null;
      return { cacheName: name, build: info.build, at: info.at, parts: new Set(info.parts), notOwn: Array.isArray(info.notOwn) ? info.notOwn : [] };
    } catch {
      return null;
    }
  };
  const loadVersions = async () => {
    if (!hasCaches()) return [];
    const found = [];
    for (const name of (await caches.keys()).filter((key) => key.indexOf(APP_PREFIX) === 0)) {
      const version = await readVersion(name);
      if (version) found.push(version);
    }
    return found.sort((a, b) => (b.at - a.at) || (a.cacheName < b.cacheName ? 1 : -1));
  };
  let versionsPromise = null;
  let versionsKnown = null;
  const getVersions = () => {
    if (!versionsPromise) versionsPromise = loadVersions().catch(() => []).then((list) => { versionsKnown = list; return list; });
    return versionsPromise;
  };
  const forgetVersions = () => { versionsPromise = null; versionsKnown = null; };
  // Keeps the newest `keep` complete versions; every other version cache (also half ones) goes.
  const prune = async (keep, skip) => {
    if (!hasCaches()) return;
    const keepNames = (await loadVersions()).slice(0, keep).map((version) => version.cacheName);
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.indexOf(APP_PREFIX) === 0 && name !== skip && keepNames.indexOf(name) === -1)
      .map((name) => caches.delete(name).catch(() => false)));
    forgetVersions();
  };

  // --- Reading what the server serves. ---
  const parseManifest = (html) => {
    const match = MANIFEST_PATTERN.exec(html);
    if (!match) return null;
    let data;
    try { data = JSON.parse(match[1]); } catch { return null; }
    if (!data || data.v !== 1 || typeof data.build !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(data.build)) return null;
    if (!Array.isArray(data.parts) || !data.parts.length || data.parts.length > MAX_PARTS || !data.parts.every(isPartPath)) return null;
    const notOwn = data.notOwn === undefined ? [] : data.notOwn;
    if (!Array.isArray(notOwn) || !notOwn.every((prefix) => typeof prefix === 'string' && prefix.charAt(0) === '/')) return null;
    return { build: data.build, parts: Array.from(new Set(data.parts)), notOwn };
  };
  const isHtml = (response) => String(response.headers.get('content-type') || '').toLowerCase().indexOf('text/html') !== -1;
  const isPlain = (response) => response.status === 200 && !response.redirected && response.type !== 'opaque' && response.type !== 'opaqueredirect';
  const readServerShell = async () => {
    const response = await fetch(abs('/'), { credentials: 'omit', cache: 'no-store', redirect: 'error' });
    if (!isPlain(response) || !isHtml(response)) return null;
    const html = await response.text();
    const manifest = parseManifest(html);
    return manifest ? { manifest, html, headers: response.headers } : null;
  };
  // The saved page keeps the security headers of the answer it came from; headers that describe
  // the body encoding or the session do not belong to a rebuilt body.
  const DROPPED_HEADERS = ['content-length', 'content-encoding', 'transfer-encoding', 'set-cookie'];
  const keptHeaders = (source) => {
    const kept = new Headers();
    if (source && typeof source.forEach === 'function') {
      source.forEach((value, name) => { if (DROPPED_HEADERS.indexOf(name.toLowerCase()) === -1) kept.append(name, value); });
    }
    return kept;
  };

  // --- Installing a whole version; any failure leaves the former one untouched. ---
  const savePart = async (cache, path) => {
    const response = await fetch(abs(path), { credentials: 'omit', cache: 'reload', redirect: 'error' });
    // A page that arrives in place of a script, style or font is never saved.
    if (!isPlain(response) || (isHtml(response) && !/\.html?$/i.test(path))) throw new Error('part unavailable: ' + path);
    await cache.put(abs(path), response);
  };
  const savePartsInto = async (cache, parts) => {
    let index = 0;
    let failure = null;
    const lane = async () => {
      while (!failure && index < parts.length) {
        const path = parts[index++];
        try { await savePart(cache, path); } catch (error) { failure = failure || error; }
      }
    };
    const lanes = [];
    for (let i = 0; i < Math.min(PARALLEL_FETCHES, parts.length); i++) lanes.push(lane());
    await Promise.all(lanes);
    if (failure) throw failure;
  };
  const writeDone = (cache, manifest) => cache.put(abs(DONE_PATH), new Response(JSON.stringify({ build: manifest.build, at: Date.now(), parts: manifest.parts, notOwn: manifest.notOwn }), { headers: { 'Content-Type': 'application/json' } }));
  const failedBuilds = new Map();
  const installVersion = async (manifest, html, headers) => {
    const name = APP_PREFIX + manifest.build;
    try {
      await caches.delete(name);
      const cache = await caches.open(name);
      await savePartsInto(cache, manifest.parts);
      const shellHeaders = keptHeaders(headers);
      // The shell is stored re-encoded as UTF-8, whatever charset the server named.
      shellHeaders.set('Content-Type', 'text/html; charset=utf-8');
      await cache.put(abs(SHELL_PATH), new Response(html, { status: 200, headers: shellHeaders }));
      await writeDone(cache, manifest);
    } catch {
      failedBuilds.set(manifest.build, Date.now());
      try { await caches.delete(name); } catch { /* left without its completion entry: never served */ }
      return false;
    }
    forgetVersions();
    // The former version stays one more round: a window still running it loads its later files from it.
    await prune(2, null).catch(() => undefined);
    return true;
  };
  let announcedBuild = null;
  const adoptServerVersion = async ({ manifest, html, headers }) => {
    if (manifest.build !== announcedBuild) {
      announcedBuild = manifest.build;
      await broadcast({ source: SOURCE, type: 'replace', reason: 'new-version', build: manifest.build });
    }
    if (!hasCaches()) return false;
    const versions = await getVersions();
    if (versions[0] && versions[0].build === manifest.build) return true;
    const known = versions.find((version) => version.build === manifest.build);
    if (known) {
      // The server went back to a build that is still saved: it becomes the current one again.
      const cache = await caches.open(known.cacheName);
      await writeDone(cache, { build: known.build, parts: Array.from(known.parts), notOwn: known.notOwn });
      forgetVersions();
      return true;
    }
    const failedAt = failedBuilds.get(manifest.build);
    if (failedAt && Date.now() - failedAt < RETRY_FAILED_MS) return false;
    await prune(1, null).catch(() => undefined);
    return installVersion(manifest, html, headers);
  };
  let lastCheck = null;
  const startCheck = () => {
    if (lastCheck && (!lastCheck.settled || (lastCheck.ok && Date.now() - lastCheck.at < CHECK_INTERVAL_MS))) return lastCheck;
    const entry = { at: Date.now(), ok: false, settled: false };
    entry.shell = readServerShell().catch(() => null);
    entry.done = entry.shell
      .then((shell) => { entry.ok = !!shell; return shell ? adoptServerVersion(shell) : false; })
      .catch(() => false)
      .then((result) => { entry.settled = true; return result; });
    lastCheck = entry;
    return entry;
  };

  // --- Answering the page. ---
  const savedShell = async (version) => {
    try {
      const cache = await caches.open(version.cacheName);
      const hit = await cache.match(abs(SHELL_PATH), { ignoreVary: true });
      if (!hit) return null;
      // The marker tells the page that it shows the saved copy.
      const html = (await hit.text()).replace(/<head(\s[^>]*)?>/i, (open) => open + '<meta name="ucm-offline-saved" content="1">');
      const headers = keptHeaders(hit.headers);
      if (!isHtml({ headers })) headers.set('Content-Type', 'text/html; charset=utf-8');
      headers.set('Cache-Control', 'no-store');
      return new Response(html, { status: 200, headers });
    } catch {
      return null;
    }
  };
  const announceLateAnswer = async (network) => {
    const outcome = await network;
    if (!outcome.response) return;
    try { if (outcome.response.body) await outcome.response.body.cancel(); } catch { /* already read */ }
    await broadcast({ source: SOURCE, type: 'replace', reason: 'late-answer' });
    await startCheck().done;
  };
  const respondToNavigation = async (event, url, state) => {
    const current = (await getVersions())[0];
    if (current && isNotOwn(url.pathname, current.notOwn)) return fetch(event.request);
    if (!current) {
      const answer = await fetch(event.request);
      state.background = startCheck().done;
      return answer;
    }
    const network = fetch(event.request).then((response) => ({ response }), () => ({ failed: true }));
    const timer = delay(SLOW_MS);
    const first = await Promise.race([network, timer.promise.then(() => ({ slow: true }))]);
    timer.cancel();
    // Any answer of the server, also a refusal, is the answer; only no answer opens the saved page.
    if (first.response) { state.background = startCheck().done; return first.response; }
    const shell = await savedShell(current);
    if (!shell) {
      const last = await network;
      if (!last.response) throw new TypeError('Failed to fetch');
      state.background = startCheck().done;
      return last.response;
    }
    if (first.slow) state.background = announceLateAnswer(network).catch(() => undefined);
    return shell;
  };
  const respondToPart = async (request, url) => {
    if (request.cache === 'reload' || request.cache === 'no-store') return fetch(request);
    for (const version of await getVersions()) {
      if (!version.parts.has(url.pathname)) continue;
      try {
        const hit = await (await caches.open(version.cacheName)).match(abs(url.pathname), { ignoreVary: true });
        if (hit) return hit;
      } catch { /* fall through to the network */ }
    }
    return fetch(request);
  };

  self.addEventListener('install', (event) => {
    if (typeof self.skipWaiting === 'function') event.waitUntil(self.skipWaiting());
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
      try {
        if (hasCaches()) {
          await caches.delete(OFF_MARKER);
          await prune(2, null);
        }
      } catch { /* the app works as without this part */ }
      forgetVersions();
      if (typeof clients.claim === 'function') await clients.claim();
    })());
  });

  self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    let url;
    try { url = new URL(request.url); } catch { return; }
    if (url.origin !== self.location.origin || underPrefix(url.pathname, '/api/')) return;
    const range = request.headers && typeof request.headers.get === 'function' ? request.headers.get('range') : null;
    if (range) return;
    if (request.mode === 'navigate') {
      if (underPrefix(url.pathname, '/static/')) return;
      const state = { background: undefined };
      const answer = respondToNavigation(event, url, state);
      event.respondWith(answer);
      event.waitUntil(answer.then(() => state.background, () => undefined));
      return;
    }
    if (versionsKnown && !versionsKnown.some((version) => version.parts.has(url.pathname))) return;
    event.respondWith(respondToPart(request, url));
  });

  // The page asks (on start, when it is shown again, when the network is back); the worker answers
  // with a replace message when the page is not the server's current one or shows the saved copy.
  self.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || data.source !== SOURCE || data.type !== 'hello' || !event.source) return;
    const check = startCheck();
    event.waitUntil((async () => {
      const shell = await check.shell;
      if (shell) {
        const newer = typeof data.build === 'string' && data.build !== shell.manifest.build;
        if (newer || data.fromSaved) {
          event.source.postMessage({ source: SOURCE, type: 'replace', reason: newer ? 'new-version' : 'late-answer', build: shell.manifest.build });
        }
      }
      await check.done;
    })());
  });

  getVersions();
})();
