import { useEffect, useState } from 'react';

export function useAdminData(read, enabled = true) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    let current = true;
    Promise.resolve().then(() => current && read()).then((data) => {
      if (current) setResult({ read, attempt, data });
    }, (error) => {
      if (current) setResult({ read, attempt, error });
    });
    return () => { current = false; };
  }, [read, enabled, attempt]);
  // While the same read runs again, the data already there stays; after an error the new read shows as loading.
  const active = enabled && result?.read === read && (result.attempt === attempt || 'data' in result);
  return {
    data: active ? result.data : undefined,
    error: active ? result.error : undefined,
    loading: enabled && !active,
    reload: () => setAttempt((count) => count + 1),
  };
}
