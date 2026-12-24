// Guard against reload loops when the page replaces itself. It lives in sessionStorage (this tab
// only, gone with the tab) and holds no content, only the target and how often it was tried.

const GUARD_KEY = 'ucm:offline:replace';
export const MAX_REPLACE_ATTEMPTS = 2;

const getStorage = () => {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

const readRecord = (storage) => {
  try {
    const record = JSON.parse(storage.getItem(GUARD_KEY) || 'null');
    return record && typeof record.target === 'string' && Number.isFinite(record.count) ? record : null;
  } catch {
    return null;
  }
};

/**
 * Counts one replacement towards `target` and returns whether it may go ahead. Without usable
 * storage no loop can be ruled out, so it returns false.
 */
export function allowReplace(target, storage = getStorage()) {
  if (!storage) return false;
  try {
    const record = readRecord(storage);
    const count = record && record.target === target ? record.count : 0;
    if (count >= MAX_REPLACE_ATTEMPTS) return false;
    storage.setItem(GUARD_KEY, JSON.stringify({ target, count: count + 1 }));
    return storage.getItem(GUARD_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Called when a page starts: forgets the record once the replacement did its job, which is when
 * the page runs the awaited build or no longer shows the saved copy.
 */
export function settleReplaceGuard({ build, fromSaved }, storage = getStorage()) {
  if (!storage) return;
  try {
    const record = readRecord(storage);
    if (!record) return;
    const arrived = record.target === 'late-answer' ? !fromSaved : record.target === build;
    if (arrived) storage.removeItem(GUARD_KEY);
  } catch {
    /* unusable storage: allowReplace refuses anyway */
  }
}
