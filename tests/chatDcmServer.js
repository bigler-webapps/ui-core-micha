import { vi } from 'vitest';

// The chat API as dcm 5 serves it: a chat carries `model` and `effort`, the catalogue default is `{ model, effort }`,
// and a PATCH accepts only `title`, `archived`, `model` and `effort`, with a released model and effort.
const PATCH_KEYS = ['title', 'archived', 'model', 'effort'];

export const dcmEntry = (id, extra = {}) => ({
  id, model: id, label: id, efforts: ['low', 'high'], default_effort: 'low', ...extra,
});

const invalidRequest = () => Object.assign(new Error('invalid_request'), {
  response: { status: 400, data: { code: 'invalid_request' } },
});

export function dcmServer({ entries, standard, chats, newChoice = standard }) {
  const stored = new Map(chats.map((chat) => [chat.id, { archived_at: null, ...chat }]));
  const refusedModels = new Set();
  return {
    /** Every later PATCH naming this model is refused, although the served catalogue still offers it. */
    refuse: (model) => refusedModels.add(model),
    getStatus: vi.fn().mockResolvedValue({ status: 'available' }),
    getCatalogue: vi.fn(async () => ({ entries, default: standard })),
    getLimit: vi.fn(),
    getGroupGrants: vi.fn().mockResolvedValue({ supported: true, groups: [] }),
    listChats: vi.fn(async ({ archived } = {}) => ({
      results: archived ? [] : [...stored.values()].map((chat) => ({ ...chat })), next: null,
    })),
    listTurns: vi.fn().mockResolvedValue({ results: [], next: null }),
    createChat: vi.fn(async () => {
      const chat = { id: Math.max(0, ...stored.keys()) + 1, title: 'New chat', archived_at: null, ...newChoice };
      stored.set(chat.id, chat);
      return { ...chat };
    }),
    updateChat: vi.fn(async (id, patch) => {
      if (Object.keys(patch).some((key) => !PATCH_KEYS.includes(key))) throw invalidRequest();
      const next = { ...stored.get(id), ...patch };
      if ('model' in patch || 'effort' in patch) {
        const entry = entries.find((item) => item.id === next.model);
        if (!entry || !entry.efforts.includes(next.effort) || refusedModels.has(next.model)) throw invalidRequest();
      }
      stored.set(id, next);
      return { ...next };
    }),
  };
}
