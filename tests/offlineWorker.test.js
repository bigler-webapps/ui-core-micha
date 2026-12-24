// @vitest-environment jsdom
// F01 to F04 and F11: the three worker files and the page side that replaces an old page.
import { existsSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { deferred, installBrowserFakes, loadWindow, realWait, removeBrowserFakes } from './offlineTestKit';
import { offlineManifestPlugin } from '../src/offline/shell/vitePlugin';
import { enableOfflineShell } from '../src/offline/shell';

const ORIGIN = 'https://app.example';
const FILES = ['sw.js', 'sw-offline.js', 'sw-offline-off.js'];
// Vitest runs from the package root; a `new URL(..., import.meta.url)` is rewritten to an asset address under jsdom.
const readWorker = (directory, name) => readFileSync(`${process.cwd()}/${directory}/notifications/serviceWorker/${name}`, 'utf8');
const SOURCES = Object.fromEntries(FILES.map((name) => [name, readWorker('src', name)]));
const MARKER = 'ucm-offline-off';
const APP = (build) => `ucm-offline-app-${build}`;
const HTML = { 'Content-Type': 'text/html; charset=utf-8' };

let fakes;
async function until(check) {
  for (let i = 0; i < 400; i += 1) { if (await check()) return; await realWait(5); }
  throw new Error('condition not reached');
}
const manifestPage = ({ build, parts, body, notOwn = ['/admin/', '/media/'] }) => `<!doctype html><html><head><script id="ucm-offline-manifest" type="application/json">${JSON.stringify({ v: 1, build, parts, notOwn })}</script></head><body>${body}</body></html>`;
const asset = (body, type = 'text/javascript') => new Response(body, { headers: { 'Content-Type': type } });

function createServer(build = 'b1') {
  const server = {
    build, parts: { [`/static/app-${build}.js`]: `js-${build}`, '/static/app.css': 'css' }, pageBody: `page ${build}`, pageStatus: 200,
    down: false, pageGate: null, overrides: new Map(), calls: [],
    setVersion(next, parts, pageBody = `page ${next}`) { Object.assign(server, { build: next, parts, pageBody }); },
    page(personal) { return manifestPage({ build: server.build, parts: Object.keys(server.parts), body: personal ? `${server.pageBody} for Ada` : server.pageBody }); },
    async fetch(input, init = {}) {
      const kind = typeof input === 'string' ? 'worker' : 'page';
      const path = new URL(typeof input === 'string' ? input : input.url, ORIGIN).pathname;
      server.calls.push({ kind, path, init });
      if (server.down) throw new TypeError('Failed to fetch');
      if (kind === 'page' && server.pageGate) await server.pageGate.promise;
      const special = server.overrides.get(path);
      if (special) { const out = await special(); if (out instanceof Error) throw out; return out; }
      if (server.parts[path] !== undefined) return asset(server.parts[path], path.endsWith('.css') ? 'text/css' : 'text/javascript');
      if (path.startsWith('/api/')) return asset('{"ok":true}', 'application/json');
      if (path.startsWith('/static/') || path.startsWith('/media/')) return new Response('missing', { status: 404 });
      if (kind === 'page' && server.pageStatus !== 200) return new Response('refused', { status: server.pageStatus, headers: HTML });
      return new Response(server.page(init.credentials !== 'omit'), { headers: HTML });
    },
  };
  return server;
}

function loadWorker(file, { server = createServer(), fetchImpl, workerCaches = fakes.caches, registration, windows = [], source = SOURCES[file] } = {}) {
  const listeners = {};
  const self = {
    location: { origin: ORIGIN },
    registration: registration || { showNotification: vi.fn().mockResolvedValue(undefined), unregister: vi.fn(), pushManager: { getSubscription: vi.fn(), subscribe: vi.fn() } },
    skipWaiting: vi.fn().mockResolvedValue(undefined),
    addEventListener: (type, listener) => { listeners[type] = listener; },
  };
  const clients = { matchAll: vi.fn(async () => windows), claim: vi.fn().mockResolvedValue(undefined), openWindow: vi.fn().mockResolvedValue(undefined) };
  new Function('self', 'clients', 'fetch', 'caches', 'indexedDB', source)(self, clients, fetchImpl || server.fetch, workerCaches, fakes.idb);
  const dispatch = async (type, event = {}) => {
    const waits = [];
    listeners[type]?.({ ...event, waitUntil: (promise) => waits.push(promise) });
    await Promise.all(waits);
  };
  return { self, clients, listeners, dispatch, server };
}
const client = () => ({ url: `${ORIGIN}/`, messages: [], postMessage(message) { this.messages.push(message); } });
const replaces = (c) => c.messages.filter((message) => message.type === 'replace');

function fetchEvent(worker, path, { mode = 'navigate', method = 'GET', origin = ORIGIN, headers = {} } = {}) {
  const request = { url: `${origin}${path}`, method, mode, cache: 'default', headers: { get: (name) => headers[name.toLowerCase()] ?? null } };
  const event = { request, handled: false, answer: undefined, waits: [] };
  event.respondWith = (promise) => { event.handled = true; event.answer = Promise.resolve(promise); };
  event.waitUntil = (promise) => { event.waits.push(promise); };
  worker.listeners.fetch(event);
  event.settled = () => Promise.all(event.waits);
  return event;
}
async function visit(worker, path, options) {
  const event = fetchEvent(worker, path, options);
  if (!event.handled) return { handled: false };
  const outcome = await event.answer.then((response) => ({ response }), (error) => ({ error }));
  await event.settled();
  return { handled: true, ...outcome, text: outcome.response ? await outcome.response.text() : undefined };
}
async function start(file, options) {
  const worker = loadWorker(file, options);
  await worker.dispatch('install');
  await worker.dispatch('activate');
  return worker;
}
const minutesLater = (n = 1) => vi.advanceTimersByTime(n * 60_000);
const cached = async (name) => [...(await fakes.caches.open(name)).entries.keys()].map((url) => new URL(url).pathname);
const allCachedText = async () => {
  const texts = [];
  for (const name of await fakes.caches.keys()) for (const entry of (await fakes.caches.open(name)).entries.values()) texts.push(Buffer.from(entry.body).toString('utf8'));
  return texts.join('\n');
};

beforeEach(() => {
  fakes = installBrowserFakes();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(new Date('2026-03-05T10:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
  removeBrowserFakes();
  vi.restoreAllMocks();
});

describe('F01 the file of the worker for push messages stays as it is', () => {
  const normal = (text) => text.replace(/\r\n/g, '\n');
  const pushPart = (text) => normal(text).slice(normal(text).indexOf('const PUSH_CSRF_URL')).trimEnd();

  it('has no offline code at all and only the push listeners', async () => {
    expect(SOURCES['sw.js']).not.toMatch(/ucm-offline|caches|indexedDB|skipWaiting|clients\.claim|addEventListener\('(fetch|install|activate|message)'/);
    expect(Object.keys(loadWorker('sw.js').listeners).sort()).toEqual(['notificationclick', 'push']);
  });

  it('is the push part of both other files, word for word', () => {
    expect(normal(SOURCES['sw-offline.js'])).toContain(pushPart(SOURCES['sw.js']));
    expect(normal(SOURCES['sw-offline-off.js'])).toContain(pushPart(SOURCES['sw.js']));
  });

  // An app copies the built files. The build reprints them and adds the strict directive, so they run in strict mode.
  it.each(FILES)('is in the built package as a script that runs in strict mode with the same listeners: %s', async (name) => {
    expect(existsSync(`${process.cwd()}/dist/notifications/serviceWorker/${name}`)).toBe(true);
    const source = readWorker('dist', name);
    expect(source.startsWith('"use strict";')).toBe(true);
    const worker = loadWorker(name, { source });
    expect(Object.keys(worker.listeners).sort()).toEqual(Object.keys(loadWorker(name).listeners).sort());
    await worker.dispatch('install');
    await worker.dispatch('activate');
  });

  it('registers, saves and shows nothing when the entry is only imported', async () => {
    const register = vi.fn().mockResolvedValue({});
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: Object.assign(new EventTarget(), { register }) });
    try {
      await import('../src/entries/offline');
      expect(register).not.toHaveBeenCalled();
      expect(fakes.idb.calls).toEqual([]);
      expect(fakes.caches.log).toEqual([]);
      expect(localStorage.length).toBe(0);
      expect(document.body.innerHTML).toBe('');
    } finally {
      delete navigator.serviceWorker;
    }
  });
});

describe('F02 opening', () => {
  it('saves a whole version after the first visit, with the completion entry as the very last one', async () => {
    const worker = await start('sw-offline.js');
    const first = await visit(worker, '/');
    expect(first.text).toBe(worker.server.page(true));
    expect(fakes.caches.dump()).toEqual({ [APP('b1')]: ['/__ucm-offline__/complete', '/__ucm-offline__/shell', '/static/app-b1.js', '/static/app.css'] });
    expect((await cached(APP('b1'))).at(-1)).toBe('/__ucm-offline__/complete');
  });

  it('opens without a network from the home screen and from each of its own addresses, and serves its files', async () => {
    const worker = await start('sw-offline.js');
    await visit(worker, '/');
    worker.server.down = true;
    for (const path of ['/', '/tasks/5', '/settings/profile?tab=2']) {
      const opened = await visit(worker, path);
      expect(opened.response.status).toBe(200);
      expect(opened.text).toContain('page b1');
      expect(opened.text).toContain('<meta name="ucm-offline-saved" content="1">');
    }
    expect((await visit(worker, '/static/app-b1.js', { mode: 'no-cors' })).text).toBe('js-b1');
    expect((await visit(worker, '/static/app.css', { mode: 'no-cors' })).text).toBe('css');
  });

  it('serves the saved page with the security headers of the answer it came from, and only Cache-Control replaced', async () => {
    const worker = await start('sw-offline.js');
    worker.server.overrides.set('/', async () => new Response(worker.server.page(true), {
      headers: {
        ...HTML,
        'Content-Security-Policy': "default-src 'self'",
        'X-Frame-Options': 'DENY',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Permissions-Policy': 'camera=()',
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cache-Control': 'max-age=600',
        'Content-Length': '5',
        'Content-Encoding': 'identity',
        'Set-Cookie': 'sessionid=secret; HttpOnly',
      },
    }));
    await visit(worker, '/');
    worker.server.down = true;
    const { response } = await visit(worker, '/tasks/5');
    const header = (name) => response.headers.get(name);
    expect(header('content-security-policy')).toBe("default-src 'self'");
    expect(header('x-frame-options')).toBe('DENY');
    expect(header('x-content-type-options')).toBe('nosniff');
    expect(header('referrer-policy')).toBe('no-referrer');
    expect(header('permissions-policy')).toBe('camera=()');
    expect(header('cross-origin-opener-policy')).toBe('same-origin');
    expect(header('cache-control')).toBe('no-store');
    expect(header('content-type')).toContain('text/html');
    for (const dropped of ['content-length', 'content-encoding', 'transfer-encoding', 'set-cookie']) expect(header(dropped)).toBeNull();
    const savedEntry = (await fakes.caches.open(APP('b1'))).entries.get(`${ORIGIN}/__ucm-offline__/shell`);
    const savedNames = savedEntry.headers.map(([name]) => name.toLowerCase());
    expect(savedNames).toContain('content-security-policy');
    expect(savedNames).not.toEqual(expect.arrayContaining(['set-cookie']));
    expect(savedNames).not.toContain('content-length');
  });

  it('stores the saved page as UTF-8 whatever charset the server named', async () => {
    const worker = await start('sw-offline.js');
    worker.server.overrides.set('/', async () => new Response(worker.server.page(true), { headers: { 'Content-Type': 'text/html; charset=iso-8859-1' } }));
    await visit(worker, '/');
    const savedEntry = (await fakes.caches.open(APP('b1'))).entries.get(`${ORIGIN}/__ucm-offline__/shell`);
    const types = savedEntry.headers.filter(([name]) => name.toLowerCase() === 'content-type').map(([, value]) => value);
    expect(types).toEqual(['text/html; charset=utf-8']);
  });

  it('sends no replace when the network fails after the saved page was answered', async () => {
    const window1 = client();
    const worker = await start('sw-offline.js', { windows: [window1] });
    await visit(worker, '/');
    window1.messages.length = 0;
    minutesLater();
    worker.server.overrides.set('/tasks/5', async () => new TypeError('Failed to fetch'));
    worker.server.pageGate = deferred();
    const event = fetchEvent(worker, '/tasks/5');
    await vi.advanceTimersByTimeAsync(5000);
    expect(await (await event.answer).text()).toContain('<meta name="ucm-offline-saved" content="1">');
    worker.server.pageGate.resolve();
    await event.settled();
    expect(replaces(window1)).toEqual([]);
  });

  it('shows the current page, not the saved one, as soon as the network answers', async () => {
    const worker = await start('sw-offline.js');
    await visit(worker, '/');
    worker.server.pageBody = 'page b1 changed';
    const opened = await visit(worker, '/tasks/5');
    expect(opened.text).toContain('page b1 changed');
    expect(opened.text).not.toContain('ucm-offline-saved');
  });

  it('opens the saved page after five seconds without an answer, and tells the window when the answer comes', async () => {
    const window1 = client();
    const worker = await start('sw-offline.js', { windows: [window1] });
    await visit(worker, '/');
    window1.messages.length = 0;
    minutesLater();
    worker.server.pageGate = deferred();
    const event = fetchEvent(worker, '/tasks/5');
    let opened = false;
    event.answer.then(() => { opened = true; });
    await vi.advanceTimersByTimeAsync(4999);
    expect(opened).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const shown = await event.answer;
    expect(await shown.text()).toContain('<meta name="ucm-offline-saved" content="1">');
    expect(replaces(window1)).toEqual([]);

    worker.server.pageGate.resolve();
    await event.settled();
    expect(replaces(window1)).toContainEqual({ source: 'ucm-offline', type: 'replace', reason: 'late-answer' });
  });

  it('takes the answer of the network when it comes before the five seconds are over', async () => {
    const worker = await start('sw-offline.js');
    await visit(worker, '/');
    minutesLater();
    worker.server.pageGate = deferred();
    const event = fetchEvent(worker, '/tasks/5');
    await vi.advanceTimersByTimeAsync(3000);
    worker.server.pageGate.resolve();
    expect(await (await event.answer).text()).not.toContain('ucm-offline-saved');
    await event.settled();
  });

  it.each([[403, 'a bot check'], [401, 'a proxy page'], [500, 'a server error'], [503, 'maintenance']])('passes on a refusal of the server (%i, %s) and never opens the saved page for it', async (status) => {
    const worker = await start('sw-offline.js');
    await visit(worker, '/');
    const before = fakes.caches.dump();
    worker.server.pageStatus = status;
    minutesLater();
    const refused = await visit(worker, '/tasks/5');
    expect(refused.response.status).toBe(status);
    expect(refused.text).toBe('refused');
    expect(fakes.caches.dump()).toEqual(before);
  });

  it('works without Cache Storage: the app is served by the network as without this part', async () => {
    const worker = await start('sw-offline.js', { workerCaches: null });
    const opened = await visit(worker, '/');
    expect(opened.text).toContain('page b1');
  });
});

describe('F03 a new version', () => {
  async function savedB1() {
    const window1 = client();
    const window2 = client();
    const worker = await start('sw-offline.js', { windows: [window1, window2] });
    await visit(worker, '/');
    // The first visit announces the build the windows already run.
    window1.messages.length = 0;
    window2.messages.length = 0;
    minutesLater();
    return { worker, window1, window2, server: worker.server };
  }
  const nextVersion = (server, build = 'b2') => server.setVersion(build, { [`/static/app-${build}.js`]: `js-${build}`, '/static/app.css': 'css' });
  const fails = {
    'a network error': () => new TypeError('Failed to fetch'),
    'a server error': () => new Response('error', { status: 500 }),
    'a missing file': () => new Response('missing', { status: 404 }),
    'a partial answer': () => new Response('part', { status: 206 }),
    'a page in place of the script': () => new Response('<!doctype html><html>sign in</html>', { status: 200, headers: HTML }),
  };

  it('takes a new version when all of its parts are there, tells every window, and keeps the former one one more round', async () => {
    const { worker, window1, window2, server } = await savedB1();
    nextVersion(server);
    await visit(worker, '/');
    expect(Object.keys(fakes.caches.dump()).sort()).toEqual([APP('b1'), APP('b2')]);
    for (const open of [window1, window2]) expect(replaces(open)).toEqual([{ source: 'ucm-offline', type: 'replace', reason: 'new-version', build: 'b2' }]);

    server.down = true;
    expect((await visit(worker, '/tasks/1')).text).toContain('page b2');
    expect((await visit(worker, '/static/app-b2.js', { mode: 'no-cors' })).text).toBe('js-b2');
    expect((await visit(worker, '/static/app-b1.js', { mode: 'no-cors' })).text).toBe('js-b1');
    server.down = false;

    minutesLater();
    nextVersion(server, 'b3');
    await visit(await start('sw-offline.js', { server, windows: [window1] }), '/');
    expect(Object.keys(fakes.caches.dump()).sort()).toEqual([APP('b2'), APP('b3')]);
  });

  it.each(Object.entries(fails))('keeps the former version whole when a part ends in %s', async (_label, failure) => {
    const { worker, window1, server } = await savedB1();
    nextVersion(server);
    server.overrides.set('/static/app-b2.js', failure);
    const live = await visit(worker, '/');
    expect(live.text).toContain('page b2');
    expect(Object.keys(fakes.caches.dump())).toEqual([APP('b1')]);
    expect(await allCachedText()).not.toContain('sign in');
    expect(replaces(window1)).toHaveLength(1);

    server.down = true;
    expect((await visit(worker, '/tasks/1')).text).toContain('page b1');
    expect((await visit(worker, '/static/app-b1.js', { mode: 'no-cors' })).text).toBe('js-b1');
    expect((await visit(worker, '/static/app-b2.js', { mode: 'no-cors' })).response).toBeUndefined();
  });

  it('saves no version when a part was answered after a redirect', async () => {
    const worker = await start('sw-offline.js');
    worker.server.overrides.set('/static/app-b1.js', () => {
      const response = asset('js-b1');
      Object.defineProperty(response, 'redirected', { value: true });
      return response;
    });
    await visit(worker, '/');
    expect(fakes.caches.dump()).toEqual({});
  });

  it('tries a failed version again later', async () => {
    const { worker, server } = await savedB1();
    nextVersion(server);
    server.overrides.set('/static/app-b2.js', fails['a server error']);
    await visit(worker, '/');
    server.overrides.clear();
    minutesLater(6);
    await visit(worker, '/');
    expect(Object.keys(fakes.caches.dump()).sort()).toEqual([APP('b1'), APP('b2')]);
  });

  it('never serves a half-saved version: while it is being saved and after a stop in the middle', async () => {
    const worker = await start('sw-offline.js');
    const gate = deferred();
    worker.server.overrides.set('/static/app.css', () => gate.promise.then(() => asset('css', 'text/css')));
    const first = fetchEvent(worker, '/');
    await first.answer;
    await until(async () => (await cached(APP('b1'))).includes('/static/app-b1.js'));
    expect(await cached(APP('b1'))).not.toContain('/__ucm-offline__/complete');

    worker.server.down = true;
    const other = loadWorker('sw-offline.js', { server: worker.server });
    expect((await visit(other, '/tasks/1')).response).toBeUndefined();
    gate.resolve();
    await first.settled();
    expect(await cached(APP('b1'))).toContain('/__ucm-offline__/complete');
    expect((await visit(loadWorker('sw-offline.js', { server: worker.server }), '/tasks/1')).text).toContain('page b1');
  });

  it('never serves a version that was cut off, and removes it when the worker starts again', async () => {
    const { server } = await savedB1();
    await fakes.caches.seed(APP('b2'), '/static/app-b2.js', 'js-b2');
    await fakes.caches.seed(APP('b2'), '/__ucm-offline__/shell', manifestPage({ build: 'b2', parts: ['/static/app-b2.js'], body: 'page b2' }));
    server.down = true;
    const restarted = loadWorker('sw-offline.js', { server });
    expect((await visit(restarted, '/tasks/1')).text).toContain('page b1');
    expect((await visit(restarted, '/static/app-b2.js', { mode: 'no-cors' })).response).toBeUndefined();
    await restarted.dispatch('activate');
    expect(Object.keys(fakes.caches.dump())).toEqual([APP('b1')]);
  });

  it('is told by a window on an old version, and not by a window on the current one', async () => {
    const { worker, server } = await savedB1();
    nextVersion(server);
    await visit(worker, '/');
    const old = client();
    const current = client();
    const late = client();
    const run = (source, data) => worker.dispatch('message', { source, data: { source: 'ucm-offline', type: 'hello', ...data } });
    await run(old, { build: 'b1', fromSaved: false });
    await run(current, { build: 'b2', fromSaved: false });
    await run(late, { build: 'b2', fromSaved: true });
    expect(replaces(old)).toEqual([{ source: 'ucm-offline', type: 'replace', reason: 'new-version', build: 'b2' }]);
    expect(replaces(current)).toEqual([]);
    expect(replaces(late)).toEqual([{ source: 'ucm-offline', type: 'replace', reason: 'late-answer', build: 'b2' }]);
    await worker.dispatch('message', { source: old, data: { source: 'someone-else', type: 'hello', build: 'b1' } });
    expect(replaces(old)).toHaveLength(1);
  });

  it('does not answer a window when the server cannot be reached', async () => {
    const { worker, server } = await savedB1();
    server.down = true;
    const open = client();
    await worker.dispatch('message', { source: open, data: { source: 'ucm-offline', type: 'hello', build: 'b0', fromSaved: true } });
    expect(open.messages).toEqual([]);
  });

  it('goes back to a saved version when the server does', async () => {
    const { worker, server } = await savedB1();
    nextVersion(server);
    await visit(worker, '/');
    minutesLater();
    server.setVersion('b1', { '/static/app-b1.js': 'js-b1', '/static/app.css': 'css' });
    await visit(worker, '/');
    server.down = true;
    expect((await visit(worker, '/tasks/1')).text).toContain('page b1');
  });

  it('never saves an answer of the API, a file of a person, an unnamed file or a page with personal content', async () => {
    const window1 = client();
    const worker = await start('sw-offline.js', { windows: [window1] });
    const { server } = worker;
    server.overrides.set('/media/photo.jpg', () => asset('person', 'image/jpeg'));
    server.overrides.set('/static/other.js', () => asset('not named'));
    await visit(worker, '/');
    minutesLater();

    expect((await visit(worker, '/api/items/', { mode: 'cors' })).handled).toBe(false);
    expect((await visit(worker, '/api/export/')).handled).toBe(false);
    expect((await visit(worker, '/tasks/', { method: 'POST', mode: 'cors' })).handled).toBe(false);
    expect((await visit(worker, '/static/app.css', { mode: 'cors', headers: { range: 'bytes=0-1' } })).handled).toBe(false);
    expect((await visit(worker, '/x.js', { mode: 'cors', origin: 'https://cdn.example' })).handled).toBe(false);
    await visit(worker, '/media/photo.jpg', { mode: 'no-cors' });
    await visit(worker, '/profile');
    await visit(worker, '/static/other.js', { mode: 'no-cors' });

    const saved = Object.values(fakes.caches.dump()).flat();
    expect(saved.filter((path) => !path.startsWith('/__ucm-offline__/') && !['/static/app-b1.js', '/static/app.css'].includes(path))).toEqual([]);
    expect(await allCachedText()).not.toContain('for Ada');
    expect(server.calls.filter((call) => call.kind === 'worker').every((call) => call.init.credentials === 'omit')).toBe(true);

    server.down = true;
    for (const path of ['/media/photo.jpg', '/admin/', '/media/doc.pdf']) expect((await visit(worker, path, { mode: path === '/media/photo.jpg' ? 'no-cors' : 'navigate' })).response).toBeUndefined();
    expect((await visit(worker, '/static/other.js', { mode: 'no-cors' })).response).toBeUndefined();
  });

  it.each([
    ['a part below /api/', ['/static/app-b1.js', '/api/items/']],
    ['a part without a leading slash', ['static/app-b1.js']],
    ['a part of another address', ['//evil.example/x.js']],
    ['a part with a query', ['/static/app-b1.js?v=2']],
    ['no parts', []],
  ])('saves nothing when the page names %s', async (_label, parts) => {
    const worker = await start('sw-offline.js');
    worker.server.page = () => manifestPage({ build: 'b9', parts, body: 'page' });
    await visit(worker, '/');
    expect(fakes.caches.dump()).toEqual({});
  });

  it('saves nothing without the block of the app naming its parts', async () => {
    const worker = await start('sw-offline.js');
    worker.server.page = () => '<!doctype html><html><head></head><body>page</body></html>';
    await visit(worker, '/');
    expect(fakes.caches.dump()).toEqual({});
  });

  describe('the build helper refuses what the worker would silently ignore', () => {
    const run = (options) => {
      const plugin = offlineManifestPlugin({ base: '/static/', ...options });
      plugin.buildStart();
      return () => plugin.transformIndexHtml.handler('<html><head></head></html>', { bundle: { 'assets/a.js': {} } });
    };
    const many = (count) => Array.from({ length: count }, (_, index) => `/static/p${index}.js`);

    it.each([
      ['more than 5000 parts', { include: many(5000) }],
      ['a notOwn entry that is not a string', { notOwn: ['/admin/', 5] }],
      ['a notOwn entry that does not start with a slash', { notOwn: ['admin/'] }],
      ['the part /api', { include: ['/api'] }],
      ['a part below /api/', { include: ['/api/items/x.js'] }],
      ['a part below /__ucm-offline__/', { include: ['/__ucm-offline__/shell'] }],
    ])('throws for %s', (_label, options) => {
      expect(run(options)).toThrow(/ucm offline manifest/);
    });

    it('accepts exactly 5000 parts', () => {
      expect(run({ include: many(4999) })).not.toThrow();
    });
  });

  it('accepts what the build helper writes into the page and saves exactly the parts it names', async () => {
    const plugin = offlineManifestPlugin({ base: '/static/', include: ['/static/icon-1.png'] });
    plugin.buildStart();
    const bundle = { 'assets/index-A1.js': {}, 'assets/index-A1.css': {}, 'assets/index-A1.js.map': {}, 'index.html': {} };
    const { tags } = plugin.transformIndexHtml.handler('<html><head></head></html>', { bundle });
    const block = tags[0];
    expect(block.attrs).toEqual({ id: 'ucm-offline-manifest', type: 'application/json' });
    const worker = await start('sw-offline.js');
    worker.server.parts = { '/static/assets/index-A1.js': 'a', '/static/assets/index-A1.css': 'b', '/static/icon-1.png': 'c' };
    worker.server.page = () => `<html><head><script id="${block.attrs.id}" type="${block.attrs.type}">${block.children}</script></head><body>page</body></html>`;
    await visit(worker, '/');
    expect(fakes.caches.dump()[Object.keys(fakes.caches.dump())[0]]).toEqual(['/__ucm-offline__/complete', '/__ucm-offline__/shell', '/static/assets/index-A1.css', '/static/assets/index-A1.js', '/static/icon-1.png']);
    expect(() => offlineManifestPlugin().transformIndexHtml.handler('', { bundle })).toThrow(/absolute path/);
  });
});

describe('F11 switched off', () => {
  const push = { data: { json: () => ({ title: 'Aufgabe', body: 'Lea', url: '/tasks/1', done_token: 'tok', actions: [{ action: 'open', title: 'Öffnen' }, { action: 'done', title: 'Erledigt' }] }) } };
  const answer = (status, json) => ({ status, redirected: false, json: vi.fn().mockResolvedValue(json) });

  async function expectPushWorks(worker) {
    await worker.dispatch('push', push);
    expect(worker.self.registration.showNotification).toHaveBeenLastCalledWith('Aufgabe', expect.objectContaining({ body: 'Lea', actions: [{ action: 'open', title: 'Öffnen' }, { action: 'done', title: 'Erledigt' }] }));
    const close = vi.fn();
    await worker.dispatch('notificationclick', { notification: { close, data: { url: 'https://app.example/tasks/1' } } });
    expect(close).toHaveBeenCalled();
    expect(worker.clients.openWindow).toHaveBeenCalledWith('https://app.example/tasks/1');
  }

  it.each(FILES)('keeps push messages and their buttons in %s', async (file) => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(answer(200, { csrf_token: 'c' })).mockResolvedValueOnce(answer(204));
    const worker = await start(file, { fetchImpl });
    await expectPushWorks(worker);
    const close = vi.fn();
    await worker.dispatch('notificationclick', { action: 'done', notification: { close, data: { doneToken: 'tok' } } });
    expect(fetchImpl).toHaveBeenNthCalledWith(1, '/api/notifications/push/csrf/', expect.objectContaining({ credentials: 'same-origin' }));
    expect(fetchImpl).toHaveBeenNthCalledWith(2, '/api/notifications/push/done/', expect.objectContaining({ method: 'POST', body: JSON.stringify({ token: 'tok' }) }));
    expect(close).toHaveBeenCalled();
  });

  it('keeps the subscription across every change between the files: nothing unregisters or touches it', async () => {
    const registration = { showNotification: vi.fn().mockResolvedValue(undefined), unregister: vi.fn(), pushManager: { getSubscription: vi.fn(), subscribe: vi.fn(), permissionState: vi.fn() } };
    for (const file of ['sw.js', 'sw-offline.js', 'sw-offline-off.js', 'sw-offline.js', 'sw.js', 'sw-offline-off.js', 'sw.js']) {
      const worker = await start(file, { registration });
      await worker.dispatch('push', push);
      if (file !== 'sw.js') {
        expect(worker.self.skipWaiting).toHaveBeenCalled();
        expect(worker.clients.claim).toHaveBeenCalled();
      }
    }
    expect(registration.showNotification).toHaveBeenCalledTimes(7);
    expect(registration.unregister).not.toHaveBeenCalled();
    for (const method of Object.values(registration.pushManager)) expect(method).not.toHaveBeenCalled();
  });

  async function savedWithPage() {
    const worker = await start('sw-offline.js');
    await visit(worker, '/');
    await fakes.caches.seed('ucm-offline-leftover', '/x', 'x');
    await fakes.caches.seed('workbox-precache', '/y', 'y');
    const win = await loadWindow({ account: 'u1' });
    await win.saveContent('x', { a: 1 }, { files: { f: new Blob(['abc']) } });
    await win.enqueueAction({ thing: 't:1', url: '/api/t/1/' });
    fakes.caches.log.length = 0;
    return win;
  }

  it('removes every saved version and the database by itself, with the marker made first and never removed', async () => {
    const win = await savedWithPage();
    expect(fakes.idb.connectionCount()).toBe(1);
    const worker = await start('sw-offline-off.js');
    expect(fakes.caches.log[0]).toEqual(['open', MARKER]);
    expect(fakes.caches.log.filter(([op]) => op === 'delete').map(([, name]) => name)).not.toContain(MARKER);
    expect(Object.keys(fakes.caches.dump()).sort()).toEqual([MARKER, 'workbox-precache']);
    expect(await cached(MARKER)).toEqual([]);
    expect(fakes.idb.exists()).toBe(false);
    expect(worker.clients.claim).toHaveBeenCalled();

    expect(await win.saveContent('y', 1)).toMatchObject({ ok: false });
    expect(await win.enqueueAction({ thing: 't:2', url: '/api/t/2/' })).toMatchObject({ queued: false, reason: 'off' });
    expect(await win.getContent('x')).toBeNull();
    expect(fakes.idb.exists()).toBe(false);
  });

  it('removes everything also when no page is open at all', async () => {
    fakes.idb.seed({ meta: [{ key: 'dbId', value: 'd' }, { key: 'account', value: 'u1', since: 1 }], content: [{ name: 'x', account: 'u1', value: 1, fileKeys: [] }] });
    await fakes.caches.seed(APP('old'), '/static/a.js', 'a');
    await start('sw-offline-off.js');
    expect(fakes.idb.exists()).toBe(false);
    expect(Object.keys(fakes.caches.dump())).toEqual([MARKER]);
  });

  it('works without Cache Storage and without IndexedDB, and never unregisters itself', async () => {
    const worker = loadWorker('sw-offline-off.js', { workerCaches: null });
    await expect(worker.dispatch('activate')).resolves.toBeUndefined();
    expect(worker.self.registration.unregister).not.toHaveBeenCalled();
  });

  it('is not held up by a page that does not let go, and finishes when a page asks again', async () => {
    fakes.idb.seed({ meta: [{ key: 'dbId', value: 'd' }] });
    const stubborn = await fakes.idb.openStubborn();
    const worker = loadWorker('sw-offline-off.js');
    const activation = worker.dispatch('activate');
    await realWait(30);
    await vi.advanceTimersByTimeAsync(15000);
    await activation;
    expect(await fakes.caches.has(MARKER)).toBe(true);
    expect(fakes.idb.exists()).toBe(true);
    stubborn.close();
    await until(() => !fakes.idb.exists());

    fakes.idb.seed({ meta: [{ key: 'dbId', value: 'e' }] });
    await worker.dispatch('message', { data: { source: 'somebody-else' } });
    expect(fakes.idb.exists()).toBe(true);
    await worker.dispatch('message', { data: { source: 'ucm-offline', type: 'hello' } });
    expect(fakes.idb.exists()).toBe(false);
  });

  it('is undone by the offline file: it removes the marker, and the page saves again', async () => {
    const win = await loadWindow({ account: 'u1' });
    await start('sw-offline-off.js');
    expect(await win.saveContent('x', 1)).toMatchObject({ ok: false, reason: 'off' });
    await start('sw-offline.js');
    expect(await fakes.caches.has(MARKER)).toBe(false);
    expect(await win.saveContent('x', 1)).toMatchObject({ ok: true });
  });
});

describe('F03 the page side replaces an old page', () => {
  let container;
  let reload;
  const setBuild = (build) => {
    document.getElementById('ucm-offline-manifest')?.remove();
    if (!build) return;
    const block = document.createElement('script');
    block.id = 'ucm-offline-manifest';
    block.type = 'application/json';
    block.textContent = JSON.stringify({ v: 1, build, parts: ['/a.js'] });
    document.head.appendChild(block);
  };
  const tell = (data) => container.dispatchEvent(Object.assign(new Event('message'), { data }));
  const newVersion = (build) => tell({ source: 'ucm-offline', type: 'replace', reason: 'new-version', build });
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  const visibility = (state) => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });

  beforeEach(() => {
    vi.useRealTimers();
    reload = vi.fn();
    container = Object.assign(new EventTarget(), { register: vi.fn().mockResolvedValue({}), controller: { postMessage: vi.fn() }, startMessages: vi.fn() });
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: container });
    setBuild('b1');
    sessionStorage.clear();
    visibility('visible');
  });
  afterEach(() => {
    setBuild(null);
    document.querySelector('meta[name="ucm-offline-saved"]')?.remove();
    delete document.visibilityState;
    delete navigator.serviceWorker;
  });

  it('registers the worker at /sw.js for the whole app, never from a cached copy, and says hello', async () => {
    const stop = enableOfflineShell({ reload });
    await settle();
    expect(container.register).toHaveBeenCalledWith('/sw.js', { scope: '/', updateViaCache: 'none' });
    expect(container.controller.postMessage).toHaveBeenCalledWith({ source: 'ucm-offline', type: 'hello', build: 'b1', fromSaved: false });
    stop();
  });

  it('reloads once for a newer build, not for the same build, a foreign message or a repeated message', async () => {
    const stop = enableOfflineShell({ reload });
    newVersion('b1');
    tell({ source: 'other', type: 'replace', reason: 'new-version', build: 'b2' });
    expect(reload).not.toHaveBeenCalled();
    newVersion('b2');
    newVersion('b2');
    expect(reload).toHaveBeenCalledTimes(1);
    stop();
  });

  it('waits with a hidden page until it is shown again', () => {
    visibility('hidden');
    const stop = enableOfflineShell({ reload });
    newVersion('b2');
    expect(reload).not.toHaveBeenCalled();
    visibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(reload).toHaveBeenCalledTimes(1);
    stop();
  });

  it('tries a wrong target twice at most, so no reload loop can start, and starts afresh when the page arrived', () => {
    for (let load = 0; load < 4; load += 1) {
      const stop = enableOfflineShell({ reload });
      newVersion('b2');
      stop();
    }
    expect(reload).toHaveBeenCalledTimes(2);
    setBuild('b2');
    enableOfflineShell({ reload })();
    reload.mockClear();
    setBuild('b2');
    const stop = enableOfflineShell({ reload });
    newVersion('b3');
    expect(reload).toHaveBeenCalledTimes(1);
    stop();
  });

  it('forgets the attempts once the awaited build arrived, so the same target may be tried again', () => {
    for (let load = 0; load < 2; load += 1) {
      const stop = enableOfflineShell({ reload });
      newVersion('b2');
      stop();
    }
    expect(reload).toHaveBeenCalledTimes(2);
    setBuild('b2');
    enableOfflineShell({ reload })();
    setBuild('b1');
    const stop = enableOfflineShell({ reload });
    newVersion('b2');
    expect(reload).toHaveBeenCalledTimes(3);
    stop();
  });

  it('forgets the attempts for a late answer once a live page loaded, so a third late answer reloads', () => {
    const late = () => tell({ source: 'ucm-offline', type: 'replace', reason: 'late-answer' });
    const marker = document.createElement('meta');
    marker.name = 'ucm-offline-saved';
    marker.content = '1';
    const savedLoad = () => {
      document.head.appendChild(marker);
      const stop = enableOfflineShell({ reload });
      late();
      stop();
      marker.remove();
    };
    savedLoad();
    savedLoad();
    expect(reload).toHaveBeenCalledTimes(2);
    enableOfflineShell({ reload })();
    savedLoad();
    expect(reload).toHaveBeenCalledTimes(3);
  });

  it('says hello again when the network returns, the page becomes visible or the controller changes', async () => {
    const stop = enableOfflineShell({ reload });
    await settle();
    const hellos = () => container.controller.postMessage.mock.calls.filter(([message]) => message.type === 'hello').length;
    container.controller.postMessage.mockClear();
    window.dispatchEvent(new Event('online'));
    expect(hellos()).toBe(1);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(hellos()).toBe(2);
    container.dispatchEvent(new Event('controllerchange'));
    expect(hellos()).toBe(3);
    stop();
  });

  it('does not reload at all when it cannot remember the attempts', () => {
    const broken = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    const stop = enableOfflineShell({ reload });
    newVersion('b2');
    expect(reload).not.toHaveBeenCalled();
    stop();
    broken.mockRestore();
  });

  it('replaces a page that shows the saved copy when the answer of the network came, and no other page', () => {
    const late = () => tell({ source: 'ucm-offline', type: 'replace', reason: 'late-answer' });
    const stopLive = enableOfflineShell({ reload });
    late();
    expect(reload).not.toHaveBeenCalled();
    stopLive();
    const marker = document.createElement('meta');
    marker.name = 'ucm-offline-saved';
    marker.content = '1';
    document.head.appendChild(marker);
    const stop = enableOfflineShell({ reload });
    late();
    expect(reload).toHaveBeenCalledTimes(1);
    stop();
  });

  it('leaves the app alone when the browser has no worker support or the registration fails, and never unregisters', async () => {
    container.register.mockRejectedValue(new Error('insecure context'));
    const stop = enableOfflineShell({ reload });
    await settle();
    expect(container.controller.postMessage).not.toHaveBeenCalled();
    stop();
    newVersion('b2');
    expect(reload).not.toHaveBeenCalled();

    delete navigator.serviceWorker;
    expect(() => enableOfflineShell({ reload })()).not.toThrow();
    const { enableOffline } = await import('../src/offline/enableOffline');
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: Object.assign(container, { register: vi.fn().mockResolvedValue({}), unregister: vi.fn() }) });
    const stopAll = enableOffline({ reload });
    await settle();
    expect(container.register).toHaveBeenCalledTimes(1);
    stopAll();
    expect(container.unregister).not.toHaveBeenCalled();
  });
});
