import { useCallback } from 'react';
import { useLoad } from './useBilling';

const CHUNK_SIZE = 100;
const NO_SOURCES = {};

const normalise = (refs) => [...new Set((Array.isArray(refs) ? refs : []).map((ref) => String(ref ?? '').trim()).filter(Boolean))];

/** The paying source per project reference; `refs` is compared by value. */
export function useTeamSources(api, refs) {
  const key = JSON.stringify(normalise(refs));
  const load = useCallback(async () => {
    const list = JSON.parse(key);
    const chunks = [];
    for (let start = 0; start < list.length; start += CHUNK_SIZE) chunks.push(list.slice(start, start + CHUNK_SIZE));
    const answers = await Promise.all(chunks.map((chunk) => api.getTeamSources(chunk)));
    return Object.assign({}, ...answers.map((answer) => answer?.sources));
  }, [api, key]);
  const { state, data, refresh } = useLoad(load);
  const reload = useCallback(() => { void refresh(); }, [refresh]);
  if (key === '[]') return { state: 'ready', sources: NO_SOURCES, reload };
  return { state, sources: data ?? NO_SOURCES, reload };
}
