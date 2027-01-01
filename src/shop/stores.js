// Small external stores for the shop: readable with useSyncExternalStore and kept in a browser storage.
// A storage that is full, blocked or absent never breaks the shop; the state then lives in memory only.

export function readStored(storageName, key) {
  try {
    const raw = window[storageName].getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeStored(storageName, key, value) {
  try {
    if (value === null) window[storageName].removeItem(key);
    else window[storageName].setItem(key, JSON.stringify(value));
  } catch {
    // Memory keeps the state for this page.
  }
}

export function createStore(initial, persist = () => {}) {
  let state = initial;
  const listeners = new Set();
  const notify = () => listeners.forEach((listener) => listener());
  return {
    get: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    set: (change) => {
      state = { ...state, ...(typeof change === 'function' ? change(state) : change) };
      persist(state);
      notify();
    },
    // Takes over what another tab has written, without writing it back.
    replace: (next) => {
      state = next;
      notify();
    },
  };
}
