import { createStore, readStored, writeStored } from './stores';

// The entered data, the key of the form and the order that was sent: in the memory of the page and in the session
// storage of the tab, never in local storage. A paid or received order removes all of it.

const EMPTY = { values: {}, delivery: null, payment: null, sameBilling: true, key: null, sent: null };

const newKey = () => globalThis.crypto?.randomUUID?.()
  ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

export function createOrderSession({ key }) {
  const store = createStore({ ...EMPTY, ...readStored('sessionStorage', key) }, (state) => {
    const empty = !state.key && !state.sent && !state.delivery && !state.payment && !Object.keys(state.values).length;
    writeStored('sessionStorage', key, empty ? null : state);
  });
  // Who an order went to, for the page after the payment. In memory only.
  const receipts = new Map();

  return {
    get: store.get,
    subscribe: store.subscribe,
    update: store.set,
    // The key of the current form; it stays until the order is refused, changed or over.
    ensureKey: () => {
      if (!store.get().key) store.set({ key: newKey() });
      return store.get().key;
    },
    renewKey: () => store.set({ key: null, sent: null }),
    receipt: (reference) => receipts.get(reference)
      ?? (store.get().sent?.reference === reference ? store.get().sent.receipt : null),
    orderedLines: (reference) => (store.get().sent?.reference === reference ? store.get().sent.lines : undefined),
    finish: (reference) => {
      const { sent } = store.get();
      if (sent?.reference !== reference) return;
      receipts.set(reference, sent.receipt);
      store.set({ ...EMPTY });
    },
    // The order is over without payment: the data stays, the next order gets a new key.
    release: (reference) => {
      if (store.get().sent?.reference === reference) store.set({ key: null, sent: null });
    },
  };
}
