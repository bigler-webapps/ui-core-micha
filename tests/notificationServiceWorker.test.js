import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

const workerSource = readFileSync(new URL('../src/notifications/serviceWorker/sw.js', import.meta.url), 'utf8');

function loadWorker({ windows = [], fetchImpl = vi.fn() } = {}) {
  const listeners = {};
  const self = { location: { origin: 'https://app.example' }, registration: { showNotification: vi.fn().mockResolvedValue(undefined) }, addEventListener: (type, listener) => { listeners[type] = listener; } };
  const clients = { matchAll: vi.fn().mockResolvedValue(windows), openWindow: vi.fn().mockResolvedValue(undefined) };
  new Function('self', 'clients', 'fetch', workerSource)(self, clients, fetchImpl);
  const dispatch = async (type, event) => { let waited; listeners[type]({ ...event, waitUntil: (promise) => { waited = promise; } }); if (waited) await waited; };
  return { self, clients, dispatch, fetchImpl };
}

const response = (status, json, redirected = false) => ({ status, redirected, json: vi.fn().mockResolvedValue(json) });

describe('canonical notification service worker', () => {
  it('keeps legacy payloads usable and forwards valid optional display fields and localized actions', async () => {
    const { self, dispatch } = loadWorker();
    await dispatch('push', { data: { json: () => ({ title: 'Aufgabe', body: 'Lea', url: '/tasks/1' }) } });
    expect(self.registration.showNotification).toHaveBeenLastCalledWith('Aufgabe', { body: 'Lea', data: { url: 'https://app.example/tasks/1', openUrl: 'https://app.example/tasks/1', doneToken: undefined } });
    await dispatch('push', { data: { json: () => ({ title: 'Aufgabe', body: 'Lea', url: '/tasks/1', icon: '/icon.png', badge: '/badge.png', tag: 'task-1', renotify: true, done_token: 'action-token', actions: [{ action: 'open', title: 'Öffnen', url: '/tasks/1?mode=detail' }, { action: 'done', title: 'Erledigt' }, { action: 'delete', title: 'Löschen' }] }) } });
    expect(self.registration.showNotification).toHaveBeenLastCalledWith('Aufgabe', expect.objectContaining({ icon: '/icon.png', badge: '/badge.png', tag: 'task-1', renotify: true, actions: [{ action: 'open', title: 'Öffnen' }, { action: 'done', title: 'Erledigt' }] }));
    const shown = self.registration.showNotification.mock.lastCall[1];
    expect(shown.data).toEqual({
      url: 'https://app.example/tasks/1',
      openUrl: 'https://app.example/tasks/1?mode=detail',
      doneToken: 'action-token',
    });
  });

  it('omits invalid options, requires a tag for renotify and falls back to a basic notification when optional options fail', async () => {
    const { self, dispatch } = loadWorker();
    self.registration.showNotification.mockRejectedValueOnce(new TypeError('unsupported actions'));
    await dispatch('push', { data: { json: () => ({ title: '', body: 7, icon: 4, badge: {}, renotify: true, tag: '', done_token: '', actions: [{ action: 'done', title: 'Erledigt' }, { action: 'other', title: 'Other' }] }) } });
    expect(self.registration.showNotification).toHaveBeenCalledTimes(2);
    const firstOptions = self.registration.showNotification.mock.calls[0][1];
    expect(firstOptions).not.toHaveProperty('icon');
    expect(firstOptions).not.toHaveProperty('badge');
    expect(firstOptions).not.toHaveProperty('tag');
    expect(firstOptions).not.toHaveProperty('renotify');
    expect(firstOptions).not.toHaveProperty('actions');
    expect(self.registration.showNotification).toHaveBeenLastCalledWith('Notification', { body: '', data: { url: 'https://app.example/', openUrl: 'https://app.example/', doneToken: undefined } });
  });

  it('retries with only base options when the browser rejects valid optional options', async () => {
    const { self, dispatch } = loadWorker();
    self.registration.showNotification.mockRejectedValueOnce(new TypeError('unsupported actions'));
    await dispatch('push', { data: { json: () => ({
      title: 'Aufgabe',
      body: 'Lea',
      url: '/tasks/1',
      icon: '/icon.png',
      tag: 'task-1',
      renotify: true,
      done_token: 'action-token',
      actions: [{ action: 'done', title: 'Erledigt' }],
    }) } });
    expect(self.registration.showNotification).toHaveBeenCalledTimes(2);
    const firstOptions = self.registration.showNotification.mock.calls[0][1];
    expect(firstOptions.actions).toEqual([{ action: 'done', title: 'Erledigt' }]);
    expect(firstOptions.icon).toBe('/icon.png');
    const retryOptions = self.registration.showNotification.mock.calls[1][1];
    expect(retryOptions).not.toHaveProperty('actions');
    expect(retryOptions).not.toHaveProperty('icon');
    expect(retryOptions).not.toHaveProperty('tag');
    expect(retryOptions).not.toHaveProperty('renotify');
    expect(retryOptions.body).toBe('Lea');
  });

  it('opens normal and open-action targets safely, preserving a leading double slash in an absolute same-origin URL', async () => {
    const focused = { url: 'https://app.example/current', navigate: vi.fn().mockResolvedValue(undefined), focus: vi.fn().mockResolvedValue(undefined) };
    const { clients, dispatch } = loadWorker({ windows: [focused] });
    const close = vi.fn();
    await dispatch('notificationclick', { notification: { close, data: { url: 'https://app.example//tasks/1', openUrl: 'https://elsewhere.example/nope' } } });
    expect(focused.navigate).toHaveBeenCalledWith('https://app.example//tasks/1');
    expect(focused.focus).toHaveBeenCalled();
    await dispatch('notificationclick', { action: 'open', notification: { close, data: { url: '/fallback', openUrl: 'https://elsewhere.example/nope' } } });
    expect(focused.navigate).toHaveBeenLastCalledWith('https://app.example/fallback');
    expect(clients.openWindow).not.toHaveBeenCalled();
    await dispatch('notificationclick', { action: 'open', notification: { close, data: { url: '/fallback', openUrl: 'https://app.example/override?x=1' } } });
    expect(focused.navigate).toHaveBeenLastCalledWith('https://app.example/override?x=1');
  });

  it('uses a new window when none exists and ignores unknown actions without closing or mutating', async () => {
    const fetchImpl = vi.fn(); const { clients, dispatch } = loadWorker({ fetchImpl }); const close = vi.fn();
    await dispatch('notificationclick', { notification: { close, data: { url: '/tasks/1' } } });
    expect(clients.openWindow).toHaveBeenCalledWith('https://app.example/tasks/1');
    await dispatch('notificationclick', { action: 'delete', notification: { close, data: { doneToken: 'token' } } });
    expect(close).toHaveBeenCalledTimes(1); expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('uses fixed same-origin CSRF and completion requests, closes only after a confirmed 204, and never opens a window', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(response(200, { csrf_token: 'masked-csrf' })).mockResolvedValueOnce(response(204));
    const { clients, dispatch } = loadWorker({ fetchImpl }); const close = vi.fn();
    await dispatch('notificationclick', { action: 'done', notification: { close, data: { doneToken: 'action-token', openUrl: 'https://evil.example/' } } });
    expect(fetchImpl).toHaveBeenNthCalledWith(1, '/api/notifications/push/csrf/', { method: 'GET', mode: 'same-origin', credentials: 'same-origin', redirect: 'error', cache: 'no-store' });
    expect(fetchImpl).toHaveBeenNthCalledWith(2, '/api/notifications/push/done/', expect.objectContaining({ method: 'POST', mode: 'same-origin', credentials: 'same-origin', redirect: 'error', cache: 'no-store', referrerPolicy: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRFToken': 'masked-csrf' }, body: JSON.stringify({ token: 'action-token' }) }));
    expect(close).toHaveBeenCalledOnce(); expect(clients.openWindow).not.toHaveBeenCalled();
  });

  it('fetches a fresh CSRF token for every done click', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(response(200, { csrf_token: 'csrf-one' }))
      .mockResolvedValueOnce(response(204))
      .mockResolvedValueOnce(response(200, { csrf_token: 'csrf-two' }))
      .mockResolvedValueOnce(response(204));
    const { dispatch } = loadWorker({ fetchImpl });
    await dispatch('notificationclick', { action: 'done', notification: { close: vi.fn(), data: { doneToken: 'token-one' } } });
    await dispatch('notificationclick', { action: 'done', notification: { close: vi.fn(), data: { doneToken: 'token-two' } } });
    expect(fetchImpl).toHaveBeenCalledTimes(4);
    expect(fetchImpl.mock.calls[1][1].headers['X-CSRFToken']).toBe('csrf-one');
    expect(fetchImpl.mock.calls[3][1].headers['X-CSRFToken']).toBe('csrf-two');
    expect(fetchImpl.mock.calls[3][1].body).toBe(JSON.stringify({ token: 'token-two' }));
  });

  it.each([['denied bootstrap', [response(403, {})]], ['redirected bootstrap', [response(200, { csrf_token: 'masked' }, true)]], ['malformed bootstrap', [response(200, {})]], ['network failure', [new Error('offline')]], ['rejected completion', [response(200, { csrf_token: 'masked' }), response(400, {})]]])('does not post success after %s', async (_name, results) => {
    const fetchImpl = vi.fn(); results.forEach((result) => (result instanceof Error ? fetchImpl.mockRejectedValueOnce(result) : fetchImpl.mockResolvedValueOnce(result)));
    const { clients, dispatch } = loadWorker({ fetchImpl }); const close = vi.fn();
    await dispatch('notificationclick', { action: 'done', notification: { close, data: { doneToken: 'action-token' } } });
    expect(close).not.toHaveBeenCalled(); expect(clients.openWindow).not.toHaveBeenCalled(); if (results.length === 1) expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('deduplicates concurrent done clicks and does not offer done without a token', async () => {
    let resolveCsrf; const fetchImpl = vi.fn().mockImplementation(() => new Promise((resolve) => { resolveCsrf = resolve; }));
    const { self, dispatch } = loadWorker({ fetchImpl });
    await dispatch('push', { data: { json: () => ({ actions: [{ action: 'done', title: 'Erledigt' }] }) } });
    expect(self.registration.showNotification.mock.calls[0][1].actions).toBeUndefined();
    const notification = { close: vi.fn(), data: { doneToken: 'action-token' } };
    const first = dispatch('notificationclick', { action: 'done', notification }); const second = dispatch('notificationclick', { action: 'done', notification });
    await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalledOnce()); resolveCsrf(response(200, { csrf_token: 'masked' })); fetchImpl.mockResolvedValueOnce(response(204));
    await Promise.all([first, second]); expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('is included in the build input and package side-effect declaration', () => {
    const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')); const buildConfig = readFileSync(new URL('../tsconfig.build.json', import.meta.url), 'utf8');
    expect(packageJson.files).toContain('dist');
    expect(packageJson.scripts.build).toBe('tsc -p tsconfig.build.json');
    expect(buildConfig).toContain('"include": ["src"]');
    expect(buildConfig).toContain('"allowJs": true');
    expect(packageJson.sideEffects).toContain('./src/notifications/serviceWorker/sw.js');
    expect(packageJson.sideEffects).toContain('./dist/notifications/serviceWorker/sw.js');
  });
});
