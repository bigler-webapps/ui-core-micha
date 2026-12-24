// The stored side of the action queue (F08): waiting actions and ended results of the one account.
// An action leaves the queue only together with its result, in one transaction, so a window that closes in the
// middle of a send loses nothing: the action is still there and is sent again with the same id.

import { readAs, request, writeAs } from './database';

const MAX_RESULTS = 200;

/** Adds an action; waiting actions on the same thing are replaced by it. Resolves to the number it replaced. */
export function addAction(session, entry) {
  return writeAs(session, ['queue'], async (tx) => {
    const store = tx.objectStore('queue');
    const same = await request(store.index('byThing').getAllKeys(entry.thing));
    await Promise.all(same.map((key) => request(store.delete(key))));
    await request(store.add(entry));
    return same.length;
  });
}

/** All waiting actions of the account in the order they were queued. */
export async function readWaiting(session) {
  const entries = await readAs(session, ['queue'], (tx) => request(tx.objectStore('queue').getAll()));
  return entries.filter((entry) => entry.account === session.account);
}

/**
 * Ends the waiting of an action and keeps its result. Resolves to the result, or `null` when the action is no
 * longer waiting (replaced by a newer one on the same thing, or sent by another window).
 */
export function finishAction(session, entry, outcome) {
  return writeAs(session, ['queue', 'results'], async (tx) => {
    const queue = tx.objectStore('queue');
    const current = await request(queue.get(entry.seq));
    if (!current || current.id !== entry.id) return null;
    await request(queue.delete(entry.seq));
    const result = {
      id: entry.id,
      account: entry.account,
      thing: entry.thing,
      status: outcome.status,
      httpStatus: outcome.httpStatus,
      detail: outcome.detail ?? null,
      time: entry.time,
      endedAt: Date.now(),
    };
    const results = tx.objectStore('results');
    await request(results.put(result));
    const all = await request(results.getAll());
    if (all.length > MAX_RESULTS) {
      const oldest = all.sort((a, b) => a.endedAt - b.endedAt).slice(0, all.length - MAX_RESULTS);
      await Promise.all(oldest.map((old) => request(results.delete(old.id))));
    }
    return result;
  });
}

/** Notes a failed attempt on a waiting action that stays in the queue. */
export function noteAttempt(session, entry, lastStatus) {
  return writeAs(session, ['queue'], async (tx) => {
    const store = tx.objectStore('queue');
    const current = await request(store.get(entry.seq));
    if (!current || current.id !== entry.id) return;
    await request(store.put({ ...current, attempts: (current.attempts || 0) + 1, lastStatus }));
  });
}

/** The ended results of the account that the app has not acknowledged yet, oldest first. */
export async function readResults(session) {
  const results = await readAs(session, ['results'], (tx) => request(tx.objectStore('results').getAll()));
  return results.filter((result) => result.account === session.account).sort((a, b) => a.endedAt - b.endedAt);
}

/** Forgets one ended result. */
export function deleteResult(session, id) {
  return writeAs(session, ['results'], (tx) => request(tx.objectStore('results').delete(id)));
}
