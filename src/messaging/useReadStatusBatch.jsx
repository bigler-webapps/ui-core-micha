import { createContext, useEffect, useMemo, useRef, useState } from 'react';

import * as fallbackApi from './api';

const BATCH_SIZE = 100;
const BATCH_DELAY_MS = 50;

/**
 * `{ supported, statuses }` of the surrounding timeline. `supported === false` means
 * the server has no batch call: a ReadTicks then asks for its own message, as before.
 */
export const ReadStatusContext = createContext(null);

/** One batched read-status request for the messages of a timeline, not one per message and render. */
export function useReadStatusBatch({ conversationId, messageIds, stamp, enabled, api = fallbackApi }) {
  const apiRef = useRef(api);
  apiRef.current = api;
  const dataRef = useRef({ key: null, supported: null, statuses: {}, stamp: null });
  const [version, setVersion] = useState(0);
  const idsKey = messageIds.join(',');

  useEffect(() => {
    if (dataRef.current.key !== conversationId) dataRef.current = { key: conversationId, supported: null, statuses: {}, stamp };
    const current = dataRef.current;
    if (!enabled || current.supported === false) return undefined;
    // An api without the batch call behaves like an older server: ReadTicks ask one by one.
    if (typeof apiRef.current?.getReadStatusBatch !== 'function') { current.supported = false; setVersion((count) => count + 1); return undefined; }
    // The stamp counts as handled only once its answer is here: a request cancelled by a
    // new message must not leave old numbers behind.
    const stampChanged = current.stamp !== stamp;
    // A read mark only moves forward: a message everybody has read is never asked again.
    const wanted = messageIds.filter((id) => {
      const known = current.statuses[id];
      return !known || (stampChanged && !known.all_read);
    });
    if (!wanted.length) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const api = apiRef.current;
      for (let start = 0; start < wanted.length; start += BATCH_SIZE) {
        try {
          const result = await api.getReadStatusBatch(wanted.slice(start, start + BATCH_SIZE));
          if (cancelled || dataRef.current !== current) return;
          current.supported = true;
          current.statuses = { ...current.statuses, ...result };
          setVersion((count) => count + 1);
        } catch (error) {
          if (cancelled || dataRef.current !== current) return;
          if ([404, 405, 501].includes(error?.response?.status)) { current.supported = false; setVersion((count) => count + 1); }
          return;
        }
      }
      current.stamp = stamp;
    }, BATCH_DELAY_MS);
    return () => { cancelled = true; clearTimeout(timer); };
  // messageIds is represented by idsKey
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, idsKey, stamp, enabled]);

  return useMemo(
    () => ({ supported: dataRef.current.supported, statuses: dataRef.current.statuses }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version, conversationId],
  );
}
