// @vitest-environment jsdom
// F08: the queue of waiting actions.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { deferred, installBrowserFakes, loadWindow, networkError, realWait, removeBrowserFakes, reply, setOnline } from './offlineTestKit';

let fakes;
const T0 = new Date('2026-03-05T10:00:00Z');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const answered = (answer = 'applied', repeated = false) => reply(200, { answer, repeated });
const down = (request) => { throw networkError(request.config); };

async function until(check) {
  for (let i = 0; i < 400; i += 1) { if (await check()) return; await realWait(5); }
  throw new Error('condition not reached');
}
const queue = (win, thing, extra = {}) => win.enqueueAction({ thing, url: `/api/${thing.replace(':', '/')}/`, data: { thing }, ...extra });
const send = (win) => { setOnline(true); return win.flushQueue(); };
const waitingIds = async (win) => (await win.listWaitingActions()).actions.map((action) => action.id);

beforeEach(() => {
  fakes = installBrowserFakes();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(T0);
  setOnline(false);
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  removeBrowserFakes();
});

describe('F08 an action waits', () => {
  it('waits with id, time and what it changes', async () => {
    const win = await loadWindow({ account: 'u1' });
    const acted = new Date('2026-03-05T09:30:00Z');
    const result = await win.enqueueAction({ thing: 'task:1', url: '/api/tasks/1/done/', method: 'post', data: { done: true }, params: { v: 2 }, time: acted });
    expect(result).toMatchObject({ queued: true, evicted: [] });
    expect(result.id).toMatch(UUID);
    expect(result.time).toMatch(ISO);
    expect(Date.parse(result.time)).toBe(acted.getTime());
    const waiting = await win.listWaitingActions();
    expect(waiting.account).toBe('u1');
    expect(waiting.actions).toHaveLength(1);
    expect(waiting.actions[0]).toMatchObject({ id: result.id, thing: 'task:1', method: 'POST', url: '/api/tasks/1/done/', data: { done: true }, params: { v: 2 }, time: result.time });
    expect(await win.getQueueCount()).toEqual({ account: 'u1', count: 1 });
    expect(win.server.requests).toEqual([]);
  });

  it('takes the device clock as the time of the action when the app gives none, and refuses a wrong call', async () => {
    const win = await loadWindow({ account: 'u1' });
    const result = await queue(win, 'task:1');
    expect(Date.parse(result.time)).toBe(T0.getTime());
    await expect(win.enqueueAction({ url: '/api/x/' })).rejects.toThrow(TypeError);
    await expect(win.enqueueAction({ thing: 'x' })).rejects.toThrow(TypeError);
    await expect(win.enqueueAction({ thing: 'x', url: '/api/x/', time: 'not a time' })).rejects.toThrow(TypeError);
  });

  it.each([
    'https://other.example/api/x/', '//other.example/api/x/', '/\\other.example/', '/api\\x/', 'api/x/', '/api/x/\n', '/api/\u0000x/',
  ])('refuses the url %j: only a path of the own origin is sent with the session cookie', async (url) => {
    const win = await loadWindow({ account: 'u1' });
    await expect(win.enqueueAction({ thing: 'x', url })).rejects.toThrow(TypeError);
    expect((await win.listWaitingActions()).actions).toEqual([]);
  });

  it('survives closing the app: a window opened later has the same actions and sends them with the same ids', async () => {
    const first = await loadWindow({ account: 'u1' });
    const a = await queue(first, 'task:1');
    const b = await queue(first, 'task:2');
    const reopened = await loadWindow({ account: 'u1' });
    expect(await waitingIds(reopened)).toEqual([a.id, b.id]);
    await send(reopened);
    expect(reopened.server.requests.map((request) => request.id)).toEqual([a.id, b.id]);
  });

  it('is sent again with the same id when the window closed in the middle of a send', async () => {
    const first = await loadWindow({ account: 'u1' });
    const action = await queue(first, 'task:1');
    first.server.handler = () => new Promise(() => {});
    setOnline(true);
    first.flushQueue();
    await until(() => first.server.requests.length === 1);
    fakes.locks.forceRelease('ucm-offline-queue');
    vi.setSystemTime(T0.getTime() + 5000);

    const second = await loadWindow({ account: 'u1' });
    expect(await waitingIds(second)).toEqual([action.id]);
    await second.flushQueue();
    expect(second.server.requests).toHaveLength(1);
    expect(second.server.requests[0].id).toBe(action.id);
    expect(second.server.requests[0].deviceTime).not.toBe(first.server.requests[0].deviceTime);
    expect(await waitingIds(second)).toEqual([]);
  });
});

describe('F08 sending', () => {
  it('sends in the order of queueing, one after the other', async () => {
    const win = await loadWindow({ account: 'u1' });
    for (const thing of ['a:1', 'b:1', 'c:1']) await queue(win, thing);
    let active = 0;
    let most = 0;
    win.server.handler = async () => { active += 1; most = Math.max(most, active); await realWait(3); active -= 1; return answered(); };
    expect(await send(win)).toEqual({ sent: 3, remaining: 0, stopped: null });
    expect(win.server.requests.map((request) => request.body.thing)).toEqual(['a:1', 'b:1', 'c:1']);
    expect(win.server.requests.map((request) => `${request.method} ${request.url}`)).toEqual(['POST /api/a/1/', 'POST /api/b/1/', 'POST /api/c/1/']);
    expect(most).toBe(1);
  });

  it('does not send while the device is offline, and starts by itself when the network is back', async () => {
    const win = await loadWindow({ account: 'u1' });
    await queue(win, 'a:1');
    expect(await win.flushQueue()).toMatchObject({ sent: 0, stopped: 'offline' });
    expect(win.server.requests).toEqual([]);
    const stop = win.startQueueSync();
    try {
      expect(win.startQueueSync()).toBe(stop);
      await realWait(20);
      expect(win.server.requests).toEqual([]);
      setOnline(true);
      window.dispatchEvent(new Event('online'));
      await until(() => win.server.requests.length === 1);
      await until(async () => (await win.getQueueCount()).count === 0);

      await queue(win, 'b:1');
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
      await until(() => win.server.requests.length === 2);
    } finally {
      stop();
      delete document.visibilityState;
    }
    setOnline(false);
    await queue(win, 'c:1');
    setOnline(true);
    window.dispatchEvent(new Event('online'));
    await realWait(40);
    expect(win.server.requests).toHaveLength(2);
  });

  it('sends by itself soon after queueing when the device is online', async () => {
    const win = await loadWindow({ account: 'u1' });
    setOnline(true);
    await queue(win, 'a:1');
    await vi.advanceTimersByTimeAsync(0);
    await until(() => win.server.requests.length === 1);
  });

  it('sends by one window only', async () => {
    const a = await loadWindow({ account: 'u1' });
    const b = await loadWindow({ account: 'u1' });
    for (const thing of ['a:1', 'b:1', 'c:1']) await queue(a, thing);
    const slow = async () => { await realWait(3); return answered(); };
    a.server.handler = slow;
    b.server.handler = slow;
    setOnline(true);
    const outcomes = await Promise.all([a.flushQueue(), b.flushQueue()]);
    expect(outcomes.filter((outcome) => outcome.stopped === 'locked')).toHaveLength(1);
    expect(outcomes.filter((outcome) => outcome.sent === 3)).toHaveLength(1);
    const ids = [...a.server.requests, ...b.server.requests].map((request) => request.id);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
  });

  it('shares one pass between several calls of one window', async () => {
    const win = await loadWindow({ account: 'u1' });
    await queue(win, 'a:1');
    setOnline(true);
    const [one, two] = await Promise.all([win.flushQueue(), win.flushQueue()]);
    expect(one).toBe(two);
    expect(win.server.requests).toHaveLength(1);
  });

  it('does not send for somebody else or for nobody', async () => {
    const win = await loadWindow({ account: 'u1' });
    await queue(win, 'a:1');
    await win.setOfflineAccount('u2');
    expect((await win.listWaitingActions()).actions).toEqual([]);
    expect(await send(win)).toMatchObject({ sent: 0 });
    await win.removeOfflineData();
    expect(await send(win)).toMatchObject({ sent: 0 });
    expect(win.server.requests).toEqual([]);
  });

  it('asks the sign-in who is signed in before it sends when the window was not told yet', async () => {
    const first = await loadWindow({ account: 'u1' });
    const action = await queue(first, 'a:1');
    const win = await loadWindow();
    let asked = 0;
    win.hook.registerOfflineSessionProbe(async () => { asked += 1; await win.hook.reportOfflineAccount('u1'); });
    expect(await send(win)).toMatchObject({ sent: 1 });
    expect(asked).toBe(1);
    expect(win.server.requests[0].id).toBe(action.id);
  });

  it('keeps everything and sends nothing when that question gets no answer', async () => {
    const first = await loadWindow({ account: 'u1' });
    await queue(first, 'a:1');
    const win = await loadWindow();
    win.hook.registerOfflineSessionProbe(async () => { throw networkError({}); });
    expect(await send(win)).toMatchObject({ sent: 0, remaining: 1, stopped: 'network' });
    expect(win.server.requests).toEqual([]);
    expect((await win.listWaitingActions()).actions).toHaveLength(1);
  });

  it('asks the server in every pass while an action waits, also when the account is known', async () => {
    const win = await loadWindow({ account: 'u1' });
    let asked = 0;
    win.hook.registerOfflineSessionProbe(async () => { asked += 1; });
    await send(win);
    expect(asked).toBe(0);
    await queue(win, 'a:1');
    await send(win);
    expect(asked).toBe(1);
    await queue(win, 'b:1');
    await send(win);
    expect(asked).toBe(2);
    expect(win.server.requests).toHaveLength(2);
  });

  it('sends nothing when the server says that another person is signed in, and keeps nothing of the former one', async () => {
    const win = await loadWindow({ account: 'u1' });
    await queue(win, 'a:1');
    win.hook.registerOfflineSessionProbe(async () => { await win.hook.reportOfflineAccount('u2'); });
    expect(await send(win)).toMatchObject({ sent: 0, stopped: 'account' });
    expect(win.server.requests).toEqual([]);
    expect((await win.listWaitingActions()).actions).toEqual([]);
  });

  it.each([
    ['no response', () => networkError({}), 'network'],
    ['a server error', () => Object.assign(new Error('bad gateway'), { response: { status: 502, headers: {} } }), 'transient'],
  ])('sends nothing in this pass when the question failed with %s, and asks again later', async (_label, failure, stopped) => {
    const win = await loadWindow({ account: 'u1' });
    const action = await queue(win, 'a:1');
    let broken = true;
    win.hook.registerOfflineSessionProbe(async () => { if (broken) throw failure(); });
    expect(await send(win)).toMatchObject({ sent: 0, remaining: 1, stopped });
    expect(win.server.requests).toEqual([]);
    expect(await waitingIds(win)).toEqual([action.id]);
    broken = false;
    await vi.advanceTimersByTimeAsync(300_000);
    await until(() => win.server.requests.length === 1);
  });

  it('starts one further pass when a send is asked for while a pass runs', async () => {
    const win = await loadWindow({ account: 'u1' });
    await queue(win, 'a:1');
    const gate = deferred();
    let calls = 0;
    win.server.handler = () => { calls += 1; return calls === 1 ? gate.promise : answered(); };
    const pass = send(win);
    await until(() => win.server.requests.length === 1);
    expect(win.flushQueue()).toBe(pass);
    gate.resolve(reply(200, { answer: 'maybe' }));
    await pass;
    expect(win.server.requests).toHaveLength(2);
    expect(await waitingIds(win)).toEqual([]);
  });

  it('reports the number that waits when the question about who is signed in fails before sending', async () => {
    const win = await loadWindow({ account: 'u1' });
    await queue(win, 'a:1');
    await queue(win, 'b:1');
    win.hook.registerOfflineSessionProbe(async () => { throw networkError({}); });
    expect(await send(win)).toMatchObject({ sent: 0, remaining: 2, stopped: 'network' });
    expect(win.server.requests).toEqual([]);
  });

  it('does not start a further pass for a call made during a pass that stopped on a failure', async () => {
    const win = await loadWindow({ account: 'u1' });
    await queue(win, 'a:1');
    const gate = deferred();
    win.server.handler = () => gate.promise;
    const pass = send(win);
    await until(() => win.server.requests.length === 1);
    expect(win.flushQueue()).toBe(pass);
    win.server.handler = down;
    gate.reject(networkError({}));
    expect(await pass).toMatchObject({ sent: 0, remaining: 1, stopped: 'network' });
    await realWait(30);
    expect(win.server.requests).toHaveLength(1);
  });

  it('sends nothing and removes everything when that question is answered with a refused session', async () => {
    const first = await loadWindow({ account: 'u1' });
    await queue(first, 'a:1');
    const win = await loadWindow();
    win.hook.registerOfflineSessionProbe(async () => { await win.hook.reportOfflineAccountEnded(); });
    expect(await send(win)).toMatchObject({ sent: 0 });
    expect(win.server.requests).toEqual([]);
    expect(fakes.idb.exists() ? fakes.idb.snapshot().queue : []).toEqual([]);
  });
});

describe('F08 what the server answers', () => {
  it.each([
    ['applied', false], ['applied', true], ['overtaken', false], ['overtaken', true],
    ['refused', false], ['refused', true], ['gone', false], ['gone', true],
  ])('ends the waiting for %s (repeated: %s) and never sends it again', async (answer, repeated) => {
    const win = await loadWindow({ account: 'u1' });
    const action = await queue(win, 'task:1');
    win.server.handler = () => answered(answer, repeated);
    expect(await send(win)).toMatchObject({ sent: 1, remaining: 0, stopped: null });
    expect(await win.getQueueCount()).toEqual({ account: 'u1', count: 0 });
    expect(await win.listQueueResults()).toEqual([expect.objectContaining({ id: action.id, thing: 'task:1', status: answer })]);
    await vi.advanceTimersByTimeAsync(600_000);
    await send(win);
    expect(win.server.requests).toHaveLength(1);
  });

  it('tells the app: a result for each ended action, a changed count, and forgets a result once it was shown', async () => {
    const win = await loadWindow({ account: 'u1' });
    const events = [];
    win.subscribeQueue((event) => events.push(event));
    const action = await queue(win, 'task:1');
    win.server.handler = () => answered('refused');
    await send(win);
    expect(events).toContainEqual(expect.objectContaining({ type: 'result', result: expect.objectContaining({ id: action.id, status: 'refused' }) }));
    await until(() => events.some((event) => event.type === 'changed' && event.count === 0));
    await win.acknowledgeQueueResult(action.id);
    expect(await win.listQueueResults()).toEqual([]);
  });

  it.each([
    ['a page of a proxy', '<html>captive portal</html>'],
    ['an answer that is none of the four', { answer: 'maybe' }],
    ['an empty body', ''],
  ])('keeps an action waiting when a 200 carries %s instead of an answer', async (_label, body) => {
    const win = await loadWindow({ account: 'u1' });
    const action = await queue(win, 'task:1');
    win.server.handler = () => reply(200, body);
    await send(win);
    expect(await waitingIds(win)).toEqual([action.id]);
    expect(await win.listQueueResults()).toEqual([]);
  });

  it('does not retry a 400, and goes on with the next action', async () => {
    const win = await loadWindow({ account: 'u1' });
    const bad = await queue(win, 'bad:1');
    await queue(win, 'good:1');
    win.server.handler = (request) => (request.body.thing === 'bad:1' ? reply(400, { detail: 'invalid' }) : answered());
    expect(await send(win)).toMatchObject({ sent: 2, remaining: 0 });
    expect(await win.listQueueResults()).toEqual(expect.arrayContaining([expect.objectContaining({ id: bad.id, httpStatus: 400 })]));
    expect((await win.listQueueResults()).find((result) => result.id === bad.id).status).not.toBe('applied');
    await vi.advanceTimersByTimeAsync(600_000);
    await send(win);
    expect(win.server.requests.filter((request) => request.body.thing === 'bad:1')).toHaveLength(1);
  });

  it('removes everything when the answer is a refused session', async () => {
    const win = await loadWindow({ account: 'u1' });
    await win.saveContent('x', 1);
    await queue(win, 'task:1');
    win.server.handler = () => reply(401, { code: 'not_authenticated' });
    await send(win);
    await until(() => !fakes.idb.exists());
    expect(win.server.requests).toHaveLength(1);
  });

  it.each([
    ['a proxy page behind 403', 403, '<html>checking your browser</html>'],
    ['a proxy page behind 401', 401, '<html>sign in at the proxy</html>'],
  ])('keeps the action and the saved content for %s', async (_label, status, body) => {
    const win = await loadWindow({ account: 'u1' });
    await win.saveContent('x', 1);
    const action = await queue(win, 'task:1');
    win.server.handler = () => reply(status, body);
    await send(win);
    await fakes.idb.idle();
    await realWait(30);
    expect(await waitingIds(win)).toEqual([action.id]);
    expect((await win.getContent('x')).value).toBe(1);
  });
});

describe('F08 when sending fails', () => {
  it('keeps the action and tries it again with the same id, later actions wait behind it', async () => {
    const win = await loadWindow({ account: 'u1' });
    const first = await queue(win, 'a:1');
    const second = await queue(win, 'b:1');
    const events = [];
    win.subscribeQueue((event) => events.push(event.type));
    win.server.handler = down;
    expect(await send(win)).toMatchObject({ sent: 0, remaining: 2, stopped: 'network' });
    expect(win.server.requests).toHaveLength(1);
    expect(events).toContain('network-failure');
    expect(await waitingIds(win)).toEqual([first.id, second.id]);

    win.server.handler = () => answered();
    await send(win);
    expect(win.server.requests.map((request) => request.id)).toEqual([first.id, first.id, second.id]);
    expect(events).toContain('network-restored');
  });

  it.each([429, 500, 502, 503])('keeps the action after a %i and sends it again later with the same id', async (status) => {
    const win = await loadWindow({ account: 'u1' });
    const action = await queue(win, 'a:1');
    win.server.handler = () => reply(status, { detail: 'later' });
    expect(await send(win)).toMatchObject({ sent: 0, remaining: 1, stopped: 'transient' });
    expect(await waitingIds(win)).toEqual([action.id]);
    expect(await win.listQueueResults()).toEqual([]);

    win.server.handler = () => answered();
    await vi.advanceTimersByTimeAsync(300_000);
    await until(() => win.server.requests.length === 2);
    expect(win.server.requests.map((request) => request.id)).toEqual([action.id, action.id]);
    await until(async () => (await win.getQueueCount()).count === 0);
  });

  it('sends the same id and the time of the action with every try, and the device clock of each send', async () => {
    const win = await loadWindow({ account: 'u1' });
    const acted = new Date('2026-03-05T08:30:00Z');
    const action = await queue(win, 'a:1', { time: acted });
    win.server.handler = () => reply(503, {});
    await send(win);
    vi.setSystemTime(T0.getTime() + 7000);
    win.server.handler = () => answered();
    await send(win);

    const [one, two] = win.server.requests;
    expect(one.id).toMatch(UUID);
    expect(one.id).toBe(action.id);
    expect(two.id).toBe(action.id);
    expect(one.actionTime).toMatch(ISO);
    expect(one.deviceTime).toMatch(ISO);
    expect(Date.parse(one.actionTime)).toBe(acted.getTime());
    expect(two.actionTime).toBe(one.actionTime);
    expect(Date.parse(one.deviceTime)).toBe(T0.getTime());
    expect(Date.parse(two.deviceTime)).toBe(T0.getTime() + 7000);
  });

  it('stops a send that is running when everything is removed, and writes nothing afterwards', async () => {
    const win = await loadWindow({ account: 'u1' });
    await queue(win, 'a:1');
    const gate = deferred();
    win.server.handler = () => gate.promise;
    const pass = send(win);
    await until(() => win.server.requests.length === 1);
    await win.removeOfflineData();
    await expect(pass).resolves.toMatchObject({ stopped: 'removed' });
    expect(win.server.requests[0].config.signal.aborted).toBe(true);
    expect(fakes.idb.snapshot()).toBeNull();
  });

  it('ignores an answer that arrives after the removal', async () => {
    const win = await loadWindow({ account: 'u1' });
    await queue(win, 'a:1');
    win.server.ignoreAbort = true;
    const gate = deferred();
    win.server.handler = () => gate.promise;
    const pass = send(win);
    await until(() => win.server.requests.length === 1);
    await win.removeOfflineData();
    gate.resolve(answered());
    await pass;
    await fakes.idb.idle();
    expect(fakes.idb.snapshot()).toBeNull();
    expect(await win.listQueueResults()).toEqual([]);
  });
});

describe('F08 two actions on the same thing', () => {
  it('become the last one, with a new id', async () => {
    const win = await loadWindow({ account: 'u1' });
    const first = await queue(win, 'task:1', { data: { done: true } });
    const other = await queue(win, 'task:2');
    const last = await queue(win, 'task:1', { data: { done: false } });
    expect(last.id).not.toBe(first.id);
    const waiting = (await win.listWaitingActions()).actions;
    expect(waiting.map((action) => action.id)).toEqual([other.id, last.id]);
    expect(waiting[1].data).toEqual({ done: false });
    await send(win);
    expect(win.server.requests.map((request) => request.id)).toEqual([other.id, last.id]);
    expect(win.server.requests.map((request) => request.id)).not.toContain(first.id);
  });

  it('become the last one also after the first was already tried, and the first id is never sent again', async () => {
    const win = await loadWindow({ account: 'u1' });
    const first = await queue(win, 'task:1', { data: { n: 1 } });
    win.server.handler = down;
    await send(win);
    expect(win.server.requests.map((request) => request.id)).toEqual([first.id]);
    setOnline(false);
    const last = await queue(win, 'task:1', { data: { n: 2 } });
    expect(last.id).not.toBe(first.id);
    expect(await win.getQueueCount()).toEqual({ account: 'u1', count: 1 });
    win.server.handler = () => answered();
    await send(win);
    expect(win.server.requests.map((request) => request.id)).toEqual([first.id, last.id]);
    expect(win.server.requests[1].body).toEqual({ n: 2 });
    expect(win.server.requests[1].actionTime).toBe(last.time);
  });

  it('gives no result for the old id when the thing is queued again while the first is being sent', async () => {
    const win = await loadWindow({ account: 'u1' });
    const first = await queue(win, 'task:1', { data: { n: 1 } });
    const gate = deferred();
    let calls = 0;
    win.server.handler = () => { calls += 1; return calls === 1 ? gate.promise : answered(); };
    const pass = send(win);
    await until(() => win.server.requests.length === 1);
    const second = await queue(win, 'task:1', { data: { n: 2 } });
    expect(second.id).not.toBe(first.id);
    gate.resolve(reply(200, { answer: 'refused' }));
    await pass;
    await until(async () => (await win.getQueueCount()).count === 0);
    expect(win.server.requests.map((request) => request.id)).toEqual([first.id, second.id]);
    const resultIds = (await win.listQueueResults()).map((result) => result.id);
    expect(resultIds).not.toContain(first.id);
    expect(resultIds).toEqual([second.id]);
  });

  it('is a new action once the earlier one ended', async () => {
    const win = await loadWindow({ account: 'u1' });
    const first = await queue(win, 'task:1');
    await send(win);
    setOnline(false);
    const again = await queue(win, 'task:1');
    expect(again.id).not.toBe(first.id);
    expect((await win.getQueueCount()).count).toBe(1);
  });
});

describe('F06 queueing without room', () => {
  const big = (size) => 'x'.repeat(size);

  it('removes low-priority content to make room and reports it in evicted', async () => {
    const win = await loadWindow({ account: 'u1' });
    // The action (its data plus the entry around it) is larger than the free room and smaller than what `low` frees.
    await win.saveContent('low', big(2000), { priority: 0 });
    fakes.idb.setQuota(fakes.idb.usedBytes() + 100);
    expect(await queue(win, 'a:1', { data: big(400) })).toMatchObject({ queued: true, evicted: ['low'] });
    expect(await win.getContent('low')).toBeNull();
    expect((await win.getQueueCount()).count).toBe(1);
  });

  it('says quota when there is nothing to remove', async () => {
    const win = await loadWindow({ account: 'u1' });
    await queue(win, 'a:1');
    fakes.idb.setQuota(fakes.idb.usedBytes() + 100);
    expect(await queue(win, 'b:1', { data: big(400) })).toMatchObject({ queued: false, reason: 'quota', evicted: [] });
    expect(await waitingIds(win)).toHaveLength(1);
  });
});

describe('F08 across windows', () => {
  it('tells another window that the waiting actions changed', async () => {
    const a = await loadWindow({ account: 'u1' });
    const b = await loadWindow({ account: 'u1' });
    const events = [];
    b.subscribeQueue((event) => events.push(event));
    await queue(a, 'task:1');
    await until(() => events.some((event) => event.type === 'changed' && event.count === 1));
    expect(await b.getQueueCount()).toEqual({ account: 'u1', count: 1 });
  });
});
