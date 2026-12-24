import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';

import * as fallbackApi from './api';
import { isWindowPage, overlayWindowMessages, WINDOW_PAGE_SIZE } from './messageTimeline';

const NON_MEMBER_POLL_MS = 15000;
const MAX_CATCH_UP_PAGES = 50;
const PAGE_OPTIONS = { includeReplies: true, limit: WINDOW_PAGE_SIZE };
const IDLE = { older: false, newer: false, catchUp: false, replace: false };

const INITIAL = {
  key: null,
  person: null,
  // loading | ready | error | legacy (older server: the provider owns the page)
  phase: 'loading',
  // The first page of an older server, handed on to the provider.
  legacyPage: null,
  detail: null,
  firstUnreadId: null,
  byId: {},
  olderCursor: null,
  hasOlder: false,
  newerCursor: null,
  hasNewer: false,
  // `hasNewer` only because catching up failed: the next occasion tries again.
  catchUpBroken: false,
  loadingOlder: false,
  olderFailed: false,
  loadingNewer: false,
  jumpFailed: false,
  // Where the timeline should place itself; `seq` makes a repeated request new.
  focus: null,
  focusSeq: 0,
  // Counts pages read on downward (not live arrivals), so they are not announced as new.
  readOnSeq: 0,
};

// The window's own copy of the loaded messages: it says which messages belong to the window
// (and stands in where the provider's cache has none). The data the person sees lives in the cache.
function ingest(base, page) {
  const byId = { ...base.byId };
  (page?.results || []).forEach((message) => {
    if (message?.id == null) return;
    byId[message.id] = byId[message.id] ? { ...byId[message.id], ...message } : message;
  });
  return { byId };
}

function focusOf(state, kind, target = null) {
  return { focus: { seq: state.focusSeq + 1, kind, target }, focusSeq: state.focusSeq + 1 };
}

function freshWindow(state, action, extra) {
  return {
    ...state,
    phase: 'ready',
    ...ingest({ byId: {} }, action.page),
    olderCursor: action.page.older_cursor ?? null,
    hasOlder: Boolean(action.page.has_older),
    newerCursor: action.page.newer_cursor ?? null,
    hasNewer: Boolean(action.page.has_newer),
    catchUpBroken: false,
    loadingOlder: false,
    olderFailed: false,
    loadingNewer: false,
    jumpFailed: false,
    ...extra,
    ...focusOf(state, action.kind, action.target),
  };
}

function reducer(state, action) {
  switch (action.type) {
    case 'reset': return { ...INITIAL, key: action.key, person: action.person, focusSeq: state.focusSeq, readOnSeq: state.readOnSeq };
    case 'opened': return freshWindow(state, action, { detail: action.detail, firstUnreadId: action.firstUnreadId });
    case 'replaced': return freshWindow(state, action, {});
    case 'legacy': return { ...state, phase: 'legacy', legacyPage: action.page };
    case 'failed': return { ...state, phase: 'error' };
    case 'focus': return { ...state, jumpFailed: false, ...focusOf(state, action.kind, action.target) };
    case 'jumpFailed': return { ...state, jumpFailed: true };
    // A request for older or newer messages that a jump overtakes never answers for the window.
    case 'replaceStart': return { ...state, loadingOlder: false, loadingNewer: false };
    case 'olderStart': return { ...state, loadingOlder: true, olderFailed: false };
    case 'olderFailed': return { ...state, loadingOlder: false, olderFailed: true };
    case 'older': return {
      ...state,
      ...ingest(state, action.page),
      olderCursor: action.page.older_cursor ?? null,
      hasOlder: Boolean(action.page.has_older),
      loadingOlder: false,
    };
    case 'newerStart': return { ...state, loadingNewer: true };
    case 'newerFailed': return { ...state, loadingNewer: false };
    // Catching up failed: there are messages the window does not have. It must not count as
    // reaching the end, so that live messages are not placed behind the hole.
    case 'catchUpFailed': return { ...state, hasNewer: true, catchUpBroken: state.catchUpBroken || !state.hasNewer };
    case 'newer': return {
      ...state,
      ...ingest(state, action.page),
      // A chat that was empty when opened takes what lies before the page from the page itself.
      ...(Object.keys(state.byId).length ? {} : { olderCursor: action.page.older_cursor ?? null, hasOlder: Boolean(action.page.has_older) }),
      newerCursor: action.page.newer_cursor ?? state.newerCursor,
      // A catch-up page never leaves "the end": only reading on downward does.
      hasNewer: action.readOn ? Boolean(action.page.has_newer) : false,
      catchUpBroken: false,
      loadingNewer: false,
      readOnSeq: action.readOn ? state.readOnSeq + 1 : state.readOnSeq,
    };
    default: return state;
  }
}

// A page answers against the cache as it was when the page was requested (`snapshot`).
function deliverPage(merge, page, snapshot) {
  merge?.(page?.results || [], snapshot);
}

function isMissingEndpoint(error) {
  const status = error?.response?.status;
  return typeof status === 'number' && status >= 400 && status < 500;
}

/**
 * Owns the loaded stretch of one chat: the first page (at the first new message or
 * the end), older and newer pages, jumps to a message, catching up after a break and
 * following a chat the person does not belong to. Talks to `api.js` directly. Every
 * page is also handed to `mergeMessages` (the provider's cache, merge only), which is
 * the one place actions and live frames work on; what the cache holds is what shows
 * (see `overlayWindowMessages`). A page does not overwrite what changed in the cache
 * while it was being requested.
 * Reports `phase: 'legacy'` when the server answers the old shape without windows.
 */
export function useMessageWindow({ conversationId, personId = null, cacheMessages, markRead, mergeMessages, onReconnect, api: apiProp = fallbackApi }) {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  // A host may hand in a new api object on every render: callbacks read the current one.
  const apiRef = useRef(apiProp);
  apiRef.current = apiProp;
  const api = useMemo(() => new Proxy({}, { get: (_, name) => apiRef.current?.[name] }), []);
  const stateRef = useRef(state);
  const cacheRef = useRef(cacheMessages);
  const markReadRef = useRef(markRead);
  const mergeRef = useRef(mergeMessages);
  const tokenRef = useRef(0);
  const busyRef = useRef({ ...IDLE });
  stateRef.current = state;
  cacheRef.current = cacheMessages;
  markReadRef.current = markRead;
  mergeRef.current = mergeMessages;

  // After another chat or another person signed in, nothing of the old window counts.
  const isCurrent = state.key === conversationId && state.person === personId;
  const overlay = useMemo(
    () => (isCurrent ? overlayWindowMessages(state, cacheMessages, conversationId) : { messages: [], pendingOwn: 0 }),
    [isCurrent, state, cacheMessages, conversationId],
  );
  const messageIdsRef = useRef(new Set());
  messageIdsRef.current = useMemo(() => new Set(overlay.messages.map((message) => String(message.id))), [overlay.messages]);

  const open = useCallback(async () => {
    if (conversationId == null) return;
    tokenRef.current += 1;
    const token = tokenRef.current;
    busyRef.current = { ...IDLE };
    const alive = () => tokenRef.current === token;
    const snapshot = cacheRef.current;
    dispatch({ type: 'reset', key: conversationId, person: personId });
    try {
      let detail = null;
      if (typeof api.getConversation === 'function') {
        try { detail = await api.getConversation(conversationId); } catch (error) { if (!isMissingEndpoint(error)) throw error; }
      }
      if (!alive()) return;
      // The mark-read call below changes first_unread_message_id: read it first.
      const firstUnreadId = detail?.first_unread_message_id ?? null;
      let page = null;
      let kind = 'end';
      if (firstUnreadId != null) {
        try {
          page = await api.listMessages(conversationId, { around: firstUnreadId, ...PAGE_OPTIONS });
          kind = 'new';
        } catch { page = null; }
        if (!alive()) return;
      }
      if (!page) page = await api.listMessages(conversationId, { latest: true, ...PAGE_OPTIONS });
      if (!alive()) return;
      if (!isWindowPage(page)) { dispatch({ type: 'legacy', page }); return; }
      deliverPage(mergeRef.current, page, snapshot);
      dispatch({ type: 'opened', page, detail, kind, target: kind === 'new' ? firstUnreadId : null, firstUnreadId: kind === 'new' ? firstUnreadId : null });
      if (detail?.is_member !== false) Promise.resolve(markReadRef.current?.(conversationId)).catch(() => {});
    } catch {
      if (alive()) dispatch({ type: 'failed' });
    }
  }, [conversationId, personId, api]);

  useEffect(() => {
    open();
    return () => { tokenRef.current += 1; };
  }, [open]);

  const loadOlder = useCallback(async () => {
    const current = stateRef.current;
    if (current.phase !== 'ready' || !current.hasOlder || !current.olderCursor || busyRef.current.older || busyRef.current.replace) return;
    busyRef.current.older = true;
    const token = tokenRef.current;
    const snapshot = cacheRef.current;
    dispatch({ type: 'olderStart' });
    try {
      const page = await api.listMessages(conversationId, { before: current.olderCursor, ...PAGE_OPTIONS });
      if (token === tokenRef.current) { deliverPage(mergeRef.current, page, snapshot); dispatch({ type: 'older', page }); }
    } catch {
      if (token === tokenRef.current) dispatch({ type: 'olderFailed' });
    } finally {
      if (token === tokenRef.current) busyRef.current.older = false;
    }
  }, [conversationId]);

  // Replaces the window (a jump to a message, to the end): the old window's cursors are void
  // from here on, so nothing else may start until the answer is in.
  const replaceWindow = useCallback(async (options, kind, target) => {
    tokenRef.current += 1;
    const token = tokenRef.current;
    const interrupted = busyRef.current.catchUp || Boolean(busyRef.current.interrupted);
    busyRef.current = { ...IDLE, replace: true, interrupted };
    const snapshot = cacheRef.current;
    dispatch({ type: 'replaceStart' });
    try {
      const page = await api.listMessages(conversationId, { ...options, ...PAGE_OPTIONS });
      if (token !== tokenRef.current) return false;
      if (!isWindowPage(page)) throw new Error('not a window page');
      deliverPage(mergeRef.current, page, snapshot);
      dispatch({ type: 'replaced', page, kind, target });
      busyRef.current.interrupted = false;
      return true;
    } catch {
      if (token === tokenRef.current) {
        dispatch({ type: 'jumpFailed' });
        if (interrupted) dispatch({ type: 'catchUpFailed' });
      }
      return false;
    } finally {
      if (token === tokenRef.current) busyRef.current.replace = false;
    }
  }, [conversationId]);

  // Leads to a message, also one that is not loaded yet.
  const jumpTo = useCallback((messageId) => {
    if (messageIdsRef.current.has(String(messageId))) { dispatch({ type: 'focus', kind: 'message', target: messageId }); return Promise.resolve(true); }
    return replaceWindow({ around: messageId }, 'message', messageId);
  }, [replaceWindow]);

  const jumpToEnd = useCallback(() => {
    if (!stateRef.current.hasNewer) { dispatch({ type: 'focus', kind: 'end', target: null }); return Promise.resolve(true); }
    return replaceWindow({ latest: true }, 'end', null);
  }, [replaceWindow]);

  const loadNewer = useCallback(async () => {
    const current = stateRef.current;
    if (current.phase !== 'ready' || !current.hasNewer || busyRef.current.newer || busyRef.current.replace) return;
    // No cursor to read on from (a catch-up of an empty chat failed): read the end again.
    if (!current.newerCursor) { await jumpToEnd(); return; }
    busyRef.current.newer = true;
    const token = tokenRef.current;
    const snapshot = cacheRef.current;
    dispatch({ type: 'newerStart' });
    try {
      const page = await api.listMessages(conversationId, { after: current.newerCursor, ...PAGE_OPTIONS });
      if (token === tokenRef.current) { deliverPage(mergeRef.current, page, snapshot); dispatch({ type: 'newer', page, readOn: true }); }
    } catch {
      if (token === tokenRef.current) dispatch({ type: 'newerFailed' });
    } finally {
      if (token === tokenRef.current) busyRef.current.newer = false;
    }
  }, [conversationId, jumpToEnd]);

  // After a break, and for a chat without belonging (no live frames): fetch what is
  // missing with after=newer_cursor until the server says there is no more.
  const catchUp = useCallback(async () => {
    const current = stateRef.current;
    if (current.phase !== 'ready' || (current.hasNewer && !current.catchUpBroken) || busyRef.current.catchUp || busyRef.current.newer || busyRef.current.replace) return;
    busyRef.current.catchUp = true;
    const token = tokenRef.current;
    try {
      let cursor = current.newerCursor;
      if (!cursor) {
        const snapshot = cacheRef.current;
        const page = await api.listMessages(conversationId, { latest: true, ...PAGE_OPTIONS });
        if (token === tokenRef.current && isWindowPage(page)) { deliverPage(mergeRef.current, page, snapshot); dispatch({ type: 'newer', page, readOn: false }); }
        return;
      }
      for (let guard = 0; guard < MAX_CATCH_UP_PAGES; guard += 1) {
        const snapshot = cacheRef.current;
        const page = await api.listMessages(conversationId, { after: cursor, ...PAGE_OPTIONS });
        if (token !== tokenRef.current) return;
        deliverPage(mergeRef.current, page, snapshot);
        dispatch({ type: 'newer', page, readOn: false });
        if (!page.has_newer || !page.newer_cursor) break;
        cursor = page.newer_cursor;
      }
    } catch {
      // The person can load what is missing (the button, scrolling down); until then the
      // window counts as not at the end, and no live message is placed behind the hole.
      if (token === tokenRef.current) dispatch({ type: 'catchUpFailed' });
    } finally {
      if (token === tokenRef.current) busyRef.current.catchUp = false;
    }
  }, [conversationId]);

  useEffect(() => {
    if (!onReconnect) return undefined;
    return onReconnect(() => { catchUp(); });
  }, [onReconnect, catchUp]);

  const isMember = state.detail?.is_member !== false;
  useEffect(() => {
    if (state.phase !== 'ready' || isMember) return undefined;
    const tick = () => { if (document.visibilityState !== 'hidden') catchUp(); };
    const timer = setInterval(tick, NON_MEMBER_POLL_MS);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [state.phase, isMember, catchUp]);

  // An own send always goes to the end, also from a window that reads somewhere else.
  const pendingRef = useRef(0);
  useEffect(() => {
    const previous = pendingRef.current;
    pendingRef.current = overlay.pendingOwn;
    if (overlay.pendingOwn > previous && stateRef.current.hasNewer) jumpToEnd();
  }, [overlay.pendingOwn, jumpToEnd]);

  // Between switching the chat and the reset of the state, nothing of the old chat shows.
  const view = isCurrent ? state : { ...INITIAL, readOnSeq: state.readOnSeq };
  return {
    phase: view.phase,
    legacyPage: view.legacyPage,
    messages: overlay.messages,
    detail: view.detail,
    isMember: view.detail?.is_member !== false,
    firstUnreadId: view.firstUnreadId,
    hasOlder: view.hasOlder,
    hasNewer: view.hasNewer,
    loadingOlder: view.loadingOlder,
    olderFailed: view.olderFailed,
    loadingNewer: view.loadingNewer,
    jumpFailed: view.jumpFailed,
    focus: view.focus,
    readOnSeq: view.readOnSeq,
    retry: open,
    loadOlder,
    loadNewer,
    catchUp,
    jumpTo,
    jumpToEnd,
  };
}
