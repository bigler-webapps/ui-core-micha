import { useEffect, useState } from 'react';

/**
 * Runs `load()` for the request named by `requestKey` and says where it stands:
 * `{ status: 'idle' | 'loading' | 'ready' | 'error', data, retry }`.
 * `requestKey` must encode everything `load` depends on; a new key is `loading` at once, so the answer of an
 * earlier key is never shown under a newer one and a late answer is dropped. A `null` key is `idle`.
 */
export function useActivityRequest(requestKey, load) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: null });
  const key = requestKey === null ? null : `${attempt}:${requestKey}`;

  useEffect(() => {
    if (key === null) return undefined;
    let current = true;
    load().then(
      (data) => { if (current) setResult({ key, status: 'ready', data }); },
      () => { if (current) setResult({ key, status: 'error' }); },
    );
    return () => { current = false; };
    // `requestKey` stands for everything `load` closes over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (key === null) return { status: 'idle', data: null, retry: () => {} };
  const retry = () => setAttempt((count) => count + 1);
  if (result.key !== key) return { status: 'loading', data: null, retry };
  return { status: result.status, data: result.data ?? null, retry };
}
