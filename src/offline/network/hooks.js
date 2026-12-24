// What each part of a page can ask (F09): is there a network, how old is my content, how many actions wait.
// Each hook watches only while a component uses it; nothing runs for an app that never calls them.

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { getQueueCount, listContent, subscribeContent, subscribeQueue } from '../data';
import { isNetworkUp, subscribeNetwork } from './networkState';

const serverSnapshot = () => true;

/**
 * Whether there is a network. A missing answer counts as well as what the device reports, and a short gap does not
 * flip it. The first render already knows what the device reports.
 * @returns {boolean}
 */
export function useOnline() {
  return useSyncExternalStore(subscribeNetwork, isNetworkUp, serverSnapshot);
}

function useLatest(value) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

function useRefreshed(read, initial, subscribeTo, key) {
  const [value, setValue] = useState(initial);
  const readRef = useLatest(read);
  useEffect(() => {
    let alive = true;
    let latest = 0;
    const refresh = () => {
      latest += 1;
      const mine = latest;
      readRef.current().then((next) => {
        // Only the latest read may set state: an older one that resolves late must not overwrite newer state.
        if (alive && mine === latest) setValue(next);
      }, () => {});
    };
    refresh();
    const stops = subscribeTo(refresh);
    return () => {
      alive = false;
      stops();
    };
  }, [key, readRef, subscribeTo]);
  return value;
}

function subscribeQueueChanges(refresh) {
  return subscribeQueue((event) => {
    if (event.type === 'changed' || event.type === 'result') refresh();
  });
}

/**
 * How many actions wait to be sent for the signed-in person. Follows the queue, also changes made in another window.
 * @returns {number}
 */
export function useWaitingCount() {
  return useRefreshed(
    async () => (await getQueueCount()).count,
    0,
    subscribeQueueChanges,
    'waiting',
  );
}

function subscribeContentChanges(refresh) {
  const stopContent = subscribeContent(refresh);
  const stopNetwork = subscribeNetwork(refresh);
  return () => {
    stopContent();
    stopNetwork();
  };
}

const NO_NAMES = [];

/**
 * How old the saved content is, so a page can say "from 14:03". With names it is the oldest of those pieces (the page
 * is only as new as its oldest piece), without names the oldest saved piece. Needs no network.
 * @param {string|string[]} [names] The pieces this part of the page shows.
 * @returns {{ savedAt: number|null, ageMs: number|null }} `savedAt` in milliseconds since the epoch; both `null` when
 *   nothing of it is saved.
 */
export function useContentAge(names) {
  const list = names === undefined ? NO_NAMES : [].concat(names);
  const key = `content:${list.join('\u0000')}`;
  const savedAt = useRefreshed(async () => {
    const listed = await listContent();
    const times = listed
      .filter((piece) => !list.length || list.includes(piece.name))
      .map((piece) => piece.savedAt);
    return times.length ? Math.min(...times) : null;
  }, null, subscribeContentChanges, key);
  return { savedAt, ageMs: savedAt === null ? null : Math.max(0, Date.now() - savedAt) };
}
