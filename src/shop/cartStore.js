import { createStore, readStored, writeStored } from './stores';

// The cart survives a reload in local storage. It holds articles and the reference of the last order, nothing personal.
// Of the orders already paid it keeps only a digest, so that none is taken from the cart twice.

const SETTLED_KEPT = 5;

// FNV-1a: short, and the reference cannot be read back from it.
const digestOf = (reference) => {
  let hash = 0x811c9dc5;
  for (const char of String(reference)) hash = Math.imul(hash ^ char.codePointAt(0), 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, '0');
};

export function createCart({ key, maxQuantity }) {
  const limitOf = (line) => (Number.isInteger(line.max) && line.max > 0 ? line.max : maxQuantity);
  const clamp = (line, quantity) => Math.min(limitOf(line), Math.max(1, Math.trunc(quantity) || 1));
  const restore = () => {
    const stored = readStored('localStorage', key);
    const lines = Array.isArray(stored?.lines) ? stored.lines : [];
    return {
      lines: lines.filter((line) => line && line.id !== undefined && line.quantity > 0)
        .map((line) => ({ ...line, quantity: clamp(line, line.quantity) })),
      lastOrder: stored?.lastOrder ?? null,
      settled: Array.isArray(stored?.settled) ? stored.settled : [],
      open: false,
    };
  };
  const store = createStore(restore(), ({ lines, lastOrder, settled }) => {
    writeStored('localStorage', key, { lines, lastOrder, settled });
  });
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
      if (event.key === key) store.replace({ ...restore(), open: store.get().open });
    });
  }

  const change = (id, update) => store.set(({ lines }) => ({
    lines: lines.map((line) => (line.id === id ? { ...line, quantity: clamp(line, update(line)) } : line)),
  }));

  return {
    get: store.get,
    subscribe: store.subscribe,
    // `line`: { id, name, variant, price, max? } as the app knows the article.
    add: (line, quantity = 1) => store.set(({ lines }) => {
      const existing = lines.find((item) => item.id === line.id);
      const next = { ...existing, ...line };
      next.quantity = clamp(next, (existing?.quantity ?? 0) + quantity);
      return { lines: existing ? lines.map((item) => (item.id === line.id ? next : item)) : [...lines, next] };
    }),
    setQuantity: (id, quantity) => change(id, () => quantity),
    remove: (id) => store.set(({ lines }) => ({ lines: lines.filter((line) => line.id !== id) })),
    clear: () => store.set({ lines: [], lastOrder: null, settled: [] }),
    setOpen: (open) => store.set({ open }),
    rememberOrder: (reference, lines) => store.set({
      lastOrder: { reference, lines: lines.map(({ id, quantity }) => ({ id, quantity })) },
    }),
    forgetOrder: (reference) => {
      if (store.get().lastOrder?.reference === reference) store.set({ lastOrder: null });
    },
    // The order is paid or received: its articles leave the cart, once. What was added since stays.
    settle: (reference, orderedLines) => {
      const { lastOrder, settled } = store.get();
      const remembered = lastOrder?.reference === reference;
      const ordered = orderedLines ?? (remembered ? lastOrder.lines : null);
      const digest = digestOf(reference);
      if (!ordered || settled.includes(digest)) return;
      const taken = new Map(ordered.map((line) => [line.id, line.quantity]));
      store.set(({ lines }) => ({
        lines: lines.map((line) => ({ ...line, quantity: line.quantity - (taken.get(line.id) ?? 0) }))
          .filter((line) => line.quantity > 0),
        lastOrder: remembered ? null : lastOrder,
        settled: [...settled, digest].slice(-SETTLED_KEPT),
      }));
    },
  };
}
