import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, Stack, Typography, alpha } from '@mui/material';
import { keyframes } from '@mui/material/styles';
import NotesIcon from '@mui/icons-material/Notes';
import { useTranslation } from 'react-i18next';
import MarkdownReply, { MARKDOWN_LIMIT } from './MarkdownReply';
import TurnNote from './TurnNote';
import ReadAloudControl, { ReadAloudFailure, useReadAloudVoice } from './ReadAloudControl';
import { stopReading } from './readAloudPlayback';
import ChatSourcesPanel from './ChatSourcesPanel';
import { Drawer, useMediaQuery } from '@mui/material';

// overflowAnchor: the thread keeps its own position (bottom, or the reader's place after older turns are prepended); the browser's scroll anchoring
// would move it a second time whenever an off-screen turn takes its real height.
export const CHAT_THREAD_SCROLL_SX = { minHeight: 0, flex: 1, overflowY: 'auto', px: 2, pt: 2.5, pb: 1.5, contain: 'strict', overflowAnchor: 'none' };
// mx/px: `contentVisibility` clips at the box, so it reaches 8px past the text on each side for the controls that stand out there,
// and with pb below the speaker in the last line.
export const CHAT_THREAD_TURN_SX = { mb: 2, pb: 1, mx: -1, px: 1, contentVisibility: 'auto', containIntrinsicSize: 'auto 320px' };
// The running status: what is happening now, in the thread (dots plus the tool or "typing" text).
export const CHAT_THREAD_TOOL_CHIP_SX = { alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 1.25, color: 'text.secondary' };
export const CHAT_THREAD_SOURCES_ACTION_SX = { alignSelf: 'flex-start', color: 'text.secondary', fontWeight: 400, '&:not(:disabled):hover': { color: 'primary.main', bgcolor: 'transparent' } };
// The speaker of an answer without sources stands at the right end of its last line. The answer keeps 44px free there with an
// invisible piece at the end of its last text; in a full line the last word wraps together with it. After a table, code or a quote it stands below.
const LAST_LINE_SPACE = { content: '""', display: 'inline-block', width: 44, height: '1px' };
export const CHAT_THREAD_ANSWER_SX = { minWidth: 0, '& > div > :last-child': { mb: 1 } };
export const CHAT_THREAD_ANSWER_SPEAKER_SX = {
  ...CHAT_THREAD_ANSWER_SX,
  '& > div > :is(p, h1, h2, h3, h4, h5, h6):last-child::after': LAST_LINE_SPACE,
  '& > div > :is(ul, ol):last-child > li:last-child:not(:has(> p:last-child))::after': LAST_LINE_SPACE,
  '& > div > :is(ul, ol):last-child > li:last-child > p:last-child::after': LAST_LINE_SPACE,
  '& > div > :is(ul, ol):last-child > li:last-child > p:last-child': { mb: 0 },
  '& > div > :is(div, pre, blockquote, hr):last-child': { mb: 5 },
};
// As high as one line of text, 8px above the end of the answer like that line; the higher control is centred on it.
export const CHAT_THREAD_SPEAKER_SX = { position: 'absolute', right: 0, bottom: 8, height: '1lh', minHeight: 20, display: 'flex', alignItems: 'center' };
// The row below an answer: the sources entry, the reading failure and, at its right end, the speaker. Empty when none of them is there.
export const CHAT_THREAD_ACTIONS_SX = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.5, '&:empty': { display: 'none' }, '& > button': { alignSelf: 'center' } };
const pulse = keyframes`0%, 60%, 100% { opacity: .25; } 30% { opacity: 1; }`;
const DOT_SX = (index) => ({ width: 6, height: 6, borderRadius: '50%', bgcolor: 'primary.main', animation: `${pulse} 1.2s infinite ${index * 0.2}s`, '@media (prefers-reduced-motion: reduce)': { animation: 'none' } });
const USER_BUBBLE_SX = { maxWidth: '85%', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', bgcolor: (theme) => alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.2 : 0.09), borderRadius: '14px 14px 4px 14px', px: 1.75, py: 1.125 };

function RunningStatus({ label }) {
  return <Box role="status" sx={CHAT_THREAD_TOOL_CHIP_SX}>
    <Box component="span" aria-hidden="true" sx={{ display: 'flex', gap: 0.5 }}>{[0, 1, 2].map((index) => <Box key={index} component="i" sx={DOT_SX(index)} />)}</Box>
    <Typography component="span" variant="body2">{label}</Typography>
  </Box>;
}
export const CHAT_THREAD_NOTICE_SX = { mb: 2 };
export const CHAT_THREAD_TOOL_STEPS_SX = { alignItems: 'flex-start' };
const EMPTY_HOST_SX = { minHeight: '100%', display: 'flex', flexDirection: 'column' };

/** The notice that marks a refused turn; it belongs to the running turn only (see ChatWorkspace). */
export const PROTECTED_HISTORY_REFUSAL = 'protected_history_unverified';

function Answer({ turn, tool, onRetry, onAskInNewChat, chat, renderAnswerExtra, renderTurnError, onNavigate, onSources }) {
  const { t } = useTranslation();
  const body = useRef(null);
  const generating = turn.state === 'generating';
  const refused = turn.refusal === PROTECTED_HISTORY_REFUSAL;
  const failed = ['failed', 'cancelled'].includes(turn.state) && (turn.error_code || refused);
  const turnError = failed && renderTurnError
    ? renderTurnError({ turn, chat, retry: onRetry ? () => onRetry(turn) : undefined })
    : null;
  const readingId = `${chat?.id ?? ''}:${turn.id}`;
  const voice = useReadAloudVoice(turn.assistant_text, turn.state === 'completed' && Boolean(turn.assistant_text));
  const hasSources = !generating && Boolean(turn.sources?.length || turn.tool_steps?.length);
  const speaker = voice ? <ReadAloudControl id={readingId} bodyRef={body} voice={voice} /> : null;
  // A text beyond the limit is shown as it is, without blocks that could keep a place free.
  const inLastLine = speaker && !hasSources && turn.assistant_text.length <= MARKDOWN_LIMIT;
  const hasCustomTurnError = turnError !== null && turnError !== undefined && turnError !== false;
  return (
    <Stack spacing={1} aria-busy={generating}>
      {turn.assistant_text ? <Box sx={{ position: 'relative', minWidth: 0 }}>
        <Box ref={body} sx={inLastLine ? CHAT_THREAD_ANSWER_SPEAKER_SX : CHAT_THREAD_ANSWER_SX}><MarkdownReply text={turn.assistant_text} onNavigate={onNavigate} /></Box>
        {inLastLine ? <Box sx={CHAT_THREAD_SPEAKER_SX}>{speaker}</Box> : null}
      </Box> : null}
      {generating && !turn.assistant_text && !tool ? <RunningStatus label={t('Chat.typing')} /> : null}
      {generating && tool ? <RunningStatus label={tool.label} /> : null}
      <Box sx={inLastLine ? { ...CHAT_THREAD_ACTIONS_SX, justifyContent: 'flex-end' } : CHAT_THREAD_ACTIONS_SX}>
        {hasSources ? <Button size="small" color="inherit" startIcon={<NotesIcon />} sx={CHAT_THREAD_SOURCES_ACTION_SX} onClick={() => onSources?.(turn)}>{[turn.sources?.length ? t(turn.sources.length === 1 ? 'Chat.sourceCountOne' : 'Chat.sourceCount', { count: turn.sources.length }) : null, turn.tool_steps?.length ? t(turn.tool_steps.length === 1 ? 'Chat.toolCountOne' : 'Chat.toolCount', { count: turn.tool_steps.length }) : null].filter(Boolean).join(' · ')}</Button> : null}
        <ReadAloudFailure id={readingId} />
        {speaker && !inLastLine ? <Box sx={{ ml: 'auto', display: 'flex' }}>{speaker}</Box> : null}
      </Box>
      {renderAnswerExtra ? <React.Fragment key={chat?.id}>{renderAnswerExtra({ turn, chat, appFrames: turn.appFrames ?? [] })}</React.Fragment> : null}
      {turn.state === 'interrupted' ? (
        <Stack direction="row" alignItems="center" gap={1}>
          <Chip size="small" color="warning" label={t('Chat.interrupted')} />
          {onRetry ? <Button size="small" onClick={() => onRetry(turn)}>{t('Chat.retry')}</Button> : null}
        </Stack>
      ) : null}
      {failed ? (
        hasCustomTurnError ? turnError : <TurnNote refused={refused} onRetry={onRetry ? () => onRetry(turn) : undefined} onAskInNewChat={onAskInNewChat ? () => onAskInNewChat(turn) : undefined} />
      ) : null}
    </Stack>
  );
}

/**
 * The turns of one chat. The streaming answer is simply the last turn in state `generating`; the caller keeps its text
 * up to date. `notice` is a connection or limit message shown under the last turn. `readOnly` (an archived chat) hides Retry.
 */
export function ChatThread({ turns = [], tool = null, notice = null, hasOlder = false, olderBusy = false, onLoadOlder, onRetry, onAskInNewChat, readOnly = false, sx, chat, renderAnswerExtra, renderTurnError, summary = null, onNavigate, onSources, emptyContent }) {
  const { t } = useTranslation();
  const [localTurnId, setLocalTurnId] = useState(null);
  const narrow = useMediaQuery('(max-width:899px)');
  const localTurn = turns.find((turn) => turn.id === localTurnId && (turn.sources?.length || turn.tool_steps?.length));
  useEffect(() => { if (localTurnId !== null && !localTurn) setLocalTurnId(null); }, [localTurnId, localTurn]);
  useEffect(() => { setLocalTurnId(null); }, [chat?.id]);
  // A change of chat and the end of the thread end the reading of an answer.
  useEffect(() => stopReading, [chat?.id]);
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
  const hostEmpty = turns.length === 0 && emptyContent != null && emptyContent !== false;

  const thread = (
    <Box ref={scroller} onScroll={(event) => {
      const el = event.currentTarget;
      const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      const own = ownTop.current !== null && Math.abs(el.scrollTop - ownTop.current) < 1;
      if (atBottom) pinned.current = true;
      else if (!own) pinned.current = false;        // only the reader moving away leaves the bottom, not content growing under a move of ours
      if (hasOlder && !olderBusy && el.scrollTop <= 40) loadOlder();
    }} role="log" aria-live="polite" aria-label={t('Chat.thread')} sx={{ ...CHAT_THREAD_SCROLL_SX, minWidth: 0, ...(onSources ? sx : {}) }}>
      {/* A host's empty state sits in the middle of the thread; taller content starts at the top and scrolls. */}
      <Box ref={content} sx={{ maxWidth: 720, width: '100%', mx: 'auto', ...(hostEmpty ? EMPTY_HOST_SX : null) }}>
      {hasOlder ? (
        <Box sx={{ textAlign: 'center', mb: 2 }}>
          <Button size="small" onClick={loadOlder} disabled={olderBusy}>{t('Chat.loadOlder')}</Button>
        </Box>
      ) : null}
      {turns.length === 0 ? (
        emptyContent == null || emptyContent === false
          ? <Typography variant="h6" align="center" sx={{ fontSize: 18, fontWeight: 600 }}>{t('Chat.emptyTitle')}</Typography>
          : <Box sx={{ my: 'auto', textAlign: 'center' }}>{emptyContent}</Box>
      ) : null}
      {turns.map((turn, index) => {
        return (
          <Box key={turn.id ?? index} sx={CHAT_THREAD_TURN_SX}>
            {!summaryRendered && summaryVisible && turn.seq > summary.up_to_seq ? (summaryRendered = true, renderSummary()) : null}
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1.5 }}>
              <Typography sx={USER_BUBBLE_SX}>
                {turn.user_text}
              </Typography>
            </Box>
            <Answer turn={turn} tool={index === turns.length - 1 ? tool : null} onRetry={readOnly ? undefined : onRetry} onAskInNewChat={readOnly ? undefined : onAskInNewChat} chat={chat} renderAnswerExtra={renderAnswerExtra} renderTurnError={renderTurnError} onNavigate={onNavigate} onSources={onSources || ((selected) => setLocalTurnId(selected.id))} />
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
