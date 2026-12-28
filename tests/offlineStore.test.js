// @vitest-environment jsdom
// F05 to F07: saved content, lack of room, no saving allowed, one account, removal.
import React, { useContext } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';

import { deferred, installBrowserFakes, loadWindow, networkError, realWait, removeBrowserFakes, reply, setOnline } from './offlineTestKit';

const authApi = vi.hoisted(() => ({
  fetchAuthMethods: vi.fn(),
  fetchCurrentUser: vi.fn(),
  fetchBootstrap: vi.fn(),
  logoutSession: vi.fn(),
}));
vi.mock('../src/auth/authApi', () => authApi);
vi.mock('../src/auth/ReauthModal', () => ({ ReauthModal: () => null }));

let fakes;
const T0 = new Date('2026-03-05T10:00:00Z');
const big = (size) => 'x'.repeat(size);
async function until(check) {
  for (let i = 0; i < 400; i += 1) { if (await check()) return; await realWait(5); }
  throw new Error('condition not reached');
}
const names = async (win) => (await win.listContent()).map((piece) => piece.name).sort();
// A removal that races with a database being created may leave an empty database without an account; never content.
function expectNothingSaved(raw) {
  if (!raw) return;
  expect(raw.content).toEqual([]);
  expect(raw.files).toEqual([]);
  expect(raw.queue).toEqual([]);
  expect(raw.results).toEqual([]);
  expect(raw.meta.find((row) => row.key === 'account')).toBeUndefined();
}

beforeEach(() => {
  fakes = installBrowserFakes();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(T0);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  removeBrowserFakes();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('F05 content', () => {
  it('saves under the name of the app for the signed-in person and gives it back with its time', async () => {
    const win = await loadWindow({ account: 'u1' });
    const value = { title: 'Plan', items: [1, 2], when: new Date('2026-03-06T00:00:00Z') };
    expect(await win.saveContent('plan', value)).toMatchObject({ ok: true, savedAt: Date.now(), evicted: [], missing: [] });
    expect(await win.getContent('plan')).toMatchObject({ name: 'plan', value, savedAt: Date.now(), expiresAt: null, files: {} });
    expect(await win.getContent('other')).toBeNull();
    expect(await win.listContent()).toEqual([{ name: 'plan', savedAt: Date.now(), expiresAt: null, priority: 0 }]);
    await expect(win.saveContent('', 1)).rejects.toThrow(TypeError);
  });

  it('keeps all of it in the one database: no content in localStorage and no cache of its own', async () => {
    const win = await loadWindow({ account: 'u1' });
    setOnline(false);
    await win.saveContent('plan', { a: 1 });
    await win.enqueueAction({ thing: 't:1', url: '/api/t/1/' });
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(fakes.caches.dump()).toEqual({});
    expect(fakes.idb.calls.filter((call) => call.type === 'open').every((call) => call.name === 'ucm-offline')).toBe(true);
  });

  it('replaces a piece as a whole, files included', async () => {
    const win = await loadWindow({ account: 'u1' });
    await win.saveContent('p', 'v1', { files: { a: new Blob(['aaa']), b: new Blob(['bb']) } });
    await win.saveContent('p', 'v2', { files: { a: new Blob(['cccc']) } });
    const got = await win.getContent('p');
    expect(got.value).toBe('v2');
    expect(Object.keys(got.files)).toEqual(['a']);
    expect(got.files.a.size).toBe(4);
  });

  it('saves files given as a Blob or as an address and fails whole when one cannot be fetched', async () => {
    const win = await loadWindow({ account: 'u1' });
    const fetchMock = vi.fn(async (url) => (url === '/media/gone.png' ? new Response('no', { status: 404 }) : new Response('png!', { status: 200 })));
    vi.stubGlobal('fetch', fetchMock);
    expect(await win.saveContent('with-files', 1, { files: { logo: new Blob(['abc'], { type: 'text/plain' }), photo: '/media/p.png' } })).toMatchObject({ ok: true });
    const got = await win.getContent('with-files');
    expect(got.files.logo.size).toBe(3);
    expect(got.files.photo.size).toBe(4);
    expect(fetchMock).toHaveBeenCalledWith('/media/p.png', expect.objectContaining({ credentials: 'same-origin' }));

    expect(await win.saveContent('broken', 1, { files: { ok: new Blob(['a']), missing: '/media/gone.png' } })).toMatchObject({ ok: false, reason: 'download', missing: ['broken'] });
    expect(await win.getContent('broken')).toBeNull();
    expect(fakes.idb.snapshot().files.some((row) => row.name === 'broken')).toBe(false);
    await expect(win.saveContent('bad', 1, { files: { a: 5 } })).rejects.toThrow(TypeError);
  });

  it('does not give out content from its end on, also without a network and in a window opened later', async () => {
    const win = await loadWindow({ account: 'u1' });
    const end = new Date(T0.getTime() + 60_000);
    setOnline(false);
    await win.saveContent('slot', { a: 1 }, { expiresAt: end });
    expect((await win.getContent('slot')).expiresAt).toBe(end.getTime());
    vi.setSystemTime(end.getTime() - 1);
    expect(await win.getContent('slot')).not.toBeNull();
    vi.setSystemTime(end.getTime());
    expect(await win.getContent('slot')).toBeNull();
    expect(await win.listContent()).toEqual([]);

    vi.setSystemTime(T0);
    await win.saveContent('later', 1, { expiresAt: end });
    vi.setSystemTime(end.getTime() + 1000);
    const reopened = await loadWindow();
    expect(await reopened.getContent('later')).toBeNull();
    expect(await reopened.listContent()).toEqual([]);
    expect(win.server.requests).toHaveLength(0);
  });

  it.each([
    ['a Date', (end) => new Date(end)],
    ['a number', (end) => end],
    ['a date string', (end) => new Date(end).toISOString()],
  ])('takes the end as %s', async (_label, make) => {
    const win = await loadWindow({ account: 'u1' });
    const end = T0.getTime() + 5000;
    await win.saveContent('x', 1, { expiresAt: make(end) });
    expect((await win.getContent('x')).expiresAt).toBe(end);
    await expect(win.saveContent('y', 1, { expiresAt: 'not a date' })).rejects.toThrow(TypeError);
  });

  it('does not save what has already ended', async () => {
    const win = await loadWindow({ account: 'u1' });
    expect(await win.saveContent('late', 1, { expiresAt: T0.getTime() - 1 })).toMatchObject({ ok: false, reason: 'expired', missing: ['late'] });
    expect(await win.getContent('late')).toBeNull();
  });
});

describe('F06 lack of room', () => {
  async function fillThree(win) {
    await win.saveContent('low', big(400), { priority: 0 });
    vi.advanceTimersByTime(1000);
    await win.saveContent('mid', big(400), { priority: 1 });
    vi.advanceTimersByTime(1000);
    await win.saveContent('high', big(400), { priority: 2 });
    vi.advanceTimersByTime(1000);
    fakes.idb.setQuota(fakes.idb.usedBytes() + 100);
  }

  it('removes the least important first and tells the app what went', async () => {
    const win = await loadWindow({ account: 'u1' });
    await fillThree(win);
    const changed = vi.fn();
    win.subscribeContent(changed);
    expect(await win.saveContent('new', big(400), { priority: 2 })).toMatchObject({ ok: true, evicted: ['low'], missing: [] });
    expect(await names(win)).toEqual(['high', 'mid', 'new']);
    expect(changed).toHaveBeenCalled();
    expect(await win.saveContent('new2', big(400), { priority: 2 })).toMatchObject({ ok: true, evicted: ['mid'] });
    expect(await names(win)).toEqual(['high', 'new', 'new2']);
  });

  it('never removes something that matters as much or more, and says what is missing', async () => {
    const win = await loadWindow({ account: 'u1' });
    await fillThree(win);
    expect(await win.saveContent('tiny', big(400), { priority: 0 })).toMatchObject({ ok: false, reason: 'quota', evicted: [], missing: ['tiny'] });
    expect(await win.saveContent('same', big(400), { priority: 0 })).toMatchObject({ ok: false, reason: 'quota', missing: ['same'] });
    expect(await names(win)).toEqual(['high', 'low', 'mid']);
    expect((await win.getContent('low')).value).toBe(big(400));
  });

  it('removes the oldest first among equals, and ended pieces before everything else', async () => {
    const win = await loadWindow({ account: 'u1' });
    await win.saveContent('old', big(400), { priority: 0 });
    vi.advanceTimersByTime(1000);
    await win.saveContent('newer', big(400), { priority: 0 });
    await win.saveContent('keep', big(400), { priority: 5 });
    fakes.idb.setQuota(fakes.idb.usedBytes() + 100);
    expect(await win.saveContent('n1', big(400), { priority: 5 })).toMatchObject({ ok: true, evicted: ['old'] });

    const other = await loadWindow({ account: 'u1' });
    await other.removeOfflineData();
    await other.setOfflineAccount('u1');
    fakes.idb.setQuota(null);
    const now = Date.now();
    await other.saveContent('ended', big(400), { priority: 9, expiresAt: now + 1000 });
    await other.saveContent('cheap', big(400), { priority: 0 });
    fakes.idb.setQuota(fakes.idb.usedBytes() + 100);
    vi.setSystemTime(now + 2000);
    const result = await other.saveContent('wanted', big(400), { priority: 1 });
    expect(result).toMatchObject({ ok: true, evicted: ['ended'] });
    expect(await names(other)).toEqual(['cheap', 'wanted']);
  });

  it('never leaves a half-saved piece: the old version of a name stays whole when the new one does not fit', async () => {
    const win = await loadWindow({ account: 'u1' });
    await win.saveContent('p', 'v1', { priority: 1, files: { a: new Blob(['original']) } });
    fakes.idb.setQuota(fakes.idb.usedBytes() + 10);
    expect(await win.saveContent('p', big(2000), { priority: 1, files: { a: new Blob([big(500)]), b: new Blob([big(500)]) } })).toMatchObject({ ok: false, reason: 'quota', missing: ['p'] });
    const kept = await win.getContent('p');
    expect(kept.value).toBe('v1');
    expect(Object.keys(kept.files)).toEqual(['a']);
    expect(kept.files.a.size).toBe(8);
    expect(fakes.idb.snapshot().files).toHaveLength(1);
  });

  it('never stands there as whole when a new piece with files does not fit', async () => {
    const win = await loadWindow({ account: 'u1' });
    await win.saveContent('base', 'x', { priority: 9 });
    fakes.idb.setQuota(fakes.idb.usedBytes() + 50);
    expect(await win.saveContent('q', 'v', { priority: 0, files: { a: new Blob([big(300)]), b: new Blob([big(300)]) } })).toMatchObject({ ok: false, reason: 'quota' });
    expect(await win.getContent('q')).toBeNull();
    const raw = fakes.idb.snapshot();
    expect(raw.content.map((row) => row.name)).toEqual(['base']);
    expect(raw.files).toEqual([]);
  });

  it('removes one piece on request', async () => {
    const win = await loadWindow({ account: 'u1' });
    await win.saveContent('p', 1, { files: { a: new Blob(['a']) } });
    expect(await win.removeContent('p')).toBe(true);
    expect(await win.getContent('p')).toBeNull();
    expect(fakes.idb.snapshot().files).toEqual([]);
  });
});

describe('F06 saving not allowed', () => {
  async function expectWorksAsWithoutThisPart(win, reason) {
    expect(await win.saveContent('a', 1)).toEqual({ ok: false, reason, evicted: [], missing: ['a'] });
    expect(await win.getContent('a')).toBeNull();
    expect(await win.listContent()).toEqual([]);
    expect(await win.getSavedAccount()).toBeNull();
    expect(await win.enqueueAction({ thing: 't', url: '/api/t/' })).toMatchObject({ queued: false, reason });
    expect(await win.isOfflineStorageAvailable()).toBe(false);
  }

  it('works as without this part when the browser has no IndexedDB', async () => {
    const win = await loadWindow({ account: 'u1' });
    vi.stubGlobal('indexedDB', undefined);
    await expectWorksAsWithoutThisPart(win, 'unavailable');
    await expect(win.removeOfflineData()).resolves.toBeUndefined();
  });

  it('works as without this part when the browser refuses to open the database', async () => {
    const win = await loadWindow({ account: 'u1' });
    fakes.idb.openFailure = 'InvalidStateError';
    await expectWorksAsWithoutThisPart(win, 'unavailable');
    await expect(win.removeOfflineData()).resolves.toBeUndefined();
  });

  it('works as without this part while the marker of a switched-off app exists, and again without it', async () => {
    const win = await loadWindow({ account: 'u1' });
    await win.saveContent('kept', 1);
    await fakes.caches.open('ucm-offline-off');
    expect(await win.isOfflineSwitchedOff()).toBe(true);
    await expectWorksAsWithoutThisPart(win, 'off');
    await fakes.caches.delete('ucm-offline-off');
    expect(await win.isOfflineSwitchedOff()).toBe(false);
    expect((await win.getContent('kept')).value).toBe(1);
  });
});

describe('F07 one account', () => {
  it('removes everything when another person is reported, and the other person sees nothing', async () => {
    const win = await loadWindow({ account: 'u1' });
    setOnline(false);
    await win.saveContent('x', 1, { files: { f: new Blob(['abc']) } });
    await win.enqueueAction({ thing: 't:1', url: '/api/t/1/' });
    expect(await win.getSavedAccount()).toMatchObject({ accountId: 'u1' });
    await win.setOfflineAccount('u2');
    expect(fakes.idb.snapshot()).toBeNull();
    expect(await win.getContent('x')).toBeNull();
    expect(await win.listContent()).toEqual([]);
    expect((await win.listWaitingActions()).actions).toEqual([]);
    expect(await win.getSavedAccount()).toBeNull();
  });

  it('never shows the old content to the new person, not even while the removal runs', async () => {
    const win = await loadWindow({ account: 'u1' });
    await win.saveContent('x', 'secret');
    const switching = win.setOfflineAccount('u2');
    expect(await win.getContent('x')).toBeNull();
    expect(await win.listContent()).toEqual([]);
    await switching;
    expect(await win.getContent('x')).toBeNull();
  });

  it('restores the person from the device without a network, and still removes when another one signs in', async () => {
    const first = await loadWindow({ account: 'u1' });
    await first.saveContent('x', 1);
    setOnline(false);
    const reopened = await loadWindow();
    expect(await reopened.getSavedAccount()).toMatchObject({ accountId: 'u1' });
    expect((await reopened.getContent('x')).value).toBe(1);
    await reopened.setOfflineAccount('u1');
    expect((await reopened.getContent('x')).value).toBe(1);
    await reopened.setOfflineAccount('u2');
    expect(await reopened.getContent('x')).toBeNull();
    expect(await first.getContent('x')).toBeNull();
  });

  it('removes content, files, waiting actions and ended results without a network, and never rejects', async () => {
    const win = await loadWindow({ account: 'u1' });
    setOnline(false);
    await win.saveContent('x', 1, { files: { f: new Blob(['abc']) } });
    await win.enqueueAction({ thing: 't:1', url: '/api/t/1/' });
    setOnline(true);
    await win.flushQueue();
    expect(await win.listQueueResults()).toHaveLength(1);
    setOnline(false);
    await win.enqueueAction({ thing: 't:2', url: '/api/t/2/' });
    const requestsBefore = win.server.requests.length;
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(win.removeOfflineData()).resolves.toBeUndefined();
    expect(fakes.idb.exists()).toBe(false);
    expect(await win.getSavedAccount()).toBeNull();
    expect(win.server.requests).toHaveLength(requestsBefore);
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(win.removeOfflineData()).resolves.toBeUndefined();
  });

  it('stops a download that is running and writes nothing afterwards', async () => {
    const win = await loadWindow({ account: 'u1' });
    const started = deferred();
    vi.stubGlobal('fetch', vi.fn((url, init) => {
      started.resolve();
      return new Promise((resolve, reject) => {
        init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
    }));
    const saving = win.saveContent('big', 1, { files: { a: '/media/a' } });
    await started.promise;
    await win.removeOfflineData();
    await expect(saving).resolves.toMatchObject({ ok: false, reason: 'removed' });
    await fakes.idb.idle();
    expect(fakes.idb.snapshot()).toBeNull();
  });

  it('writes nothing when a download that ignored the stop arrives after the removal', async () => {
    const win = await loadWindow({ account: 'u1' });
    const gate = deferred();
    const fetchMock = vi.fn(() => gate.promise.then(() => new Response('late')));
    vi.stubGlobal('fetch', fetchMock);
    const saving = win.saveContent('big', 1, { files: { a: '/media/a' } });
    await until(() => fetchMock.mock.calls.length > 0);
    await win.removeOfflineData();
    gate.resolve();
    await expect(saving).resolves.toMatchObject({ ok: false, reason: 'removed' });
    await fakes.idb.idle();
    expect(fakes.idb.snapshot()).toBeNull();
  });

  it('leaves nothing behind when saves are running at the moment of the removal, and nobody may write until told who is signed in', async () => {
    const win = await loadWindow({ account: 'u1' });
    const saves = [1, 2, 3, 4, 5].map((n) => win.saveContent(`p${n}`, big(200), { files: { a: new Blob([big(50)]) } }));
    const removal = win.removeOfflineData();
    const results = await Promise.all([...saves, removal]);
    expect(results.slice(0, 5).every((result) => typeof result.ok === 'boolean')).toBe(true);
    await fakes.idb.idle();
    expectNothingSaved(fakes.idb.snapshot());
    expect(await win.saveContent('after', 1)).toMatchObject({ ok: false, reason: 'no-account' });
    expectNothingSaved(fakes.idb.snapshot());
    await win.setOfflineAccount('u1');
    expect(await win.saveContent('after', 1)).toMatchObject({ ok: true });
  });

  it('holds for every open window: they drop what they knew and may not write until told who is signed in', async () => {
    const a = await loadWindow({ account: 'u1' });
    const b = await loadWindow({ account: 'u1' });
    await a.saveContent('x', 1);
    expect((await b.getContent('x')).value).toBe(1);
    const changed = vi.fn();
    b.subscribeContent(changed);
    await a.removeOfflineData();
    expect(changed).toHaveBeenCalled();
    expect(fakes.idb.connectionCount()).toBe(0);
    expect(await b.getContent('x')).toBeNull();
    expect(await b.saveContent('y', 1)).toMatchObject({ ok: false, reason: 'no-account' });
    expect(await a.saveContent('y', 1)).toMatchObject({ ok: false, reason: 'no-account' });
    expect(fakes.idb.exists()).toBe(false);

    // The message of the removal reaches the other window as a task of its own, before anybody can sign in there.
    await realWait(30);
    await b.setOfflineAccount('u1');
    expect(await b.saveContent('y', 2)).toMatchObject({ ok: true });
    await a.setOfflineAccount('u1');
    expect((await a.getContent('y')).value).toBe(2);
  });

  it('reaches a window that holds no connection through the other windows channel', async () => {
    const a = await loadWindow({ account: 'u1' });
    const b = await loadWindow({ account: 'u1' });
    await a.saveContent('x', 1);
    await a.removeOfflineData();
    await until(() => fakes.channels.messages.some((message) => message.data.type === 'removed'));
    await fakes.idb.idle();
    expect(await b.saveContent('y', 1)).toMatchObject({ ok: false, reason: 'no-account' });
    expect(fakes.idb.exists()).toBe(false);
  });

  it('stops a save of another window whose download finishes after the removal, and does not create the database again', async () => {
    const a = await loadWindow({ account: 'u1' });
    const b = await loadWindow({ account: 'u1' });
    await a.saveContent('x', 1);
    const gate = deferred();
    const fetchMock = vi.fn(() => gate.promise.then(() => new Response('late')));
    vi.stubGlobal('fetch', fetchMock);
    const saving = b.saveContent('y', 1, { files: { a: '/media/a' } });
    await until(() => fetchMock.mock.calls.length > 0);
    await a.removeOfflineData();
    gate.resolve();
    await expect(saving).resolves.toMatchObject({ ok: false });
    await fakes.idb.idle();
    expect(fakes.idb.exists()).toBe(false);
  });

  it('closes its connection on versionchange, so a removal by the worker is never held up, and writes nothing afterwards', async () => {
    const win = await loadWindow({ account: 'u1' });
    await win.saveContent('x', 1);
    expect(fakes.idb.connectionCount()).toBe(1);
    const request = indexedDB.deleteDatabase('ucm-offline');
    const blocked = vi.fn();
    request.onblocked = blocked;
    await new Promise((resolve) => { request.onsuccess = resolve; });
    expect(blocked).not.toHaveBeenCalled();
    expect(fakes.idb.exists()).toBe(false);
    expect(await win.saveContent('y', 1)).toMatchObject({ ok: false, reason: 'no-account' });
  });

  it('empties the stores first, so the content is gone even when another window delays the deletion', async () => {
    const win = await loadWindow({ account: 'u1' });
    await win.saveContent('x', 'secret', { files: { f: new Blob(['abc']) } });
    await win.enqueueAction({ thing: 't:1', url: '/api/t/1/' });
    const stubborn = await fakes.idb.openStubborn();
    await win.removeOfflineData();
    const raw = fakes.idb.snapshot();
    expect(raw).toEqual({ meta: [], content: [], files: [], queue: [], results: [] });
    stubborn.close();
    await until(() => !fakes.idb.exists());
  });

  it('does not create the database when nothing is saved, but still tells the other windows that the account ended', async () => {
    const a = await loadWindow({ account: 'u1' });
    const b = await loadWindow({ account: 'u1' });
    await a.removeOfflineData();
    expect(fakes.idb.exists()).toBe(false);
    expect(fakes.idb.calls.filter((call) => call.type === 'open')).toEqual([]);
    expect(fakes.caches.dump()).toEqual({});
    await until(() => fakes.channels.messages.some((message) => message.data.type === 'removed'));
    await fakes.idb.idle();
    expect(await b.saveContent('y', 1)).toMatchObject({ ok: false, reason: 'no-account' });
    expect(fakes.idb.exists()).toBe(false);
  });

  it('tells the other windows that the account ended also when only the import-free hook is loaded and nothing is saved', async () => {
    vi.resetModules();
    const hook = await import('../src/offline/data/sessionHook');
    await hook.reportOfflineAccount('7');
    expect(fakes.channels.messages).toEqual([]);
    await hook.reportOfflineAccountEnded();
    expect(fakes.channels.messages.map((message) => message.data)).toEqual([{ type: 'removed' }]);
    expect(fakes.idb.calls.filter((call) => call.type === 'open')).toEqual([]);
  });

  it('tells the other windows about another person when nothing is saved, but not for the first report or the same person', async () => {
    vi.resetModules();
    const hook = await import('../src/offline/data/sessionHook');
    await hook.reportOfflineAccount('7');
    await hook.reportOfflineAccount('7');
    expect(fakes.channels.messages).toEqual([]);
    await hook.reportOfflineAccount('8');
    expect(fakes.channels.messages.map((message) => message.data)).toEqual([{ type: 'removed' }]);
    expect(fakes.idb.calls.filter((call) => call.type === 'open')).toEqual([]);
  });

  it('lets the other person save once the switch is done', async () => {
    const win = await loadWindow({ account: 'u1' });
    await win.saveContent('x', 1);
    await win.setOfflineAccount('u2');
    expect(await win.saveContent('y', 2)).toMatchObject({ ok: true });
    expect((await win.getContent('y')).value).toBe(2);
    expect(await win.getContent('x')).toBeNull();
  });

  describe('when only the import-free hook is loaded', () => {
    async function seededHook() {
      const win = await loadWindow({ account: 'u1' });
      await win.saveContent('x', 1);
      await win.enqueueAction({ thing: 't:1', url: '/api/t/1/' });
      vi.resetModules();
      return import('../src/offline/data/sessionHook');
    }

    it('removes the saved content when the end of the account is reported', async () => {
      const hook = await seededHook();
      await hook.reportOfflineAccountEnded();
      expectNothingSaved(fakes.idb.snapshot());
    });

    it('removes the saved content when another account is reported', async () => {
      const hook = await seededHook();
      await hook.reportOfflineAccount('u2');
      expectNothingSaved(fakes.idb.snapshot());
    });

    it('deletes the database when the data part cannot be loaded', async () => {
      const hook = await seededHook();
      vi.doMock('../src/offline/data/accountSession.js', () => { throw new Error('stale chunk'); });
      try {
        await hook.reportOfflineAccountEnded();
        expect(fakes.idb.exists()).toBe(false);
      } finally {
        vi.doUnmock('../src/offline/data/accountSession.js');
      }
    });
  });
});

describe('F07 refused session versus missing network', () => {
  const refused = [[401, { code: 'not_authenticated' }], [403, { code: 'not_authenticated' }]];
  const notRefused = [
    ['a proxy page behind 401', 401, '<html>sign in at the proxy</html>'],
    ['a bot check behind 403', 403, '<html>checking your browser</html>'],
    ['a permission failure', 403, { code: 'permission_denied' }],
    ['a server error', 503, { detail: 'down' }],
  ];

  it.each(refused)('removes everything when the server answers %i with not_authenticated', async (status, body) => {
    const win = await loadWindow({ account: 'u1' });
    setOnline(false);
    await win.saveContent('x', 1);
    await win.enqueueAction({ thing: 't:1', url: '/api/t/1/' });
    win.server.handler = () => reply(status, body);
    await expect(win.apiClient.get('/api/me/', { skipAuthRedirect: true })).rejects.toMatchObject({ response: { status } });
    await until(() => !fakes.idb.exists());
    expect(await win.getContent('x')).toBeNull();
  });

  it.each(notRefused)('keeps saved content and waiting actions for %s', async (_label, status, body) => {
    const win = await loadWindow({ account: 'u1' });
    setOnline(false);
    await win.saveContent('x', 1);
    await win.enqueueAction({ thing: 't:1', url: '/api/t/1/' });
    win.server.handler = () => reply(status, body);
    await expect(win.apiClient.get('/api/me/', { skipAuthRedirect: true })).rejects.toMatchObject({ response: { status } });
    await fakes.idb.idle();
    await realWait(30);
    expect((await win.getContent('x')).value).toBe(1);
    expect((await win.listWaitingActions()).actions).toHaveLength(1);
  });

  it('keeps saved content for a 401 that asks to sign in again, even with the code not_authenticated', async () => {
    const win = await loadWindow({ account: 'u1' });
    setOnline(false);
    await win.saveContent('x', 1);
    win.server.handler = () => reply(401, { code: 'not_authenticated', data: { flows: [{ id: 'reauthenticate' }] } });
    // `_reauthRetried` is the request after the password window was answered; no window is mounted here.
    await expect(win.apiClient.get('/api/me/', { skipAuthRedirect: true, _reauthRetried: true })).rejects.toMatchObject({ response: { status: 401 } });
    await fakes.idb.idle();
    await realWait(30);
    expect((await win.getContent('x')).value).toBe(1);
  });

  it('reads a body that is JSON text before it looks for a request to sign in again', async () => {
    const win = await loadWindow({ account: 'u1' });
    const refusal = (data, status = 401) => ({ response: { status, data } });
    const asText = (body) => JSON.stringify(body);
    expect(win.hook.isSessionRefusal(refusal(asText({ code: 'not_authenticated' })))).toBe(true);
    expect(win.hook.isSessionRefusal(refusal(asText({ code: 'not_authenticated', flows: [{ id: 'reauthenticate' }] })))).toBe(false);
    expect(win.hook.isSessionRefusal(refusal(asText({ data: { flows: [{ id: 'reauthenticate' }] }, code: 'not_authenticated' })))).toBe(false);
    expect(win.hook.isSessionRefusal(refusal({ code: 'not_authenticated', flows: [{ id: 'reauthenticate' }] }))).toBe(false);
  });

  it('does not read a request to confirm by code or with a second step as a refused session', async () => {
    const win = await loadWindow({ account: 'u1' });
    const refusal = (flows) => ({ response: { status: 401, data: { code: 'not_authenticated', data: { flows } } } });
    expect(win.hook.isSessionRefusal(refusal([{ id: 'reauthenticate_by_code', recipients: ['a@example.org'] }]))).toBe(false);
    expect(win.hook.isSessionRefusal(refusal([{ id: 'mfa_reauthenticate', types: ['totp'] }]))).toBe(false);
    // Control: the same body without a way to confirm is a refused session.
    expect(win.hook.isSessionRefusal(refusal([]))).toBe(true);
  });

  it('keeps everything when there is no answer at all', async () => {
    const win = await loadWindow({ account: 'u1' });
    setOnline(false);
    await win.saveContent('x', 1);
    win.server.handler = (request) => { throw networkError(request.config); };
    await expect(win.apiClient.get('/api/me/', { skipAuthRedirect: true })).rejects.toMatchObject({ code: 'ERR_NETWORK' });
    await fakes.idb.idle();
    await realWait(30);
    expect((await win.getContent('x')).value).toBe(1);
  });
});

describe('F07 the shared sign-in', () => {
  async function renderSignIn() {
    const { AuthContext, AuthProvider } = await import('../src/auth/AuthContext');
    const actions = {};
    function Probe() {
      const context = useContext(AuthContext);
      actions.login = context.login;
      actions.logout = context.logout;
      return React.createElement('span', { 'data-testid': 'state' }, context.loading ? 'loading' : (context.user ? `user:${context.user.id}` : 'nobody'));
    }
    render(React.createElement(AuthProvider, null, React.createElement(Probe)));
    return actions;
  }
  const failure = (response) => Object.assign(new Error('failed'), response ? { response } : {});

  beforeEach(() => {
    authApi.fetchAuthMethods.mockResolvedValue({});
    authApi.fetchCurrentUser.mockResolvedValue({ id: 1, first_name: 'Ada' });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // A sign-out that could not be sent leaves a mark in the storage; no test may inherit it.
    localStorage.clear();
    authApi.logoutSession.mockReset().mockResolvedValue('confirmed');
  });
  afterEach(() => localStorage.clear());

  it('removes everything at sign-out, also when the sign-out request cannot be sent', async () => {
    const win = await loadWindow({ account: '1' });
    await win.saveContent('x', 1);
    authApi.logoutSession.mockResolvedValue('not_reached');
    const actions = await renderSignIn();
    await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('user:1'));
    await act(async () => { await actions.logout(); });
    expect(fakes.idb.exists()).toBe(false);
    expect(screen.getByTestId('state').textContent).toBe('nobody');
  });

  it('removes what the previous person left when another person signs in', async () => {
    const win = await loadWindow({ account: '1' });
    await win.saveContent('x', 1);
    const actions = await renderSignIn();
    await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('user:1'));
    expect((await win.getContent('x')).value).toBe(1);
    await act(async () => { actions.login({ id: 2, first_name: 'Bo' }); });
    await until(() => !fakes.idb.exists() || fakes.idb.snapshot().content.length === 0);
    expect(await win.getContent('x')).toBeNull();
  });

  it('removes everything when the server answers the start with a refused session', async () => {
    const win = await loadWindow({ account: '1' });
    await win.saveContent('x', 1);
    authApi.fetchCurrentUser.mockRejectedValue(failure({ status: 401, data: { code: 'not_authenticated' } }));
    await renderSignIn();
    await until(() => !fakes.idb.exists());
  });

  it.each([
    ['another person', (gate) => gate.resolve({ id: 2, first_name: 'Bo' })],
    ['a refused session', (gate) => gate.reject(failure({ status: 401, data: { code: 'not_authenticated' } }))],
  ])('changes nothing when a stale answer of the start arrives after the sign-in went away: %s', async (_label, answer) => {
    const win = await loadWindow({ account: '1' });
    await win.saveContent('x', 1);
    const gate = deferred();
    authApi.fetchCurrentUser.mockReturnValue(gate.promise);
    await renderSignIn();
    cleanup();
    answer(gate);
    await realWait(30);
    await fakes.idb.idle();
    expect((await win.getContent('x')).value).toBe(1);
  });

  it.each([
    ['no answer', undefined],
    ['a server error', { status: 502, data: '<html>bad gateway</html>' }],
    ['a proxy page behind 403', { status: 403, data: '<html>checking your browser</html>' }],
    ['a proxy page behind 401', { status: 401, data: '<html>sign in at the proxy</html>' }],
  ])('keeps saved content when the start gets %s', async (_label, response) => {
    const win = await loadWindow({ account: '1' });
    await win.saveContent('x', 1);
    authApi.fetchCurrentUser.mockRejectedValue(failure(response));
    await renderSignIn();
    await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('nobody'));
    await fakes.idb.idle();
    await realWait(30);
    expect(fakes.idb.exists()).toBe(true);
    expect((await win.getContent('x')).value).toBe(1);
  });
});

describe('F01 nothing happens without switching it on', () => {
  it('makes no request and opens no storage when the shared sign-in reports a person and nothing is saved', async () => {
    const win = await loadWindow();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await win.hook.reportOfflineAccount('7');
    expect(fakes.channels.messages).toEqual([]);
    await win.hook.reportOfflineAccountEnded();
    expect(fakes.idb.calls).toEqual([]);
    expect(fakes.caches.log).toEqual([]);
    // Only the end of an account is announced, so another window that knows it stops saving.
    expect(fakes.channels.messages.map((message) => message.data)).toEqual([{ type: 'removed' }]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(win.server.requests).toEqual([]);
    expect(localStorage.length).toBe(0);
  });
});
