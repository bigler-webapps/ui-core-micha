import { useCallback, useRef, useState } from 'react';

/**
 * Unrevisioned choice changes on their way to the server. The changes of one chat are stored one after another, and
 * `pending[chatId]` is the latest requested choice until all of them are answered: the next change builds on it.
 * Afterwards the chat's own choice, taken from the server's answers, counts again.
 */
export function usePendingChoices() {
  const [pending, setPending] = useState({});
  const queues = useRef(new Map()); // chat id -> { tail, open }

  const reset = useCallback(() => { queues.current.clear(); setPending({}); }, []);

  const enqueue = useCallback((chatId, choice, store) => {
    const key = String(chatId);
    const queue = queues.current.get(key) || { tail: Promise.resolve(), open: 0 };
    queues.current.set(key, queue);
    queue.open += 1;
    setPending((current) => ({ ...current, [key]: choice }));
    const stored = queue.tail.then(store);
    queue.tail = stored.catch(() => {}); // a refused change must not hold up the next one
    return stored.finally(() => {
      queue.open -= 1;
      if (queue.open || queues.current.get(key) !== queue) return;
      queues.current.delete(key);
      setPending(({ [key]: _done, ...rest }) => rest);
    });
  }, []);

  return { pending, enqueue, reset };
}
