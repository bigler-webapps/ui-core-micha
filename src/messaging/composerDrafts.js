import { useCallback, useEffect, useSyncExternalStore } from 'react';

/**
 * One chat, one field: the draft of every chat (text, answer target, files, sending state,
 * a failed send) lives outside the component, so it is there again after changing chats and
 * when the field is mounted anew. Held in memory for the life of the loaded page only;
 * no browser storage.
 */
const EMPTY_DRAFT = Object.freeze({
  body: '',
  files: Object.freeze([]),
  replyTarget: null,
  sending: false,
  uploadProgress: null,
  // { kind: 'send' | 'upload', message }
  error: null,
  // { requestId, body, replyId, fileCount }: what to try again
  failed: null,
});

const drafts = new Map();
const handledPrefills = new Map();
const listeners = new Set();
// The person the drafts belong to lives here, like the drafts: a provider that is not mounted
// between a sign-out and the next sign-in must still know whose words the drafts hold.
let previousPerson = null;
let epoch = 0;

function keyOf(conversationId) { return String(conversationId); }
function subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }

export function readComposerDraft(conversationId) {
  return drafts.get(keyOf(conversationId)) || EMPTY_DRAFT;
}

/** Merges a patch (object, or function of the current draft) into the draft of one chat. */
export function updateComposerDraft(conversationId, patch) {
  if (conversationId == null) return;
  const current = readComposerDraft(conversationId);
  const next = { ...current, ...(typeof patch === 'function' ? patch(current) : patch) };
  drafts.set(keyOf(conversationId), next);
  listeners.forEach((listener) => listener());
}

/** `[draft, update]` of one chat; re-renders when that chat's draft changes. */
export function useComposerDraft(conversationId) {
  const draft = useSyncExternalStore(subscribe, () => readComposerDraft(conversationId), () => EMPTY_DRAFT);
  const update = useCallback((patch) => updateComposerDraft(conversationId, patch), [conversationId]);
  return [draft, update];
}

/**
 * Remembers that a request of the app (`composerPrefill.id`) was taken for a chat.
 * Returns false when it was taken before. The first consumer numbers its requests from 1
 * after every reload, so the memory is per loaded page and never stored.
 */
export function takePrefillOnce(conversationId, id) {
  const key = keyOf(conversationId);
  const handled = handledPrefills.get(key) || new Set();
  if (handled.has(id)) return false;
  handled.add(id);
  handledPrefills.set(key, handled);
  return true;
}

export function hasTakenPrefill(conversationId, id) {
  return Boolean(handledPrefills.get(keyOf(conversationId))?.has(id));
}

/**
 * Drafts belong to the person: empties them when the signed-in person changes or signs
 * out. A remount changes nothing, and neither does the first load, while the person is
 * still unknown (`loading`) or before anybody was signed in.
 */
export function useResetDraftsOnUserChange(userId, loading = false) {
  useEffect(() => {
    if (loading) return;
    const current = userId ?? null;
    if (previousPerson != null && String(previousPerson) !== String(current)) resetComposerDrafts();
    previousPerson = current;
  }, [userId, loading]);
}

/**
 * Empties every draft and the prefill memory (a fresh page; used by tests). A send that is
 * still running for an earlier draft stops writing (see `composerDraftEpoch`).
 */
export function resetComposerDrafts() {
  epoch += 1;
  previousPerson = null;
  drafts.clear();
  handledPrefills.clear();
  listeners.forEach((listener) => listener());
}

/** Changes whenever the drafts were emptied: a send compares it to tell that its draft is gone. */
export function composerDraftEpoch() {
  return epoch;
}

/**
 * A field that is mounted in the same commit in which another field of the same chat was
 * unmounted replaces it (the host's key change to get an empty field). The unmounting field
 * records itself in a layout-effect cleanup, which React runs before the layout effects of
 * the new field; the record ends with the commit (a microtask). A field's own record, as
 * React StrictMode leaves it when it runs the effects twice, is no replacement.
 */
const unmounted = new Set();
export function noteComposerUnmounted(token, conversationId) {
  const record = { token, key: keyOf(conversationId) };
  unmounted.add(record);
  queueMicrotask(() => unmounted.delete(record));
}

export function isReplacingComposer(token, conversationId) {
  const key = keyOf(conversationId);
  return [...unmounted].some((record) => record.token !== token && record.key === key);
}
