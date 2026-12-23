import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import MarkdownReply from './MarkdownReply';
import ChatSourcesPanel from './ChatSourcesPanel';
import { Drawer, useMediaQuery } from '@mui/material';

// overflowAnchor: the thread keeps its own position (bottom, or the reader's place after older turns are prepended); the browser's scroll anchoring
// would move it a second time whenever an off-screen turn takes its real height.
export const CHAT_THREAD_SCROLL_SX = { minHeight: 0, flex: 1, overflowY: 'auto', p: { xs: 1.5, md: 2.5 }, contain: 'strict', overflowAnchor: 'none' };
export const CHAT_THREAD_TURN_SX = { mb: 3, contentVisibility: 'auto', containIntrinsicSize: 'auto 320px' };
export const CHAT_THREAD_TOOL_CHIP_SX = { alignSelf: 'flex-start' };
export const CHAT_THREAD_SOURCES_ACTION_SX = { alignSelf: 'flex-start' };
export const CHAT_THREAD_NOTICE_SX = { mb: 2 };
export const CHAT_THREAD_TOOL_STEPS_SX = { alignItems: 'flex-start' };

function Answer({ turn, tool, onRetry, chat, renderAnswerExtra, renderTurnError, onNavigate, onSources }) {
  const { t } = useTranslation();
  const generating = turn.state === 'generating';
  const failed = ['failed', 'cancelled'].includes(turn.state) && turn.error_code;
  const turnError = failed && renderTurnError
    ? renderTurnError({ turn, chat, retry: onRetry ? () => onRetry(turn) : undefined })
    : null;
  const hasCustomTurnError = turnError !== null && turnError !== undefined && turnError !== false;
  return (
    <Stack spacing={1} aria-busy={generating}>
      {turn.assistant_text ? <MarkdownReply text={turn.assistant_text} onNavigate={onNavigate} /> : null}
      {generating && !turn.assistant_text && !tool ? <Typography variant="body2" color="text.secondary">{t('Chat.typing')}</Typography> : null}
      {generating && tool ? <Chip size="small" color="primary" variant="outlined" label={tool.label} sx={CHAT_THREAD_TOOL_CHIP_SX} /> : null}
      {!generating && (turn.sources?.length || turn.tool_steps?.length) ? <Button size="small" sx={CHAT_THREAD_SOURCES_ACTION_SX} onClick={() => onSources?.(turn)}>{[turn.sources?.length ? t(turn.sources.length === 1 ? 'Chat.sourceCountOne' : 'Chat.sourceCount', { count: turn.sources.length }) : null, turn.tool_steps?.length ? t(turn.tool_steps.length === 1 ? 'Chat.toolCountOne' : 'Chat.toolCount', { count: turn.tool_steps.length }) : null].filter(Boolean).join(' · ')}</Button> : null}
      {renderAnswerExtra ? <React.Fragment key={chat?.id}>{renderAnswerExtra({ turn, chat, appFrames: turn.appFrames ?? [] })}</React.Fragment> : null}
      {turn.state === 'interrupted' ? (
        <Stack direction="row" alignItems="center" gap={1}>
          <Chip size="small" color="warning" label={t('Chat.interrupted')} />
          {onRetry ? <Button size="small" onClick={() => onRetry(turn)}>{t('Chat.retry')}</Button> : null}
        </Stack>
      ) : null}
      {failed ? (
        hasCustomTurnError ? turnError : <Alert severity="error" action={onRetry ? <Button color="inherit" size="small" onClick={() => onRetry(turn)}>{t('Chat.retry')}</Button> : null}>
          {t('Chat.answerIncomplete')}
        </Alert>
      ) : null}
    </Stack>
  );
}

/**
 * The turns of one chat. The streaming answer is simply the last turn in state `generating`; the caller keeps its text
 * up to date. `notice` is a connection or limit message shown under the last turn. `readOnly` (an archived chat) hides Retry.
 */
export function ChatThread({ turns = [], tool = null, notice = null, hasOlder = false, olderBusy = false, onLoadOlder, onRetry, readOnly = false, sx, chat, renderAnswerExtra, renderTurnError, summary = null, onNavigate, onSources, emptyContent }) {
  const { t } = useTranslation();
  const [localTurnId, setLocalTurnId] = useState(null);
  const narrow = useMediaQuery('(max-width:899px)');
  const localTurn = turns.find((turn) => turn.id === localTurnId && (turn.sources?.length || turn.tool_steps?.length));
  useEffect(() => { if (localTurnId !== null && !localTurn) setLocalTurnId(null); }, [localTurnId, localTurn]);
  useEffect(() => { setLocalTurnId(null); }, [chat?.id]);
  const end = useRef(null);
  const scroller = useRef(null);
  const heightBeforeOlder = useRef(null);
  const pinned = useRef(true); // follow the stream only while the reader is at the bottom
  // The scroll position this component set itself. The scroll event of such a move arrives a frame later, when off-screen turns may have
  // taken their real height and the bottom moved away: that event must not be read as the reader leaving the bottom (UCM-CHAT-16).
  const ownTop = useRef(null);
  const scrollToEnd = () => { const el = scroller.current; if (!el) return; el.scrollTop = el.scrollHeight; ownTop.current = el.scrollTop; };
  const last = turns[turns.length - 1];
  // Follow the stream, but only when new content arrives at the end (not when older turns are prepended).
  useEffect(() => {
    if (!pinned.current) return;
    end.current?.scrollIntoView?.({ block: 'end' });
    if (scroller.current) ownTop.current = scroller.current.scrollTop;
  }, [last?.id, last?.assistant_text, last?.state]);
  // Turns skip layout off-screen (content-visibility, UCM-CHAT-14) and take their real height only once rendered, so the
  // content can still grow after the scroll above. While pinned, follow that growth to stay at the bottom. The scroll
  // region itself is observed too: a thread mounted in a hidden host panel gets its real size only when shown.
  const content = useRef(null);
  useEffect(() => {
    const el = scroller.current;
    if (!el || !content.current || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => { if (pinned.current) scrollToEnd(); });
    observer.observe(content.current);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // Another chat opens at its bottom, whatever the reader did in the previous one; do not rely on the scroll event that
  // emptying the thread may (or, in a background page, may not) produce.
  useLayoutEffect(() => { pinned.current = true; }, [chat?.id]);

  // Keep the reader's position when older turns are prepended.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && heightBeforeOlder.current !== null) el.scrollTop += el.scrollHeight - heightBeforeOlder.current;
    heightBeforeOlder.current = null;
  }, [turns[0]?.id]);
  const loadingOlder = useRef(false); // one request at a time, also across rapid scroll events
  const loadOlder = async () => {
    if (loadingOlder.current) return;
    loadingOlder.current = true;
    heightBeforeOlder.current = scroller.current?.scrollHeight ?? null;
    try { await onLoadOlder?.(); } finally { loadingOlder.current = false; }
  };
  const [summaryOpen, setSummaryOpen] = useState(false);
  useEffect(() => { setSummaryOpen(false); }, [chat?.id, summary?.up_to_seq]);
  const summaryVisible = Boolean(summary?.text?.trim());
  const renderSummary = () => summaryVisible ? <Box sx={{ mb: 2 }}><Button size="small" aria-expanded={summaryOpen} onClick={() => setSummaryOpen((value) => !value)}>{t('Chat.summaryUntilHere')} {summaryOpen ? '▾' : '▸'}</Button>{summaryOpen ? <Typography component="div" variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{summary.text}</Typography> : null}</Box> : null;
  let summaryRendered = false;

  const thread = (
    <Box ref={scroller} onScroll={(event) => {
      const el = event.currentTarget;
      const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      const own = ownTop.current !== null && Math.abs(el.scrollTop - ownTop.current) < 1;
      if (atBottom) pinned.current = true;
      else if (!own) pinned.current = false;        // only the reader moving away leaves the bottom, not content growing under a move of ours
      if (hasOlder && !olderBusy && el.scrollTop <= 40) loadOlder();
    }} role="log" aria-live="polite" aria-label={t('Chat.thread')} sx={{ ...CHAT_THREAD_SCROLL_SX, minWidth: 0, ...(onSources ? sx : {}) }}>
      <Box ref={content} sx={{ maxWidth: 680, width: '100%', mx: 'auto' }}>
      {hasOlder ? (
        <Box sx={{ textAlign: 'center', mb: 2 }}>
          <Button size="small" onClick={loadOlder} disabled={olderBusy}>{t('Chat.loadOlder')}</Button>
        </Box>
      ) : null}
      {turns.length === 0 ? (
        emptyContent == null || emptyContent === false
          ? <Typography variant="h6" color="text.secondary" align="center">{t('Chat.emptyTitle')}</Typography>
          : emptyContent
      ) : null}
      {turns.map((turn, index) => {
        return (
          <Box key={turn.id ?? index} sx={CHAT_THREAD_TURN_SX}>
            {!summaryRendered && summaryVisible && turn.seq > summary.up_to_seq ? (summaryRendered = true, renderSummary()) : null}
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1.5 }}>
              <Typography sx={{ maxWidth: '85%', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', bgcolor: 'action.hover', borderRadius: 2, px: 1.5, py: 1 }}>
                {turn.user_text}
              </Typography>
            </Box>
            <Answer turn={turn} tool={index === turns.length - 1 ? tool : null} onRetry={readOnly ? undefined : onRetry} chat={chat} renderAnswerExtra={renderAnswerExtra} renderTurnError={renderTurnError} onNavigate={onNavigate} onSources={onSources || ((selected) => setLocalTurnId(selected.id))} />
          </Box>
        );
      })}
      {!summaryRendered ? renderSummary() : null}
      {notice ? (
        <Alert
          severity={notice.severity || 'warning'}
          sx={CHAT_THREAD_NOTICE_SX}
          action={notice.action ? <Button color="inherit" size="small" onClick={notice.action.onClick}>{notice.action.label}</Button> : null}
        >
          {notice.text}
        </Alert>
      ) : null}
      {!onSources && narrow ? <Drawer anchor="bottom" open={Boolean(localTurn)} onClose={() => setLocalTurnId(null)}>{localTurn ? <ChatSourcesPanel turn={localTurn} onClose={() => setLocalTurnId(null)} /> : null}</Drawer> : null}
      <div ref={end} />
      </Box>
    </Box>
  );
  if (onSources) return thread;
  return (
    <Box sx={{ display: 'flex', minWidth: 0, minHeight: 0, flex: 1, ...sx }}>
      {thread}
      {localTurn && !narrow ? <Box sx={{ flex: '0 0 320px', minWidth: 0, borderLeft: 1, borderColor: 'divider', overflowY: 'auto' }}><ChatSourcesPanel turn={localTurn} onClose={() => setLocalTurnId(null)} /></Box> : null}
    </Box>
  );
}

export default ChatThread;
