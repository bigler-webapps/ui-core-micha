// Shared fakes for the offline tests: Cache Storage, IndexedDB, Web Locks and BroadcastChannel in memory, a window
// loader (one fresh set of modules per "window", all windows sharing one device) and a server for `apiClient`.
//
// The IndexedDB fake models what the criteria depend on: transactions that commit by themselves when no request is
// pending and roll back on abort, serial read-write transactions over the same stores, a quota that aborts a
// transaction at commit, `versionchange` towards open connections, and a delete that is blocked while a connection
// stays open. Time inside the fake uses the timers captured at load, so fake timers of a test never stop it.
import { vi } from 'vitest';
import { AxiosError } from 'axios';

const realImmediate = typeof globalThis.setImmediate === 'function'
  ? globalThis.setImmediate.bind(globalThis)
  : (fn) => globalThis.setTimeout(fn, 0);
const realTimeout = globalThis.setTimeout.bind(globalThis);
let inflight = 0;
const later = (fn) => { inflight += 1; realImmediate(() => { inflight -= 1; fn(); }); };
const tick = () => new Promise((resolve) => later(resolve));

/** Waits in real time (not affected by fake timers). */
export const realWait = (ms = 20) => new Promise((resolve) => realTimeout(resolve, ms));
export function deferred() {
  const out = {};
  out.promise = new Promise((resolve, reject) => { out.resolve = resolve; out.reject = reject; });
  return out;
}

const isBlob = (value) => Object.prototype.toString.call(value) === '[object Blob]';
function dataClone(value) {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'function' || typeof value === 'symbol') throw new DOMException('The value could not be cloned.', 'DataCloneError');
    return value;
  }
  if (value instanceof Date) return new Date(value.getTime());
  if (isBlob(value)) return value;
  if (Array.isArray(value)) return value.map(dataClone);
  return Object.fromEntries(Object.keys(value).map((key) => [key, dataClone(value[key])]));
}
function sizeOf(value) {
  if (value === null || value === undefined) return 1;
  if (typeof value === 'string') return value.length;
  if (typeof value !== 'object') return 8;
  if (value instanceof Date) return 8;
  if (isBlob(value)) return value.size;
  if (Array.isArray(value)) return value.reduce((sum, item) => sum + sizeOf(item), 8);
  return Object.entries(value).reduce((sum, [key, item]) => sum + key.length + sizeOf(item), 8);
}

// ---- keys, ranges, stores ----
const rank = (key) => (typeof key === 'number' ? 0 : 1);
const compareKeys = (a, b) => (rank(a) - rank(b)) || (a < b ? -1 : a > b ? 1 : 0);
class FakeKeyRange {
  constructor(lower, upper, lowerOpen, upperOpen) { Object.assign(this, { lower, upper, lowerOpen, upperOpen }); }
  static bound(lower, upper, lowerOpen = false, upperOpen = false) { return new FakeKeyRange(lower, upper, lowerOpen, upperOpen); }
  static only(value) { return new FakeKeyRange(value, value, false, false); }
  static lowerBound(lower, open = false) { return new FakeKeyRange(lower, undefined, open, false); }
  static upperBound(upper, open = false) { return new FakeKeyRange(undefined, upper, false, open); }
  includes(key) {
    if (this.lower !== undefined) { const c = compareKeys(key, this.lower); if (c < 0 || (c === 0 && this.lowerOpen)) return false; }
    if (this.upper !== undefined) { const c = compareKeys(key, this.upper); if (c > 0 || (c === 0 && this.upperOpen)) return false; }
    return true;
  }
}
const matches = (query, key) => (query === undefined || query === null ? true : query instanceof FakeKeyRange ? query.includes(key) : compareKeys(query, key) === 0);

class StoreState {
  constructor(name, { keyPath = null, autoIncrement = false } = {}) {
    Object.assign(this, { name, keyPath, autoIncrement, indexes: new Map(), records: new Map(), nextKey: 1 });
  }
  sorted() { return [...this.records.entries()].sort(([a], [b]) => compareKeys(a, b)); }
  put(stored, key, mustBeNew) {
    let k = key;
    if (this.keyPath) {
      k = stored[this.keyPath];
      if (k === undefined) {
        if (!this.autoIncrement) throw new DOMException('No key.', 'DataError');
        k = this.nextKey; this.nextKey += 1; stored[this.keyPath] = k;
      } else if (this.autoIncrement && typeof k === 'number' && k >= this.nextKey) this.nextKey = Math.floor(k) + 1;
    } else if (k === undefined) { k = this.nextKey; this.nextKey += 1; }
    if (mustBeNew && this.records.has(k)) throw new DOMException('Key already exists.', 'ConstraintError');
    this.records.set(k, stored);
    return k;
  }
}

function enqueue(tx, execute) {
  if (tx.finished) throw new DOMException('The transaction has finished.', 'TransactionInactiveError');
  const request = { result: undefined, error: null, readyState: 'pending', onsuccess: null, onerror: null, transaction: tx };
  tx.queue.push({ request, execute });
  return request;
}

class FakeObjectStore {
  constructor(tx, state) { this.tx = tx; this.state = state; this.name = state.name; }
  read(fn) { return enqueue(this.tx, fn); }
  write(fn) {
    if (this.tx.mode === 'readonly') throw new DOMException('The transaction is read-only.', 'ReadOnlyError');
    return enqueue(this.tx, fn);
  }
  get(q) { return this.read(() => { const hit = this.state.sorted().find(([k]) => matches(q, k)); return hit ? dataClone(hit[1]) : undefined; }); }
  getAll(q) { return this.read(() => this.state.sorted().filter(([k]) => matches(q, k)).map(([, v]) => dataClone(v))); }
  getAllKeys(q) { return this.read(() => this.state.sorted().filter(([k]) => matches(q, k)).map(([k]) => k)); }
  count(q) { return this.read(() => this.state.sorted().filter(([k]) => matches(q, k)).length); }
  put(value, key) { const stored = dataClone(value); return this.write(() => this.state.put(stored, key, false)); }
  add(value, key) { const stored = dataClone(value); return this.write(() => this.state.put(stored, key, true)); }
  delete(q) { return this.write(() => { for (const [k] of [...this.state.records]) if (matches(q, k)) this.state.records.delete(k); }); }
  clear() { return this.write(() => { this.state.records.clear(); }); }
  createIndex(name, keyPath) { this.state.indexes.set(name, keyPath); }
  index(name) {
    const keyPath = this.state.indexes.get(name);
    if (!keyPath) throw new DOMException('No such index.', 'NotFoundError');
    const rows = (q) => this.state.sorted().filter(([, v]) => matches(q, v[keyPath]));
    return {
      get: (q) => this.read(() => { const hit = rows(q)[0]; return hit ? dataClone(hit[1]) : undefined; }),
      getAll: (q) => this.read(() => rows(q).map(([, v]) => dataClone(v))),
      getAllKeys: (q) => this.read(() => rows(q).map(([k]) => k)),
    };
  }
}

const usedBytes = (db) => [...db.stores.values()].reduce((sum, store) => sum + store.sorted().reduce((s, [k, v]) => s + sizeOf(k) + sizeOf(v), 0), 0);

class FakeTransaction {
  constructor(db, names, mode, connection) {
    Object.assign(this, { db, mode, connection, scope: new Set(names), queue: [], finished: false, started: false, error: null, oncomplete: null, onabort: null, onerror: null, snapshot: null });
  }
  objectStore(name) {
    const state = this.db.stores.get(name);
    if (!state || (this.mode !== 'versionchange' && !this.scope.has(name))) throw new DOMException(`No store ${name} in this transaction.`, 'NotFoundError');
    return new FakeObjectStore(this, state);
  }
  conflictsWith(other) {
    return (this.mode !== 'readonly' || other.mode !== 'readonly') && [...this.scope].some((name) => other.scope.has(name));
  }
  start() {
    this.started = true;
    if (this.mode !== 'readonly') this.snapshot = new Map([...this.db.stores].map(([n, s]) => [n, { records: new Map(s.records), nextKey: s.nextKey }]));
    later(() => this.step());
  }
  step() {
    if (this.finished) return;
    const item = this.queue.shift();
    if (!item) { this.commit(); return; }
    const { request, execute } = item;
    let ok = true;
    try { request.result = execute(); } catch (error) { ok = false; request.error = error; }
    request.readyState = 'done';
    if (ok) request.onsuccess?.({ target: request });
    else {
      let prevented = false;
      request.onerror?.({ target: request, preventDefault() { prevented = true; }, stopPropagation() {} });
      if (!prevented) { this.finishAbort(request.error); return; }
    }
    later(() => this.step());
  }
  commit() {
    if (this.mode === 'readwrite' && this.db.factory.quota !== null && usedBytes(this.db) > this.db.factory.quota) {
      this.finishAbort(new DOMException('The quota has been exceeded.', 'QuotaExceededError'));
      return;
    }
    this.finished = true;
    this.release();
    this.oncomplete?.({ target: this });
  }
  abort() {
    if (this.finished) throw new DOMException('The transaction has finished.', 'InvalidStateError');
    this.finishAbort(null);
  }
  finishAbort(error) {
    if (this.finished) return;
    this.finished = true;
    for (const [name, snap] of this.snapshot || []) {
      const state = this.db.stores.get(name);
      if (state) { state.records = snap.records; state.nextKey = snap.nextKey; }
    }
    this.error = error;
    const pending = this.queue.splice(0);
    this.release();
    for (const { request } of pending) {
      request.error = new DOMException('The transaction was aborted.', 'AbortError');
      request.readyState = 'done';
      later(() => request.onerror?.({ target: request, preventDefault() {} }));
    }
    later(() => this.onabort?.({ target: this }));
  }
  release() {
    this.db.txs = this.db.txs.filter((tx) => tx !== this);
    this.connection.txs.delete(this);
    this.connection.checkClosed();
    this.db.pump();
  }
}

class FakeDb {
  constructor(name, factory) { Object.assign(this, { name, factory, version: 0, stores: new Map(), connections: new Set(), txs: [] }); }
  pump() {
    this.txs.forEach((tx, index) => {
      if (tx.started || tx.finished) return;
      if (this.txs.slice(0, index).some((earlier) => !earlier.finished && earlier.conflictsWith(tx))) return;
      tx.start();
    });
  }
}

class FakeConnection {
  constructor(db) { Object.assign(this, { db, txs: new Set(), closePending: false, closed: false, onversionchange: null, upgradeTx: null }); }
  get name() { return this.db.name; }
  get version() { return this.db.version; }
  get objectStoreNames() { return [...this.db.stores.keys()]; }
  transaction(names, mode = 'readonly') {
    if (this.closePending) throw new DOMException('The database connection is closing.', 'InvalidStateError');
    const list = [].concat(names);
    for (const name of list) if (!this.db.stores.has(name)) throw new DOMException(`No store ${name}.`, 'NotFoundError');
    const tx = new FakeTransaction(this.db, list, mode, this);
    this.txs.add(tx); this.db.txs.push(tx); this.db.pump();
    return tx;
  }
  createObjectStore(name, options) {
    if (!this.upgradeTx) throw new DOMException('Not in an upgrade.', 'InvalidStateError');
    const state = new StoreState(name, options);
    this.db.stores.set(name, state);
    return new FakeObjectStore(this.upgradeTx, state);
  }
  close() { this.closePending = true; this.checkClosed(); }
  checkClosed() {
    if (this.closePending && !this.closed && this.txs.size === 0) { this.closed = true; this.db.connections.delete(this); }
  }
}

function createOfflineSchema(db) {
  const make = (name, options) => db.stores.set(name, new StoreState(name, options));
  make('meta', { keyPath: 'key' }); make('content', { keyPath: 'name' }); make('files', { keyPath: 'id' });
  make('queue', { keyPath: 'seq', autoIncrement: true }); make('results', { keyPath: 'id' });
  db.stores.get('queue').indexes.set('byThing', 'thing');
}

class FakeIDBFactory {
  constructor() { Object.assign(this, { dbs: new Map(), chains: new Map(), quota: null, openFailure: null, calls: [] }); }
  chain(name, job) {
    const next = (this.chains.get(name) || Promise.resolve()).then(job);
    this.chains.set(name, next.catch(() => {}));
  }
  open(name, version) {
    this.calls.push({ type: 'open', name, version });
    const request = { result: undefined, error: null, transaction: null, onsuccess: null, onerror: null, onupgradeneeded: null, onblocked: null };
    this.chain(name, async () => {
      await tick();
      if (this.openFailure) {
        request.error = new DOMException('Not allowed.', this.openFailure);
        request.onerror?.({ target: request, preventDefault() {} });
        return;
      }
      let db = this.dbs.get(name);
      const wanted = version ?? (db ? db.version : 1);
      if (!db) { db = new FakeDb(name, this); this.dbs.set(name, db); }
      const connection = new FakeConnection(db);
      request.result = connection;
      if (db.version < wanted) {
        const oldVersion = db.version;
        const tx = new FakeTransaction(db, [], 'versionchange', connection);
        connection.upgradeTx = tx; request.transaction = tx; db.version = wanted;
        db.connections.add(connection);
        const finished = new Promise((resolve) => { tx.oncomplete = resolve; tx.onabort = resolve; });
        request.onupgradeneeded?.({ target: request, oldVersion, newVersion: wanted });
        tx.start();
        await finished;
        connection.upgradeTx = null;
      }
      db.connections.add(connection);
      request.onsuccess?.({ target: request });
    });
    return request;
  }
  deleteDatabase(name) {
    this.calls.push({ type: 'delete', name });
    const request = { result: undefined, error: null, onsuccess: null, onerror: null, onblocked: null };
    this.chain(name, async () => {
      await tick();
      const db = this.dbs.get(name);
      if (db) {
        const open = [...db.connections].filter((c) => !c.closePending);
        for (const c of open) c.onversionchange?.({ target: c, oldVersion: db.version, newVersion: null });
        await tick();
        if ([...db.connections].some((c) => !c.closePending)) request.onblocked?.({ target: request });
        while (db.connections.size) await realWait(5);
        this.dbs.delete(name);
      }
      request.onsuccess?.({ target: request });
    });
    return request;
  }
  async databases() { return [...this.dbs.values()].filter((db) => db.version > 0).map((db) => ({ name: db.name, version: db.version })); }

  // ---- test helpers (not part of the browser API) ----
  exists(name = 'ucm-offline') { return this.dbs.has(name); }
  connectionCount(name = 'ucm-offline') { return this.dbs.get(name)?.connections.size ?? 0; }
  usedBytes(name = 'ucm-offline') { const db = this.dbs.get(name); return db ? usedBytes(db) : 0; }
  setQuota(bytes) { this.quota = bytes; }
  /** Raw view of the stored records, bypassing transactions; `null` when there is no database. */
  snapshot(name = 'ucm-offline') {
    const db = this.dbs.get(name);
    return db ? Object.fromEntries([...db.stores].map(([n, s]) => [n, s.sorted().map(([, v]) => v)])) : null;
  }
  /** Creates the offline database with records, as an earlier window of the page would have left it. */
  seed(records = {}, name = 'ucm-offline') {
    const db = new FakeDb(name, this);
    db.version = 1; createOfflineSchema(db);
    for (const [store, list] of Object.entries(records)) for (const value of list) db.stores.get(store).put(dataClone(value), undefined, false);
    this.dbs.set(name, db);
  }
  /** A connection like the one of an old page: it never closes on `versionchange`. */
  async openStubborn(name = 'ucm-offline') {
    return new Promise((resolve, reject) => {
      const request = this.open(name, 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async idle() {
    for (;;) {
      await tick(); await Promise.resolve();
      if (inflight === 0) { await tick(); if (inflight === 0) return; }
    }
  }
}

// ---- Cache Storage, Web Locks, BroadcastChannel ----
function createCacheStorage() {
  const stores = new Map();
  const log = [];
  const urlOf = (request) => { const url = new URL(typeof request === 'string' ? request : request.url); url.hash = ''; return url.href; };
  const makeCache = (name) => {
    const entries = new Map();
    return {
      name,
      entries,
      async put(request, response) {
        if (response.status === 206) throw new TypeError('A partial response cannot be cached.');
        if (response.bodyUsed) throw new TypeError('The body was already used.');
        entries.set(urlOf(request), { status: response.status, headers: [...response.headers.entries()], body: await response.arrayBuffer() });
      },
      async match(request) {
        const entry = entries.get(urlOf(request));
        return entry ? new Response(entry.body.slice(0), { status: entry.status, headers: entry.headers }) : undefined;
      },
      async delete(request) { return entries.delete(urlOf(request)); },
      async keys() { return [...entries.keys()].map((url) => ({ url })); },
    };
  };
  return {
    log,
    async open(name) { log.push(['open', name]); if (!stores.has(name)) stores.set(name, makeCache(name)); return stores.get(name); },
    async has(name) { return stores.has(name); },
    async keys() { return [...stores.keys()]; },
    async delete(name) { log.push(['delete', name]); return stores.delete(name); },
    /** Names of all caches with the paths stored in each. */
    dump() { return Object.fromEntries([...stores].map(([name, cache]) => [name, [...cache.entries.keys()].map((url) => new URL(url).pathname).sort()])); },
    /** Puts an entry into a cache directly (a leftover of an earlier worker). */
    async seed(name, path, body, type = 'text/plain') {
      await (await this.open(name)).put(`https://app.example${path}`, new Response(body, { headers: { 'Content-Type': type } }));
      log.length = 0;
    },
  };
}

function createLocks() {
  const held = new Map();
  return {
    held,
    forceRelease(name) { held.delete(name); },
    async request(name, options, callback) {
      const run = typeof options === 'function' ? options : callback;
      const opts = typeof options === 'function' ? {} : options;
      if (held.has(name)) {
        if (opts.ifAvailable) return run(null);
        throw new Error('Waiting for a held lock is not modelled.');
      }
      const token = {};
      held.set(name, token);
      try { return await run({ name, mode: 'exclusive' }); } finally { if (held.get(name) === token) held.delete(name); }
    },
  };
}

function createChannels() {
  const registry = new Map();
  const messages = [];
  class FakeBroadcastChannel {
    constructor(name) { this.name = name; this.onmessage = null; this.closed = false; if (!registry.has(name)) registry.set(name, new Set()); registry.get(name).add(this); }
    postMessage(data) {
      if (this.closed) throw new DOMException('The channel is closed.', 'InvalidStateError');
      messages.push({ name: this.name, data });
      const copy = dataClone(data);
      for (const other of registry.get(this.name)) if (other !== this && !other.closed) later(() => other.onmessage?.({ data: copy }));
    }
    close() { this.closed = true; registry.get(this.name).delete(this); }
    unref() {}
    ref() {}
  }
  return { BroadcastChannel: FakeBroadcastChannel, messages };
}

/** Puts the fakes in place of the browser's. Call `removeBrowserFakes` after each test. */
export function installBrowserFakes() {
  const idb = new FakeIDBFactory();
  const cacheStorage = createCacheStorage();
  const locks = createLocks();
  const channels = createChannels();
  vi.stubGlobal('indexedDB', idb);
  vi.stubGlobal('IDBKeyRange', FakeKeyRange);
  vi.stubGlobal('caches', cacheStorage);
  vi.stubGlobal('BroadcastChannel', channels.BroadcastChannel);
  if (typeof navigator !== 'undefined' && typeof document !== 'undefined') Object.defineProperty(navigator, 'locks', { configurable: true, value: locks });
  return { idb, caches: cacheStorage, locks, channels };
}

export function removeBrowserFakes() {
  vi.unstubAllGlobals();
  if (typeof navigator !== 'undefined') { delete navigator.locks; delete navigator.onLine; }
}

/** What `navigator.onLine` says. */
export function setOnline(value) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => value });
}

// ---- a window: one fresh set of the data modules on the shared device ----
export const networkError = (config) => new AxiosError('Network Error', 'ERR_NETWORK', config, {});
export const reply = (status, data = {}, headers = {}) => ({ status, data, headers });

/**
 * Answers the requests of the window's `apiClient`. `server.handler(request)` returns `reply(...)` (also a promise) or
 * throws `networkError`. A request whose signal is aborted fails as cancelled unless `ignoreAbort` is set.
 */
export function attachServer(win) {
  const server = {
    requests: [],
    ignoreAbort: false,
    handler: () => reply(200, { answer: 'applied', repeated: false }),
    sentIds() { return this.requests.map((r) => r.id); },
  };
  win.apiClient.defaults.adapter = async (config) => {
    const headers = config.headers?.toJSON ? config.headers.toJSON() : { ...config.headers };
    const request = {
      method: String(config.method).toUpperCase(),
      url: config.url,
      params: config.params,
      body: typeof config.data === 'string' && config.data ? JSON.parse(config.data) : config.data,
      headers,
      id: headers['X-Action-Id'],
      actionTime: headers['X-Action-Time'],
      deviceTime: headers['X-Device-Time'],
      config,
    };
    server.requests.push(request);
    const aborted = new Promise((_, reject) => {
      if (server.ignoreAbort || !config.signal) return;
      const cancel = () => reject(new AxiosError('canceled', 'ERR_CANCELED', config));
      if (config.signal.aborted) cancel(); else config.signal.addEventListener('abort', cancel);
    });
    const result = await Promise.race([Promise.resolve().then(() => server.handler(request)), aborted]);
    const response = { status: result.status, statusText: '', data: result.data, headers: result.headers || {}, config, request: {} };
    if (result.status >= 200 && result.status < 300) return response;
    throw new AxiosError(`Request failed with status code ${result.status}`, 'ERR_BAD_REQUEST', config, {}, response);
  };
  return server;
}

/**
 * Loads a fresh copy of the offline data modules (a new window on the same device). Earlier windows keep working with
 * their own copies. `account` is reported to the offline part like the shared sign-in does.
 */
export async function loadWindow({ account } = {}) {
  vi.resetModules();
  document.cookie = 'csrftoken=test-token; path=/';
  // A public path: a refused session of the test never makes the shared client navigate.
  window.history.replaceState(null, '', '/login');
  const apiModule = await import('../src/auth/apiClient');
  const data = await import('../src/offline/data');
  const hook = await import('../src/offline/data/sessionHook');
  const win = { ...data, hook, apiClient: apiModule.default, apiModule };
  win.server = attachServer(win);
  if (account !== undefined) await data.setOfflineAccount(account);
  return win;
}
