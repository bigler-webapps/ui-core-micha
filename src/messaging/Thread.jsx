import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AuthContext } from '../auth/AuthContext';
import { LegacyThreadReplies, legacyRepliesOf } from './LegacyThreadReplies';
import { buildTimelineItems, compareMessages, isDeletedSender, isOwnMessage, messageText } from './messageTimeline';
import { MESSAGING_ENVELOPE, useMessaging } from './MessagingProvider';
import { newestAnnouncement, PinnedAnnouncementBar } from './PinnedAnnouncementBar';
import { receiptStampFor } from './ReadTicks';
import { showsReadMark, TimelineDayHeading, TimelineMessageRow, TimelineNewMarker } from './TimelineRows';
import { useMessageInView } from './useMessageInView';
import { useMessageWindow } from './useMessageWindow';
import { ReadStatusContext, useReadStatusBatch } from './useReadStatusBatch';
import { useTimelineScroll } from './useTimelineScroll';
import { useRealtime } from '../notifications/realtime';

const HIGHLIGHT_MS = 2000;

function replyToId(message) { return message.reply_to_id ?? message.reply_to; }

/**
 * The timeline of one chat: newest at the bottom, own messages right, answers at their
 * time with a quote, days as small headings, "Neu" at the first new message.
 *
 * The loaded stretch lives in `useMessageWindow` (pages, jumps, catching up), the
 * reading position in `useTimelineScroll`, the rows in `TimelineRows`. A server without
 * windows is detected on the first page; then the provider's page and the toggle for
 * answers (`LegacyThreadReplies`) work as before.
 *
 * `fillHeight` lifts the 560px cap for a host that wants the chat to fill the page.
 */
export function Thread({ conversationId, onReplyTargetChange, canModerateMessages = false, onAnnouncementLink, fillHeight = false }) {
  const { t } = useTranslation();
  const { user } = useContext(AuthContext) || {};
  const { api, cache, updateConversation, mergeLoadedMessages, loadMoreMessages, loadThreadReplies, markConversationRead, markThreadRead, adoptThreadPage } = useMessaging();
  const { subscribe, onReconnect } = useRealtime();
  const [replyingTo, setReplyingTo] = useState(null);
  const [openThreads, setOpenThreads] = useState({});
  const [legacyState, setLegacyState] = useState({ loadingOlder: false, error: null });
  const [highlightId, setHighlightId] = useState(null);
  const [unseen, setUnseen] = useState(0);
  const [liveText, setLiveText] = useState('');
  const highlightTimer = useRef(null);
  const tailRef = useRef({ key: null, lastId: null, readOn: 0 });

  const win = useMessageWindow({ conversationId, personId: user?.id ?? null, cacheMessages: cache.messages, markRead: markConversationRead, mergeMessages: mergeLoadedMessages, onReconnect, api });
  const legacy = win.phase === 'legacy';
  const conversation = cache.conversations[conversationId];
  const fullConversation = useMemo(() => (win.detail ? { ...conversation, ...win.detail } : conversation), [conversation, win.detail]);

  const roots = useMemo(() => (legacy
    ? Object.values(cache.messages).filter((message) => message.conversation_id === conversationId && !replyToId(message)).sort(compareMessages)
    : []), [legacy, cache.messages, conversationId]);
  const messages = legacy ? roots : win.messages;
  const items = useMemo(() => buildTimelineItems(messages, {
    userId: user?.id,
    conversationKind: fullConversation?.kind,
    firstUnreadId: legacy ? null : win.firstUnreadId,
  }), [messages, user?.id, fullConversation?.kind, legacy, win.firstUnreadId]);

  const legacyCursor = cache.cursors.messages[conversationId];
  const ready = win.phase === 'ready' || legacy;
  const canLoadOlder = legacy ? Boolean(legacyCursor) : win.hasOlder;

  const highlight = useCallback((id) => {
    clearTimeout(highlightTimer.current);
    setHighlightId(String(id));
    highlightTimer.current = setTimeout(() => setHighlightId(null), HIGHLIGHT_MS);
  }, []);
  useEffect(() => () => clearTimeout(highlightTimer.current), []);

  const loadOlderLegacy = useCallback(async () => {
    setLegacyState((current) => ({ ...current, loadingOlder: true, error: null }));
    try { await loadMoreMessages(conversationId); setLegacyState((current) => ({ ...current, loadingOlder: false })); } catch { setLegacyState((current) => ({ ...current, loadingOlder: false, error: t('MessagingThread.LOAD_ERROR') })); }
  }, [conversationId, loadMoreMessages, t]);
  const loadOlder = legacy ? loadOlderLegacy : win.loadOlder;
  const loadingOlder = legacy ? legacyState.loadingOlder : win.loadingOlder;

  const scroll = useTimelineScroll({
    items,
    ready,
    hasNewer: win.hasNewer,
    focus: legacy ? null : win.focus,
    resetKey: conversationId,
    // After a failed page only the button asks again: scrolling must not repeat the request.
    onNearTop: () => { if (canLoadOlder && !loadingOlder && !win.olderFailed && !legacyState.error) loadOlder(); },
    onNearBottom: () => { if (!legacy && win.hasNewer && !win.loadingNewer) win.loadNewer(); },
    onReachEnd: () => setUnseen(0),
    onFocused: (focus) => {
      if (focus.kind === 'message') highlight(focus.target);
      if (focus.kind === 'end') setUnseen(0);
    },
  });

  // The chat's rights (can_post, can_announce, ...) reach the field through the provider's cache.
  useEffect(() => { if (win.detail?.id != null) updateConversation?.(win.detail); }, [win.detail, updateConversation]);

  // The newest announcement stays in reach: a bar while its card is out of sight (or not loaded).
  const pinned = useMemo(() => (legacy ? null : newestAnnouncement({ messages, cacheMessages: cache.messages, conversationId, reported: win.detail?.latest_announcement })),
    [legacy, messages, cache.messages, conversationId, win.detail?.latest_announcement]);
  const pinnedInView = useMessageInView({ scrollRef: scroll.scrollRef, messageId: pinned?.id, version: items });

  useEffect(() => { setUnseen(0); setReplyingTo(null); setLiveText(''); setOpenThreads({}); setLegacyState({ loadingOlder: false, error: null }); }, [conversationId, user?.id]);

  // Older server: the provider owns the first page. The window's one request already
  // brought it, so it is handed on and not asked for again.
  const adoptedRef = useRef(null);
  useLayoutEffect(() => {
    if (!legacy || conversationId == null || adoptedRef.current === win.legacyPage) return;
    adoptedRef.current = win.legacyPage;
    adoptThreadPage(conversationId, win.legacyPage);
    markConversationRead(conversationId).catch(() => {});
  }, [legacy, conversationId, win.legacyPage, adoptThreadPage, markConversationRead]);

  // Re-mark read when a live message frame arrives for the open chat, so the read
  // count of a person paying attention does not lag. Never for a chat without belonging.
  useEffect(() => {
    if (conversationId == null || !win.isMember) return undefined;
    return subscribe(MESSAGING_ENVELOPE, (frame) => {
      if (frame.type !== 'message') return;
      const frameConversationId = frame.conversation_id ?? frame.message?.conversation_id;
      if (String(frameConversationId) !== String(conversationId)) return;
      if (document.visibilityState === 'hidden') return;
      markConversationRead(conversationId).catch(() => {});
    });
  }, [conversationId, markConversationRead, subscribe, win.isMember]);

  useEffect(() => {
    if (replyingTo && cache.messages[replyingTo.id]?.deleted_at) {
      setReplyingTo(null);
      onReplyTargetChange?.(null);
    }
  }, [cache.messages, onReplyTargetChange, replyingTo]);

  // New messages at the tail: own ones go to the end, others are announced to a screen
  // reader and, for somebody reading further up, counted behind the button.
  useEffect(() => {
    const last = messages[messages.length - 1];
    const previous = tailRef.current;
    tailRef.current = { key: conversationId, lastId: last?.id ?? null, readOn: win.readOnSeq };
    if (!last || previous.key !== conversationId || previous.lastId == null || previous.readOn !== win.readOnSeq) return;
    if (String(previous.lastId) === String(last.id)) return;
    const index = messages.findIndex((message) => String(message.id) === String(previous.lastId));
    if (index < 0) return;
    const arrived = messages.slice(index + 1);
    if (arrived.some((message) => isOwnMessage(message, user?.id))) { scroll.scrollToEnd(); setUnseen(0); }
    const incoming = arrived.filter((message) => !isOwnMessage(message, user?.id));
    if (!incoming.length) return;
    const newest = incoming[incoming.length - 1];
    const sender = isDeletedSender(newest, fullConversation, user?.id)
      ? t('MessagingThread.DELETED_ACCOUNT')
      : (newest.sender?.display_name || t('MessagingThread.UNKNOWN_SENDER'));
    const text = messageText(newest, t('MessagingThread.QUOTE_ATTACHMENT'));
    setLiveText(text ? t('MessagingThread.ANNOUNCE_NEW', { sender, text }) : t('MessagingThread.ANNOUNCE_NEW_PLAIN', { sender }));
    if (!scroll.isAtEnd()) setUnseen((count) => count + incoming.length);
    // Only a change of the messages is of interest here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  // Read marks: one batched request for the whole timeline, refreshed by live read marks.
  const canSeeReceipts = Boolean(fullConversation?.can_see_read_receipts);
  const readMarkIds = useMemo(() => (win.phase !== 'ready' || (fullConversation?.kind !== 'direct' && fullConversation?.can_see_read_receipts === false)
    ? []
    : messages.filter((message) => showsReadMark(message, isOwnMessage(message, user?.id), canSeeReceipts)).map((message) => String(message.id))), [win.phase, messages, user?.id, canSeeReceipts, fullConversation?.kind, fullConversation?.can_see_read_receipts]);
  const receiptStamp = useMemo(() => receiptStampFor(cache.receipts, conversationId), [cache.receipts, conversationId]);
  const batch = useReadStatusBatch({ conversationId, messageIds: readMarkIds, stamp: fullConversation?.kind === 'direct' ? '' : receiptStamp, enabled: win.phase === 'ready', api });

  const reply = useCallback((message) => { setReplyingTo(message); onReplyTargetChange?.(message); }, [onReplyTargetChange]);
  const jumpToMessage = useCallback((messageId) => {
    if (legacy) {
      const target = [...(scroll.scrollRef.current?.querySelectorAll('[data-message-id]') || [])].find((element) => String(element.dataset.messageId) === String(messageId));
      target?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
      return;
    }
    win.jumpTo(messageId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legacy, win.jumpTo]);
  const toggleReplies = useCallback(async (root) => {
    if (!openThreads[root.id]) {
      try { await loadThreadReplies(root.id); } catch { setLegacyState((current) => ({ ...current, error: t('MessagingThread.REPLIES_ERROR') })); return; }
      markThreadRead(root.id).catch(() => {});
    }
    setOpenThreads((current) => ({ ...current, [root.id]: !current[root.id] }));
  }, [openThreads, loadThreadReplies, markThreadRead, t]);
  const goToEnd = () => { setUnseen(0); if (win.hasNewer) win.jumpToEnd(); else scroll.scrollToEnd(); };

  const loading = win.phase === 'loading';
  const failed = win.phase === 'error';
  const errorText = legacyState.error || (win.jumpFailed ? t('MessagingThread.JUMP_ERROR') : null);
  const renderLegacyReplies = (message) => {
    const replies = legacyRepliesOf(cache.messages, message);
    return <LegacyThreadReplies root={message} replies={replies} open={Boolean(openThreads[message.id])} receipts={cache.receipts} userId={user?.id} conversation={fullConversation} canShowReadTicks={(item) => showsReadMark(item, isOwnMessage(item, user?.id), false)} onToggle={toggleReplies} onReply={reply} onJumpToMessage={jumpToMessage} onAnnouncementLink={onAnnouncementLink} canModerateMessages={canModerateMessages} />;
  };
  const newButtonLabel = unseen > 0 ? t('MessagingThread.NEW_MESSAGES', { count: unseen }) : t('MessagingThread.JUMP_TO_LATEST');

  return (
    // flex: 1, minHeight: 0 (here and on the scroll Box below) lets Thread shrink to fit
    // when a host embeds it in a fixed-height flex column (header + Thread + Composer on
    // one screen); both are no-ops outside a flex context. maxHeight keeps the 560px cap
    // for a host that does not limit the height, unless `fillHeight` lifts it.
    <ReadStatusContext.Provider value={win.phase === 'ready' ? batch : null}>
      <Stack spacing={1} sx={{ minWidth: 0, flex: 1, minHeight: 0, position: 'relative' }}>
        {pinned && !pinnedInView && <PinnedAnnouncementBar announcement={pinned} onOpen={jumpToMessage} />}
        {errorText && <Alert severity="error" role="alert">{errorText}</Alert>}
        <Box role="status" aria-live="polite" aria-atomic="true" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>{liveText}</Box>
        <Box ref={scroll.scrollRef} onScroll={scroll.onScroll} role="region" tabIndex={0} aria-label={t('MessagingThread.TIMELINE')} aria-busy={loading || undefined} sx={{ flex: 1, minHeight: 0, maxHeight: fillHeight ? 'none' : 560, overflowY: 'auto', overflowX: 'hidden', overflowAnchor: 'none', px: 0.5 }}>
          <Box ref={scroll.contentRef}>
            {canLoadOlder && <Box textAlign="center" py={1}><Button onClick={loadOlder} disabled={loadingOlder}>{loadingOlder ? <CircularProgress size={18} aria-label={t('MessagingThread.LOADING')} /> : t('MessagingThread.LOAD_OLDER')}</Button></Box>}
            {win.olderFailed && <Alert severity="error" role="alert">{t('MessagingThread.LOAD_OLDER_ERROR')}</Alert>}
            {failed && <Alert severity="error" role="alert" action={<Button color="inherit" size="small" onClick={win.retry}>{t('MessagingThread.RETRY')}</Button>}>{t('MessagingThread.LOAD_ERROR')}</Alert>}
            {/* The spinner only stands in for an empty timeline: a chat that is already
                shown keeps its messages while it refreshes in the background. */}
            {loading && !items.length && <Box textAlign="center" py={4}><CircularProgress size={20} aria-label={t('MessagingThread.LOADING')} /></Box>}
            {!loading && !failed && !items.length && <Typography color="text.secondary" textAlign="center" py={4}>{t('MessagingThread.EMPTY')}</Typography>}
            <Stack>
              {items.map((item) => {
                if (item.type === 'day') return <TimelineDayHeading key={item.key} date={item.date} />;
                if (item.type === 'new') return <TimelineNewMarker key={item.key} />;
                return <TimelineMessageRow key={item.key} item={item} conversation={fullConversation} highlighted={highlightId === String(item.message.id)} canSeeReceipts={canSeeReceipts} canModerateMessages={canModerateMessages} onReply={reply} onJumpToMessage={jumpToMessage} onAnnouncementLink={onAnnouncementLink} legacyReplies={legacy ? renderLegacyReplies(item.message) : undefined} />;
              })}
            </Stack>
            {win.hasNewer && <Box textAlign="center" py={1}><Button onClick={win.loadNewer} disabled={win.loadingNewer}>{win.loadingNewer ? <CircularProgress size={18} aria-label={t('MessagingThread.LOADING')} /> : t('MessagingThread.LOAD_NEWER')}</Button></Box>}
          </Box>
        </Box>
        {(unseen > 0 || win.hasNewer) && <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 8, display: 'flex', justifyContent: 'center', pointerEvents: 'none', '& > *': { pointerEvents: 'auto' } }}>
          <Button variant="contained" size="small" onClick={goToEnd} aria-label={newButtonLabel}>{newButtonLabel}</Button>
        </Box>}
      </Stack>
    </ReadStatusContext.Provider>
  );
}
