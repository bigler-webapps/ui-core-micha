import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';

import { AuthContext } from '../auth/AuthContext';
import {
  archiveConversation,
  createBroadcastConversation,
  createDirectConversation,
  createGroupConversation,
  getReadStatus,
  getUnreadCount,
  listConversations,
  listMessages,
  listThread,
  patchConversationPreferences,
  markConversationRead,
  markThreadRead,
  createMessage,
  uploadAttachments,
  getAttachment,
  getAttachmentThumbnail,
  addReaction,
  removeReaction,
  createPoll,
  votePoll,
  closePoll,
  getConversationConfig,
  patchConversationConfig,
  patchMessage as patchMessageRequest,
  deleteMessage as deleteMessageRequest,
  getConversation,
  getReadStatusBatch,
  getAnnouncementMail,
} from './api';
import { useRealtime } from '../notifications/realtime';
import { useResetDraftsOnUserChange } from './composerDrafts';
import { archivedPatch, mergeConversationById, mergeMessageById, mergePageMessage } from './messageMerge';

const MessagingContext = createContext(null);
export const MESSAGING_ENVELOPE = 'messaging';
// `conversationsRead` tells "all pages of the list read" (cursor null) from "never read" (also null).
const EMPTY_CACHE = { conversations: {}, conversationsRead: false, messages: {}, threads: {}, polls: {}, reactions: {}, receipts: {}, unread: { unread_count: 0, by_conversation: {} }, cursors: { conversations: null, messages: {}, threads: {} } };
const DEFAULT_API = {
  listConversations, listMessages, listThread, getReadStatus, getUnreadCount, archiveConversation,
  patchConversationPreferences, createGroupConversation, createBroadcastConversation, createDirectConversation,
  markConversationRead, markThreadRead,
  createMessage, uploadAttachments, getAttachment, getAttachmentThumbnail,
  addReaction, removeReaction, createPoll, votePoll, closePoll, getConversationConfig, patchConversationConfig,
  patchMessage: patchMessageRequest, deleteMessage: deleteMessageRequest,
  getConversation, getReadStatusBatch, getAnnouncementMail,
};

function idOf(item) { return item?.id ?? item?.conversation_id ?? item?.message_id ?? item?.poll_id; }
function mergeById(slice, item) { const id = idOf(item); return id == null ? slice : { ...slice, [id]: { ...slice[id], ...item } }; }
function resultsOf(response) { return response?.results || []; }
function clientRequestIdOf(message) { return message?.client_request_id; }

// A non-UUID sentinel standing in for `voters` entries whose real id isn't
// known yet -- see the `userId == null` note below. Impossible to collide
// with a real backend id (dcm's are UUID strings, no control characters).
const OPTIMISTIC_ANONYMOUS_VOTER = '\u0000optimistic-voter';

// Optimistic vote-count/voters projection for MSG-6g tap-to-vote -- only options whose
// membership in the vote actually changed get their count/voters adjusted, so an
// unrelated option's tally is never nudged by someone else's concurrent vote landing in
// cache between taps.
function applyOptimisticVote(poll, previousSelectedIds, nextSelectedIds, userId) {
  const previousSet = new Set(previousSelectedIds || []);
  const nextSet = new Set(nextSelectedIds || []);
  const options = (poll.options || []).map((option) => {
    const wasSelected = previousSet.has(option.id);
    const isSelected = nextSet.has(option.id);
    if (wasSelected === isSelected) return option;
    const delta = isSelected ? 1 : -1;
    // userId can be undefined for a brief window if AuthContext hasn't
    // populated `user` yet (or a host mounts MessagingProvider without
    // AuthContext at all). Never push a literal `undefined` into `voters` --
    // fall back to a sentinel instead of skipping the voters update, so
    // MSG-6i's respondent-count denominator (PollCard.jsx, derived from
    // `voters`) stays in lockstep with `vote_count` rather than
    // desynchronizing until the reconcile/revert below overwrites it.
    const voterId = userId ?? OPTIMISTIC_ANONYMOUS_VOTER;
    const voters = Array.isArray(option.voters)
      ? (isSelected ? [...option.voters, voterId] : option.voters.filter((voter) => voter !== voterId))
      : option.voters;
    return { ...option, vote_count: Math.max(0, (option.vote_count ?? option.voters?.length ?? 0) + delta), voters };
  });
  return { ...poll, options, voted_option_ids: nextSelectedIds };
}

/**
 * dcm's DRF validation errors aren't always {detail}: ConversationAttachmentView
 * translates a rejected upload into a field-keyed {"files": [...]} body (the
 * MSG-2 chunk-4 fix — see django-core-micha messaging/views.py), while other
 * endpoints use {detail}. Check every shape a caller might actually receive
 * before falling back to the generic axios error message.
 */
export function extractApiErrorMessage(error) {
  const data = error?.response?.data;
  if (typeof data?.detail === 'string') return data.detail;
  if (typeof data?.message === 'string') return data.message;
  if (Array.isArray(data?.files)) return data.files.join(' ');
  if (data && typeof data === 'object') {
    const firstArray = Object.values(data).find((value) => Array.isArray(value) && value.length);
    if (firstArray) return firstArray.join(' ');
  }
  return error?.message;
}

function reconcileMessage(messages, message) {
  const requestId = clientRequestIdOf(message);
  const matchingEntry = requestId && Object.entries(messages).find(([, item]) => clientRequestIdOf(item) === requestId);
  if (!matchingEntry) return mergeMessageById(messages, message);
  const [previousKey, previous] = matchingEntry;
  const next = { ...messages };
  delete next[previousKey];
  const id = idOf(message) ?? previousKey;
  next[id] = { ...previous, ...message, id: idOf(message) ?? previous.id, status: message.status || 'sent', error: null };
  return next;
}

export function messagingReducer(state, action) {
  switch (action.type) {
    case 'conversationsLoaded': {
      const conversations = action.results.reduce((next, item) => mergeConversationById(next, item), state.conversations);
      // A refetch of the first page (after a live change of the order) must not send the
      // list back to its first page: keep the cursor of the pages already read.
      // A list read to its end (cursor null) stays at its end; only a list never read takes the cursor.
      const keep = action.keepCursor && state.conversationsRead;
      return { ...state, conversations, conversationsRead: true, cursors: { ...state.cursors, conversations: keep ? state.cursors.conversations : (action.nextCursor ?? null) } };
    }
    case 'cacheReset': return EMPTY_CACHE;
    case 'unreadLoaded': return { ...state, unread: action.unread || EMPTY_CACHE.unread };
    // Pages the timeline window loaded: merge only, the page cursors stay as they are.
    case 'messagesWindowLoaded': {
      const messages = { ...state.messages };
      action.results.forEach((item) => {
        if (item?.id != null) messages[item.id] = mergePageMessage(messages[item.id], item, action.snapshot?.[item.id]);
      });
      return { ...state, messages };
    }
    case 'messagesLoaded': {
      const messages = action.results.reduce((next, item) => mergeMessageById(next, item), state.messages);
      return { ...state, messages, cursors: { ...state.cursors, messages: { ...state.cursors.messages, [action.conversationId]: action.nextCursor ?? null } } };
    }
    case 'threadLoaded': {
      const messages = action.results.reduce((next, item) => mergeMessageById(next, item), state.messages);
      return { ...state, messages, cursors: { ...state.cursors, threads: { ...state.cursors.threads, [action.rootId]: action.nextCursor ?? null } } };
    }
    case 'conversationUpsert': return { ...state, conversations: mergeConversationById(state.conversations, action.conversation) };
    case 'messageOptimistic': return { ...state, messages: mergeMessageById(state.messages, action.message) };
    case 'messageReconciled': return { ...state, messages: reconcileMessage(state.messages, action.message) };
    case 'messageFailed': {
      const matching = Object.entries(state.messages).find(([, item]) => clientRequestIdOf(item) === action.clientRequestId);
      if (!matching) return state;
      const [key, message] = matching;
      return { ...state, messages: { ...state.messages, [key]: { ...message, status: 'error', error: action.error } } };
    }
    // A message that can never be sent does not stay in the timeline.
    case 'messageDropped': {
      if (!action.clientRequestId) return state;
      const messages = Object.fromEntries(Object.entries(state.messages)
        .filter(([, item]) => clientRequestIdOf(item) !== action.clientRequestId));
      return { ...state, messages };
    }
    case 'messagePatched': return { ...state, messages: mergeMessageById(state.messages, action.message) };
    case 'conversationRead': {
      const previousCount = state.unread?.by_conversation?.[action.conversationId] || 0;
      if (!previousCount) return state;
      return {
        ...state,
        unread: {
          ...state.unread,
          unread_count: Math.max(0, (state.unread?.unread_count || 0) - previousCount),
          by_conversation: { ...state.unread.by_conversation, [action.conversationId]: 0 },
        },
      };
    }
    case 'frame': return applyFrame(state, action.frame, action.activeConversationId);
    default: return state;
  }
}

export function applyFrame(state, frame, activeConversationId = null) {
  const payload = frame.message || frame.conversation || frame.participant || frame;
  const conversationId = frame.conversation_id ?? payload.conversation_id;
  if (frame.type === 'message') {
    const message = { ...payload, conversation_id: conversationId };
    const requestId = clientRequestIdOf(message);
    const reconcilesOptimisticMessage = Boolean(requestId && Object.values(state.messages).some((item) => clientRequestIdOf(item) === requestId));
    let messages = reconcileMessage(state.messages, message);
    // reply_count/last_reply_at are viewer-independent facts (serialize_message
    // always includes them, live-recomputed when not annotated) — bump the
    // cached root unconditionally, regardless of who sent the reply. Spread
    // the existing root first and only override these two fields, never
    // rebuild the object from frame data, so thread_last_read_at (REST-only,
    // never present on this frame) is never wiped — the merge-trap discipline
    // MSG-3c's fixes established for exactly this failure shape.
    //
    // No self-send suppression here: a viewer never receives a "message"
    // frame for their own reply in the first place — dcm's
    // resolve_live_recipients(sender=actor) excludes the sender from the
    // live WS fan-out (django_core_micha/messaging/services.py), so this
    // branch structurally cannot fire for the viewer's own send. That is a
    // dcm-side guarantee this code relies on, not something ucm re-derives —
    // if dcm's recipient exclusion ever changes, this would need revisiting.
    //
    // reply_to_id only, never a client-shaped reply_to fallback — a live
    // "message" frame is always server-shaped (serialize_message), so a
    // reply_to fallback here would be dead-code-guessing at a payload shape
    // no server ever sends, exactly the kind of unverified compatibility
    // guess this workstream has twice shipped as a real bug.
    const rootId = message.reply_to_id;
    const root = rootId != null ? messages[rootId] : null;
    if (root) messages = { ...messages, [rootId]: { ...root, reply_count: (root.reply_count || 0) + 1, last_reply_at: message.created_at || root.last_reply_at } };
    if (conversationId == null || String(conversationId) === String(activeConversationId) || reconcilesOptimisticMessage) return { ...state, messages };
    const unread = state.unread || EMPTY_CACHE.unread;
    const previousCount = unread.by_conversation?.[conversationId] || 0;
    return {
      ...state,
      messages,
      unread: {
        ...unread,
        unread_count: (unread.unread_count || 0) + 1,
        by_conversation: { ...unread.by_conversation, [conversationId]: previousCount + 1 },
      },
    };
  }
  if (frame.type === 'message_edited') {
    // dcm's publish_messaging_event always attaches a full frame.message
    // (serialize_message) for this event type, so `payload` already carries
    // the message's own `.id` in practice. The explicit `id:` override below
    // is defensive only — it keeps this branch correct even if a future
    // producer ever omits `.message` and falls through to the raw frame,
    // whose `conversation_id` would otherwise win idOf()'s fallback order.
    const messageId = frame.message_id ?? payload.message_id;
    return { ...state, messages: mergeMessageById(state.messages, { ...payload, id: messageId }) };
  }
  if (frame.type === 'reaction') {
    const messageId = frame.message_id ?? payload.message_id;
    const previous = state.messages[messageId] || { id: messageId };
    // serialize_reactions (dcm) returns [{emoji, count}] only, never a
    // per-viewer `reacted` flag, in any context — not REST, not frames, by
    // design (aggregate-only). Wholesale-replacing `reactions` with the
    // incoming server list would silently wipe every previously-known
    // `reacted` flag on this message, not just whichever emoji changed.
    // Merge by emoji instead: carry forward a previously-known `reacted`
    // flag for any emoji still present in the incoming aggregate.
    const incoming = payload.reactions || frame.reactions || previous.reactions || [];
    const previousByEmoji = new Map((previous.reactions || []).map((reaction) => [reaction.emoji, reaction]));
    const reactions = incoming.map((reaction) => ({ ...reaction, reacted: reaction.reacted ?? previousByEmoji.get(reaction.emoji)?.reacted }));
    return { ...state, messages: mergeMessageById(state.messages, { ...previous, reactions }) };
  }
  if (frame.type === 'poll_updated') {
    const messageId = frame.message_id ?? payload.message_id;
    const previous = state.messages[messageId] || { id: messageId };
    const incomingPoll = payload.poll || frame.poll || payload;
    // dcm's poll_updated frame is a viewer-independent projection
    // (serialize_poll) — it never carries voted_option_ids, which dcm only
    // ever adds to this viewer's own vote/create/close REST response. A
    // frame arriving after a REST-derived vote is known must not wipe that
    // locally-known selection; carry it forward when the frame is silent
    // about it, never invert it from frame data that structurally can't
    // contain it.
    const previousVotedOptionIds = previous.poll?.voted_option_ids;
    const poll = incomingPoll.voted_option_ids === undefined && previousVotedOptionIds
      ? { ...incomingPoll, voted_option_ids: previousVotedOptionIds }
      : incomingPoll;
    return { ...state, messages: mergeMessageById(state.messages, { ...previous, poll }), polls: mergeById(state.polls, poll) };
  }
  if (frame.type === 'read_state') {
    const userId = frame.user_id ?? payload.user_id;
    const lastReadAt = frame.last_read_at ?? payload.last_read_at;
    if (conversationId == null || userId == null || lastReadAt == null) return state;
    const key = `${conversationId}:${userId}`;
    return { ...state, receipts: { ...state.receipts, [key]: { ...state.receipts[key], conversation_id: conversationId, user_id: userId, last_read_at: lastReadAt } } };
  }
  if (frame.type === 'thread_read_state') {
    const rootId = frame.root_id ?? payload.root_id;
    const userId = frame.user_id ?? payload.user_id;
    const lastReadAt = frame.last_read_at ?? payload.last_read_at;
    if (rootId == null || userId == null || lastReadAt == null) return state;
    const key = `thread:${rootId}:${userId}`;
    return { ...state, receipts: { ...state.receipts, [key]: { ...state.receipts[key], root_id: rootId, user_id: userId, last_read_at: lastReadAt } } };
  }
  if (frame.type === 'message_deleted') {
    const previous = state.messages[frame.message_id] || {};
    return { ...state, messages: { ...state.messages, [frame.message_id]: { ...previous, id: frame.message_id, deleted_at: frame.deleted_at, deleted_by: frame.deleted_by, body: null, title: null, link_target: null } } };
  }
  if (frame.type === 'conversation_upsert') return { ...state, conversations: mergeConversationById(state.conversations, payload) };
  // `archived` true means put away, false means brought back: apply what the frame says.
  if (frame.type === 'conversation_archived') {
    // A chat this page never read would become a nameless row: the refetch of the list's head reads it.
    if (!state.conversations[conversationId]) return state;
    const archived = frame.archived ?? payload.archived;
    return { ...state, conversations: mergeConversationById(state.conversations, { ...payload, id: conversationId, ...archivedPatch(archived !== false, payload) }) };
  }
  if (frame.type === 'participant_changed') return { ...state, conversations: mergeConversationById(state.conversations, { ...payload, id: conversationId }) };
  return state;
}

export function MessagingProvider({ children, filters = {}, activeConversationId = null, api = DEFAULT_API, active = true }) {
  const { subscribe, onReconnect } = useRealtime();
  const { user, loading: authLoading } = useContext(AuthContext) || {};
  useResetDraftsOnUserChange(user?.id, authLoading);
  const [cache, dispatch] = useReducer(messagingReducer, EMPTY_CACHE);
  const cacheRef = useRef(cache);
  cacheRef.current = cache;
  const listRefetchRef = useRef({ running: false, again: false });
  const archivedShownRef = useRef(false);
  const activeRef = useRef(active);
  // Counts the changes of the signed-in person: an answer that was asked for before one is not kept.
  const epochRef = useRef(0);
  const previousUserIdRef = useRef(undefined);
  const activeIdRef = useRef(activeConversationId);
  const seenEventsRef = useRef(new Set());
  const filtersRef = useRef(filters);
  // Per-poll "latest tap wins" token: rapid successive taps race, and a stale
  // response (revert on failure, or reconcile on success) must not clobber a
  // newer optimistic state that has already superseded it.
  const pollVoteTokensRef = useRef({});
  activeIdRef.current = activeConversationId;
  activeRef.current = active;
  filtersRef.current = filters;

  // The list asked to show chats that were put away: the request carries include_archived.
  const listFilters = useCallback(() => (archivedShownRef.current ? { ...filtersRef.current, include_archived: true } : filtersRef.current), []);
  const refreshConversations = useCallback(async () => {
    const epoch = epochRef.current;
    const response = await api.listConversations(listFilters());
    if (epoch === epochRef.current) dispatch({ type: 'conversationsLoaded', results: resultsOf(response), nextCursor: response?.next_cursor });
    return response;
  }, [api, listFilters]);
  // After a live change of a chat that may move it in the list, read the first page again
  // (one request at a time; a change that arrives meanwhile asks for one more round).
  const refetchListHead = useCallback(async () => {
    const state = listRefetchRef.current;
    if (state.running) { state.again = true; return; }
    state.running = true;
    try {
      do {
        state.again = false;
        const epoch = epochRef.current;
        const response = await api.listConversations(listFilters());
        if (epoch === epochRef.current) dispatch({ type: 'conversationsLoaded', results: resultsOf(response), nextCursor: response?.next_cursor, keepCursor: true });
      } while (state.again);
    } catch { /* the next live change or reconnect tries again */ } finally { state.running = false; }
  }, [api, listFilters]);
  const refreshUnread = useCallback(async () => {
    const epoch = epochRef.current;
    const unread = await api.getUnreadCount();
    if (epoch === epochRef.current) dispatch({ type: 'unreadLoaded', unread });
    return unread;
  }, [api]);
  const refreshThread = useCallback(async (conversationId = activeIdRef.current, { cursor } = {}) => {
    if (conversationId == null) return null;
    const epoch = epochRef.current;
    const response = await api.listMessages(conversationId, ...(cursor ? [{ cursor }] : []));
    if (epoch === epochRef.current) dispatch({ type: 'messagesLoaded', conversationId, results: resultsOf(response), nextCursor: response?.next_cursor });
    return response;
  }, [api]);
  // A first page that was already fetched (older server, see useMessageWindow).
  const adoptThreadPage = useCallback((conversationId, response) => dispatch({ type: 'messagesLoaded', conversationId, results: resultsOf(response), nextCursor: response?.next_cursor }), []);
  const loadMoreMessages = useCallback((conversationId = activeIdRef.current) => {
    const cursor = cache.cursors.messages[conversationId];
    return cursor ? refreshThread(conversationId, { cursor }) : Promise.resolve(null);
  }, [cache.cursors.messages, refreshThread]);
  const loadThreadReplies = useCallback(async (rootId, { cursor } = {}) => {
    const response = await api.listThread(rootId, { cursor });
    dispatch({ type: 'threadLoaded', rootId, results: resultsOf(response), nextCursor: response?.next_cursor });
    return response;
  }, [api]);
  const getMessageReadStatus = useCallback((messageId) => api.getReadStatus(messageId), [api]);
  const loadMoreConversations = useCallback(async () => {
    const cursor = cache.cursors.conversations;
    if (!cursor) return null;
    const epoch = epochRef.current;
    const response = await api.listConversations({ ...listFilters(), cursor });
    if (epoch === epochRef.current) dispatch({ type: 'conversationsLoaded', results: resultsOf(response), nextCursor: response?.next_cursor });
    return response;
  }, [api, cache.cursors.conversations, listFilters]);
  // Chats that were put away are only read when a list asks for them.
  const showArchivedConversations = useCallback((shown) => {
    const next = Boolean(shown);
    if (archivedShownRef.current === next) return Promise.resolve(null);
    archivedShownRef.current = next;
    // An inactive provider asks for nothing; its next read already carries the flag.
    return next && activeRef.current ? refreshConversations() : Promise.resolve(null);
  }, [refreshConversations]);
  const updateConversation = useCallback((conversation) => {
    dispatch({ type: 'conversationUpsert', conversation });
    return conversation;
  }, []);
  const setConversationArchived = useCallback(async (conversationId, archived) => {
    const conversation = await api.archiveConversation(conversationId, archived);
    return updateConversation({ ...conversation, id: conversation?.id ?? conversationId, ...archivedPatch(archived, conversation || {}) });
  }, [api, updateConversation]);
  const setConversationPreferences = useCallback(async (conversationId, patch) => {
    const conversation = await api.patchConversationPreferences(conversationId, patch);
    return updateConversation({ ...conversation, id: conversation?.id ?? conversationId, ...patch });
  }, [api, updateConversation]);
  const markConversationAsRead = useCallback(async (conversationId, readAt) => {
    const result = await api.markConversationRead(conversationId, readAt);
    dispatch({ type: 'conversationRead', conversationId });
    return result;
  }, [api]);
  const openGroupConversation = useCallback(async (payload) => {
    const conversation = await api.createGroupConversation(payload);
    return updateConversation(conversation);
  }, [api, updateConversation]);
  const openBroadcastConversation = useCallback(async (payload) => {
    const conversation = await api.createBroadcastConversation(payload);
    return updateConversation(conversation);
  }, [api, updateConversation]);
  const openDirectConversation = useCallback(async (payload) => {
    const conversation = await api.createDirectConversation(payload);
    return updateConversation(conversation);
  }, [api, updateConversation]);
  // A write the server refuses because the other account was deleted: the chat is one of a deleted account from now on.
  const noteDeletedAccount = useCallback((error, conversationId) => {
    if (error?.response?.data?.code !== 'Messaging.ACCOUNT_DELETED' || conversationId == null) return false;
    dispatch({
      type: 'conversationUpsert',
      conversation: { id: conversationId, other_user_deleted: true, can_post: false, can_announce: false, can_create_poll: false },
    });
    return true;
  }, []);
  const sendMessage = useCallback(async (conversationId, payload, { clientRequestId, retry = false } = {}) => {
    const requestId = clientRequestId || payload.client_request_id;
    const optimistic = {
      id: `local-${requestId}`,
      conversation_id: conversationId,
      kind: payload.kind || 'chat',
      body: payload.body || '',
      title: payload.title || null,
      link_target: payload.link_target || null,
      reply_to: payload.reply_to || null,
      client_request_id: requestId,
      created_at: new Date().toISOString(),
      status: 'pending',
      sender: user ? { id: user.id, display_name: user.display_name || user.username } : undefined,
      ...(retry ? {} : {}),
    };
    if (!retry) dispatch({ type: 'messageOptimistic', message: optimistic });
    else dispatch({ type: 'messageReconciled', message: { ...optimistic, status: 'pending', error: null } });
    const epoch = epochRef.current;
    try {
      const message = await api.createMessage(conversationId, { ...payload, client_request_id: requestId }, { idempotencyKey: requestId });
      if (epoch === epochRef.current) dispatch({ type: 'messageReconciled', message: { ...message, conversation_id: message?.conversation_id ?? conversationId, client_request_id: message?.client_request_id ?? requestId } });
      return message;
    } catch (error) {
      if (epoch === epochRef.current) {
        if (noteDeletedAccount(error, conversationId)) dispatch({ type: 'messageDropped', clientRequestId: requestId });
        else dispatch({ type: 'messageFailed', clientRequestId: requestId, error: extractApiErrorMessage(error) });
      }
      throw error;
    }
  }, [api, noteDeletedAccount, user]);
  const sendAttachments = useCallback(async (conversationId, formData, { clientRequestId, optimisticMessage, retry = false, onUploadProgress } = {}) => {
    const optimistic = {
      id: `local-${clientRequestId}`, conversation_id: conversationId, kind: 'chat', body: optimisticMessage?.body || '',
      reply_to: optimisticMessage?.reply_to || null, client_request_id: clientRequestId, created_at: new Date().toISOString(), status: 'pending',
      sender: user ? { id: user.id, display_name: user.display_name || user.username } : undefined,
      attachments: optimisticMessage?.attachments || [],
    };
    if (!retry) dispatch({ type: 'messageOptimistic', message: optimistic });
    else dispatch({ type: 'messageReconciled', message: { ...optimistic, status: 'pending', error: null } });
    const epoch = epochRef.current;
    try {
      const message = await api.uploadAttachments(conversationId, formData, { idempotencyKey: clientRequestId, onUploadProgress });
      if (epoch === epochRef.current) dispatch({ type: 'messageReconciled', message: { ...message, conversation_id: message?.conversation_id ?? conversationId, client_request_id: message?.client_request_id ?? clientRequestId } });
      return message;
    } catch (error) {
      if (epoch === epochRef.current) {
        if (noteDeletedAccount(error, conversationId)) dispatch({ type: 'messageDropped', clientRequestId });
        else dispatch({ type: 'messageFailed', clientRequestId, error: extractApiErrorMessage(error) });
      }
      throw error;
    }
  }, [api, noteDeletedAccount, user]);
  const patchMessage = useCallback((message) => dispatch({ type: 'messagePatched', message }), []);
  // Pages the timeline window loaded join the cache, which is where actions and frames work.
  const mergeLoadedMessages = useCallback((results, snapshot) => dispatch({ type: 'messagesWindowLoaded', results: results || [], snapshot }), []);
  const markReplyThreadRead = useCallback(async (rootId, readAt) => {
    const result = await api.markThreadRead(rootId, readAt);
    // The mark-read response's `last_read_at` maps onto the cached root
    // message's `thread_last_read_at` field — different key names, same
    // value; this is the only place the client ever learns this viewer's own
    // thread receipt, since it's REST-only and never rides a realtime frame.
    const previous = cache.messages[rootId];
    if (previous && result?.last_read_at !== undefined) patchMessage({ ...previous, thread_last_read_at: result.last_read_at });
    return result;
  }, [api, cache.messages, patchMessage]);
  // Keep this API-backed action deliberately distinct from the cache-merge
  // helper above. The server remains the authority for author/moderator rights.
  const editMessage = useCallback(async (messageId, patch) => {
    let result;
    try {
      result = await api.patchMessage(messageId, patch);
    } catch (error) {
      noteDeletedAccount(error, cache.messages[messageId]?.conversation_id);
      throw error;
    }
    const message = result?.message || result;
    patchMessage({ ...(cache.messages[messageId] || { id: messageId }), ...(message || {}), id: message?.id ?? messageId });
    return result;
  }, [api, cache.messages, noteDeletedAccount, patchMessage]);
  const removeMessage = useCallback(async (messageId) => {
    const result = await api.deleteMessage(messageId);
    const message = result?.message || result;
    const previous = cache.messages[messageId] || { id: messageId };
    patchMessage({
      ...previous,
      ...(message || {}),
      id: message?.id ?? messageId,
      deleted_at: message?.deleted_at ?? previous.deleted_at ?? new Date().toISOString(),
      deleted_by: message?.deleted_by ?? previous.deleted_by ?? user?.id,
      body: null,
      title: null,
      link_target: null,
    });
    return result;
  }, [api, cache.messages, patchMessage, user]);
  const toggleReaction = useCallback(async (messageId, emoji, active) => {
    const message = cache.messages[messageId] || { id: messageId };
    const reactions = message.reactions || [];
    const current = reactions.find((reaction) => reaction.emoji === emoji);
    const nextReactions = active
      ? reactions.map((reaction) => reaction.emoji === emoji ? { ...reaction, reacted: false, count: Math.max(0, (reaction.count || 1) - 1) } : reaction).filter((reaction) => reaction.count !== 0)
      : current
        ? reactions.map((reaction) => reaction.emoji === emoji ? { ...reaction, reacted: true, count: (reaction.count || 0) + 1 } : reaction)
        : [...reactions, { emoji, count: 1, reacted: true }];
    patchMessage({ ...message, reactions: nextReactions });
    try {
      const result = active ? await api.removeReaction(messageId, emoji) : await api.addReaction(messageId, emoji);
      // Same aggregate-only shape as the realtime `reaction` frame (serialize_reactions
      // never returns a per-viewer `reacted` flag) — merge the server's confirmed
      // counts with the reacted flags nextReactions already computed correctly,
      // rather than letting the reacted-less server array wipe them.
      const confirmedCounts = result?.reactions || result?.message?.reactions;
      const nextByEmoji = new Map(nextReactions.map((reaction) => [reaction.emoji, reaction]));
      const reactions = confirmedCounts ? confirmedCounts.map((reaction) => ({ ...reaction, reacted: reaction.reacted ?? nextByEmoji.get(reaction.emoji)?.reacted ?? false })) : nextReactions;
      patchMessage({ ...message, ...(result?.message || result), reactions });
      return result;
    } catch (error) { patchMessage(message); noteDeletedAccount(error, message.conversation_id); throw error; }
  }, [api, cache.messages, noteDeletedAccount, patchMessage]);
  const createConversationPoll = useCallback(async (conversationId, payload, { clientRequestId } = {}) => {
    let poll;
    try {
      poll = await api.createPoll(conversationId, { ...payload, client_request_id: clientRequestId }, { idempotencyKey: clientRequestId });
    } catch (error) {
      noteDeletedAccount(error, conversationId);
      throw error;
    }
    const messageId = poll?.message_id;
    if (messageId == null) throw new Error('Poll response is missing message_id');
    patchMessage({ id: messageId, conversation_id: poll.conversation_id ?? conversationId, created_at: new Date().toISOString(), kind: 'poll', poll });
    return poll;
  }, [api, noteDeletedAccount, patchMessage]);
  const castPollVote = useCallback(async (messageId, poll, optionIds) => {
    // Optimistic tap-to-vote (MSG-6g), following the same immediate-patch /
    // reconcile-or-revert shape `toggleReaction` already uses. The previous poll
    // (pre-tap) is captured up front so a failure can revert to it exactly, not to
    // whatever `cache.messages` happens to hold when the error arrives.
    const message = cache.messages[messageId] || { id: messageId };
    const previousPoll = message.poll || poll;
    // Project from `previousPoll` (the freshest known state in the shared cache),
    // never from the caller-supplied `poll` param -- `PollCard` is a "dumb",
    // prop-driven component that may still be holding the pre-first-tap `poll`
    // it was originally passed when a second rapid tap fires, and projecting
    // counts from that stale baseline would compute a wrong transient
    // vote_count/voters in the SHARED cache (visible to every consumer, not
    // just this component's own render).
    const optimisticPoll = applyOptimisticVote(previousPoll, previousPoll.voted_option_ids, optionIds, user?.id);
    const token = {};
    pollVoteTokensRef.current[poll.id] = token;
    patchMessage({ ...message, poll: optimisticPoll });
    try {
      const result = await api.votePoll(poll.id, optionIds);
      // A newer tap already started (and will reconcile/revert for itself) --
      // applying this now-stale response would stomp on it.
      if (pollVoteTokensRef.current[poll.id] !== token) return result;
      const nextPoll = { ...poll, ...(result?.poll || result) };
      patchMessage({ ...(cache.messages[messageId] || { id: messageId }), poll: nextPoll });
      return result;
    } catch (error) {
      if (pollVoteTokensRef.current[poll.id] === token) {
        // A poll that arrived live has no `voted_option_ids` yet: "no vote" is the state to go back to.
        patchMessage({ ...(cache.messages[messageId] || { id: messageId }), poll: { ...previousPoll, voted_option_ids: previousPoll.voted_option_ids ?? [] } });
      }
      noteDeletedAccount(error, message.conversation_id ?? poll.conversation_id);
      throw error;
    }
  }, [api, cache.messages, noteDeletedAccount, patchMessage, user]);
  const closeConversationPoll = useCallback(async (messageId, poll) => {
    let result;
    try {
      result = await api.closePoll(poll.id);
    } catch (error) {
      noteDeletedAccount(error, cache.messages[messageId]?.conversation_id ?? poll.conversation_id);
      throw error;
    }
    const nextPoll = { ...poll, ...(result?.poll || result), closed_at: result?.poll?.closed_at || result?.closed_at || new Date().toISOString() };
    patchMessage({ ...(cache.messages[messageId] || { id: messageId }), poll: nextPoll });
    return result;
  }, [api, cache.messages, noteDeletedAccount, patchMessage]);
  const loadConversationConfig = useCallback((conversationId) => api.getConversationConfig(conversationId), [api]);
  const saveConversationConfig = useCallback((conversationId, patch) => api.patchConversationConfig(conversationId, patch), [api]);
  const refresh = useCallback(async () => Promise.all([refreshConversations(), refreshUnread(), refreshThread()]), [refreshConversations, refreshThread, refreshUnread]);

  // `/api/messaging/` is authenticated-only (design §REST). Host apps mount
  // MessagingProvider inside NotificationsProvider, which itself renders its
  // children regardless of auth state — so without this gate a provider
  // mounted before login completes fires three REST calls that spuriously
  // 401. Defaults to true (matches chunk 1's existing tests/harness usage,
  // which don't pass it); a host app gates it with `active={authenticated}`.
  useEffect(() => { if (active) refresh().catch(() => {}); }, [active, refresh]);
  // Another person, or none: nothing of the previous person stays (not on the first load, not while
  // auth still loads). A person who signs in is served from a fresh read.
  const userId = user?.id ?? null;
  useEffect(() => {
    if (authLoading) return;
    const previous = previousUserIdRef.current;
    previousUserIdRef.current = userId;
    if (previous === undefined || previous === userId) return;
    epochRef.current += 1;
    archivedShownRef.current = false;
    pollVoteTokensRef.current = {};
    seenEventsRef.current.clear();
    dispatch({ type: 'cacheReset' });
    if (activeRef.current) refresh().catch(() => {});
  }, [authLoading, userId, refresh]);
  useEffect(() => subscribe(MESSAGING_ENVELOPE, (frame) => {
    if (frame.event_id && seenEventsRef.current.has(frame.event_id)) return;
    if (frame.event_id) {
      seenEventsRef.current.add(frame.event_id);
      if (seenEventsRef.current.size > 500) seenEventsRef.current.delete(seenEventsRef.current.values().next().value);
    }
    dispatch({ type: 'frame', frame, activeConversationId: activeIdRef.current });
    if (frame.type === 'conversation_upsert') {
      const incoming = frame.conversation || frame;
      const known = cacheRef.current.conversations[frame.conversation_id ?? incoming.id];
      const orderMayChange = !known || incoming.last_message_at !== undefined || incoming.last_message !== undefined;
      if (orderMayChange) refetchListHead();
    } else if (frame.type === 'conversation_archived' && !cacheRef.current.conversations[frame.conversation_id]) {
      // A chat brought back that this page never read is only a stub: read the row.
      refetchListHead();
    }
  }), [subscribe, refetchListHead]);
  useEffect(() => {
    if (!active || !onReconnect) return undefined;
    return onReconnect(() => { refresh().catch(() => {}); });
  }, [active, onReconnect, refresh]);

  const value = useMemo(() => ({
    api, cache, updateConversation, mergeLoadedMessages, refresh, refreshConversations, refreshUnread, refreshThread, adoptThreadPage, loadMoreMessages, loadThreadReplies, getMessageReadStatus, loadMoreConversations, showArchivedConversations,
    setConversationArchived, setConversationPreferences, openGroupConversation,
    markConversationRead: markConversationAsRead, markThreadRead: markReplyThreadRead,
    openBroadcastConversation, openDirectConversation, sendMessage, sendAttachments, editMessage, removeMessage, toggleReaction, createConversationPoll, castPollVote, closeConversationPoll,
    loadConversationConfig, saveConversationConfig, currentUser: user, getAttachment: api.getAttachment,
    getAttachmentThumbnail: api.getAttachmentThumbnail, activeConversationId,
  }), [api, cache, updateConversation, mergeLoadedMessages, refresh, refreshConversations, refreshUnread, refreshThread, adoptThreadPage, loadMoreMessages, loadThreadReplies, getMessageReadStatus, loadMoreConversations, showArchivedConversations,
    setConversationArchived, setConversationPreferences, openGroupConversation, markConversationAsRead, markReplyThreadRead,
    openBroadcastConversation, openDirectConversation, sendMessage, sendAttachments, editMessage, removeMessage, toggleReaction, createConversationPoll, castPollVote, closeConversationPoll,
    loadConversationConfig, saveConversationConfig, user, api.getAttachment, api.getAttachmentThumbnail, activeConversationId]);
  return <MessagingContext.Provider value={value}>{children}</MessagingContext.Provider>;
}

export function useMessaging() {
  const context = useOptionalMessaging();
  if (!context) throw new Error('useMessaging must be used within a MessagingProvider');
  return context;
}

export function useOptionalMessaging() {
  return useContext(MessagingContext);
}
