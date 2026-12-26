import React from 'react';
import { Box, Button, IconButton, LinearProgress, Stack, TextField, Typography, alpha } from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import StopIcon from '@mui/icons-material/Stop';
import CloseIcon from '@mui/icons-material/Close';
import MicIcon from '@mui/icons-material/Mic';
import { useTranslation } from 'react-i18next';
import { intlLocale } from '../utils/intlLocale';
import { DictationLiveRegion, DictationNotice, DictationProblem, DictationRow } from './DictationControls';
import { appendDictation } from './dictationRules';
import { useDictation } from './useDictation';

/**
 * Message input. Send is disabled while a turn runs, for an archived chat and while the connection is down;
 * Stop replaces it during a turn. Enter sends, Shift+Enter inserts a line break.
 *
 * One frame for every app: the released context (host content) on top, the text, then a footer row with the settings button
 * (`permissions`), the model picker (`actions`), the microphone and Send. Without settings and model the frame is one line:
 * the text, the microphone and Send. `hasPermissions` (default: `permissions` is given) says whether `permissions` shows a control;
 * the node may stay mounted while it has nothing to show.
 *
 * `dictation` (optional) switches on speaking a message: `{ provider, maxSeconds, chatId, ready, appName, transcribe(blob, { signal }) }`.
 * The microphone shows beside Send when the browser can record; `ready: false` (a chat not yet stored) disables it. The
 * recognised text is added to the draft and never sent by itself. `chatId` ends a running dictation when it changes.
 */
export const CHAT_COMPOSER_INPUT_SX = { flex: '1 1 12rem', minWidth: 0 };
// The root keeps the thread's width: the frame and the thread share one centred column.
export const CHAT_COMPOSER_STANDARD_ROOT_SX = { width: '100%', maxWidth: 744, mx: 'auto', boxSizing: 'border-box', px: 1.5, pt: 1, pb: 1.5, minWidth: 0, flex: 'none', contain: 'layout paint' };
// The body of the frame is one grid whose children never move in the tree (the settings control must stay mounted to learn whether it
// has anything to show): the text on its own row, then settings (shrinks and is cut first), model, microphone and Send in a footer row.
// Without settings and model the text and the controls share one line.
export const CHAT_COMPOSER_CONTEXT_ROW_SX = { display: 'grid', alignItems: 'center', minWidth: 0 };
export const CHAT_COMPOSER_CONTEXT_SX = { gridArea: 'perm', minWidth: 0, display: 'flex', alignItems: 'center', overflow: 'hidden' };
// The model button takes the space the settings button leaves and shrinks to an ellipsis, aligned to the end.
export const CHAT_COMPOSER_CONTEXT_ACTIONS_SX = { gridArea: 'actions', minWidth: 0, display: 'flex', justifyContent: 'flex-end', whiteSpace: 'nowrap' };
const CONTROLS_SX = { gridArea: 'controls', display: 'flex', alignItems: 'center', alignSelf: 'end', justifyContent: 'flex-end', minWidth: 0 };
const HIDDEN_SX = { display: 'none' };
// Footer columns: the settings button keeps its width first (it is cut only when it alone does not fit), the model button gets the rest.
const gridFor = (footer, speaking) => {
  if (footer) {
    return speaking
      ? { gridTemplateColumns: 'minmax(0, max-content) minmax(64px, 1fr)', gridTemplateAreas: '"field field" "perm actions" "controls controls"' }
      : { gridTemplateColumns: 'minmax(0, max-content) minmax(64px, 1fr) auto', gridTemplateAreas: '"field field field" "perm actions controls"' };
  }
  return speaking
    ? { gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateAreas: '"field" "controls"' }
    : { gridTemplateColumns: 'minmax(0, 1fr) auto', gridTemplateAreas: '"field controls"' };
};
// The frame is the only border. Its colour is a text tint, so it stays visible in a dark theme.
// The frame is a size container ("chat-composer"): the model button drops its effort text when the frame is narrow.
export const CHAT_COMPOSER_INPUT_ROW_SX = { display: 'block', containerType: 'inline-size', containerName: 'chat-composer', minWidth: 0, p: '8px 6px 4px 12px', border: 1, borderColor: (theme) => alpha(theme.palette.text.primary, 0.3), borderRadius: '12px', bgcolor: 'background.paper', '&:focus-within': { borderColor: 'primary.main', boxShadow: (theme) => `0 0 0 2px ${alpha(theme.palette.primary.main, 0.2)}` } };
// One line, when neither settings nor model are offered.
const FRAME_ONE_LINE_SX = { p: '4px 4px 4px 12px' };
const CONTEXT_SLOT_SX = { display: 'flex', gap: 0.75, minWidth: 0, pr: 0.75, mb: 0.25 };
// The outline is removed as a whole: the theme's focus rule would redraw a mere `border: 0`.
export const CHAT_COMPOSER_COMPACT_FIELD_SX = { gridArea: 'field', minWidth: 0, width: '100%', '& .MuiOutlinedInput-root': { p: 0, alignItems: 'center' }, '& .MuiOutlinedInput-notchedOutline': { display: 'none' }, '& .MuiInputBase-inputMultiline': { px: 0, py: 0.75, fontSize: 15, maxHeight: '7.5em', overflowY: 'auto' } };
// While dictation records or converts, the recording row takes a line of its own below the text that was typed before.
export const CHAT_COMPOSER_INPUT_ROW_BUSY_SX = { rowGap: 0.5 };
export const CHAT_COMPOSER_FIELD_HIDDEN_SX = { display: 'none' };
export const CHAT_COMPOSER_INPUT_ACTIONS_SX = { flex: '0 1 auto', minWidth: 0, maxWidth: '45%', overflow: 'hidden', alignSelf: 'center', whiteSpace: 'nowrap' };
export const CHAT_COMPOSER_ACTION_SX = { width: 40, height: 40, flex: '0 0 40px' };
// Keep the same round action target when Send becomes Stop.
export const CHAT_COMPOSER_SEND_SX = {
  ...CHAT_COMPOSER_ACTION_SX,
  bgcolor: 'primary.main',
  color: 'primary.contrastText',
  '&:hover': { bgcolor: 'primary.dark' },
  '&.Mui-disabled': { bgcolor: 'action.disabledBackground', color: 'action.disabled' },
};
export const CHAT_COMPOSER_NOTICE_SX = { display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0, minHeight: 32, px: 1, color: 'text.secondary', bgcolor: 'action.hover', borderRadius: 1 };
// One line from the small breakpoint up; on a phone the text wraps instead of being cut mid-word, and its action stays beside it.
export const CHAT_COMPOSER_NOTICE_TEXT_SX = { minWidth: 0, flex: '1 1 auto', overflow: { xs: 'visible', sm: 'hidden' }, whiteSpace: { xs: 'normal', sm: 'nowrap' }, overflowWrap: 'anywhere', textOverflow: 'ellipsis', fontSize: { xs: '0.8125rem', sm: 'inherit' }, lineHeight: 1.3, py: { xs: 0.5, sm: 0 } };
export const CHAT_COMPOSER_NOTICE_ACTION_SX = { flex: '0 0 auto', minWidth: 0, p: 0.25, whiteSpace: 'nowrap' };
export const CHAT_COMPOSER_NOTICE_CLOSE_SX = { width: 28, height: 28, flex: '0 0 28px' };
export const CHAT_COMPOSER_USAGE_METER_SX = { height: 3 };

function CompactNotice({ notice, t }) {
  if (!notice) return null;
  const details = React.isValidElement(notice) ? { content: notice } : notice;
  if (!details || typeof details !== 'object') return notice;
  return (
    <Box role="status" sx={CHAT_COMPOSER_NOTICE_SX}>
      <Box component="span" sx={CHAT_COMPOSER_NOTICE_TEXT_SX}>{details.text || details.content}</Box>
      {details.action ? <Button size="small" color="inherit" sx={CHAT_COMPOSER_NOTICE_ACTION_SX} onClick={details.onAction}>{details.action}</Button> : null}
      <IconButton aria-label={t('Chat.dismissNotice')} size="small" sx={CHAT_COMPOSER_NOTICE_CLOSE_SX} onClick={details.onDismiss}><CloseIcon fontSize="small" /></IconButton>
    </Box>
  );
}

function UsageLimit({ usageLimit, t, language }) {
  if (!usageLimit) return null;
  const format = (micros) => new Intl.NumberFormat(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(micros / 1000000);
  const reached = usageLimit.usedUsdMicros >= usageLimit.limitUsdMicros;
  const date = new Date(usageLimit.resetsAt);
  const resetDate = Number.isNaN(date.getTime()) ? usageLimit.resetsAt : new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(date);
  const usageText = t('Chat.limitUsage', { used: format(usageLimit.usedUsdMicros), limit: format(usageLimit.limitUsdMicros) });
  return <Stack spacing={0.5}>
    {reached
      ? <><Typography variant="caption" color="text.secondary">{t(`Chat.limitReached.${usageLimit.period}`)}</Typography><Typography variant="caption" color="text.secondary">{t('Chat.limitResets', { date: resetDate })}</Typography></>
      : <Typography variant="caption" color="text.secondary">{usageText}</Typography>}
    <LinearProgress variant="determinate" aria-label={usageText} value={reached ? 100 : Math.min(100, (usageLimit.usedUsdMicros / usageLimit.limitUsdMicros) * 100)} sx={CHAT_COMPOSER_USAGE_METER_SX} />
  </Stack>;
}

export function ChatComposer({ value, onChange, onSend, onStop, onComposeStart, running = false, archived = false, connected = true, inputRef, sx, actions, context, permissions, hasPermissions = Boolean(permissions), notice, usageLimit = null, draftRequest, onDraftRequestApplied, placeholder, ariaLabel, dictation }) {
  const { t, i18n } = useTranslation();
  const [internalDraft, setInternalDraft] = React.useState('');
  const rootRef = React.useRef(null);
  const inputNode = React.useRef(null);
  const setInputNode = React.useCallback((node) => {
    inputNode.current = node;
    if (typeof inputRef === 'function') inputRef(node); else if (inputRef) inputRef.current = node;
  }, [inputRef]);
  const appliedDraftRequest = React.useRef(undefined);
  const focusSignalled = React.useRef(false);
  const draftSignalled = React.useRef(false);
  const controlled = value !== undefined;
  const draft = controlled ? value : internalDraft;
  React.useEffect(() => {
    if (draft === '') { focusSignalled.current = false; draftSignalled.current = false; }
  }, [draft]);
  React.useLayoutEffect(() => {
    if (controlled || !draftRequest || draftRequest.seq === appliedDraftRequest.current) return;
    appliedDraftRequest.current = draftRequest.seq;
    setInternalDraft(typeof draftRequest.text === 'string' ? draftRequest.text : '');
    onDraftRequestApplied?.(draftRequest.seq);
  }, [controlled, draftRequest, onDraftRequestApplied]);
  const limitReached = Boolean(usageLimit && usageLimit.usedUsdMicros >= usageLimit.limitUsdMicros);
  const blocked = archived || !connected || limitReached;
  const language = intlLocale(i18n?.language);
  const draftRef = React.useRef(draft);
  draftRef.current = draft;
  const changeDraft = (next) => {
    if (next === '') { focusSignalled.current = false; draftSignalled.current = false; }
    if (next !== '' && draft === '' && !draftSignalled.current) { draftSignalled.current = true; onComposeStart?.(); }
    if (controlled) onChange?.(next); else setInternalDraft(next);
  };
  // A disabled input also refuses a new recording; a running one is not ended by it.
  const voice = useDictation({ config: dictation && { ...dictation, ready: dictation.ready && !blocked }, onText: (text) => changeDraft(appendDictation(draftRef.current, text)) });
  const speaking = voice.supported && voice.busy;
  const canSend = !running && !blocked && !speaking && draft.trim().length > 0;
  // The control the person needs next gets the focus; the text field puts the cursor at the end of the draft.
  const focusTarget = voice.focusRequest;
  React.useLayoutEffect(() => {
    if (!focusTarget) return;
    if (focusTarget.target === 'input') {
      const node = inputNode.current;
      if (!node) return;
      node.focus({ preventScroll: true });
      node.setSelectionRange?.(node.value.length, node.value.length);
      return;
    }
    rootRef.current?.querySelector(`[data-dictation-focus="${focusTarget.target}"]`)?.focus({ preventScroll: true });
  }, [focusTarget]);
  const handleFocus = () => {
    if (!focusSignalled.current) { focusSignalled.current = true; onComposeStart?.(); }
  };
  const submit = () => {
    if (!canSend) return;
    voice.clearProblem();
    if (controlled) onSend?.();
    else if (onSend?.(draft) === true) { focusSignalled.current = false; draftSignalled.current = false; setInternalDraft(''); }
  };
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent?.isComposing) { event.preventDefault(); submit(); }
  };
  const stopAnswerButton = <IconButton aria-label={t('Chat.stopAnswer')} title={t('Chat.stopAnswer')} sx={CHAT_COMPOSER_SEND_SX} onClick={onStop}><StopIcon /></IconButton>;
  const hasContext = context !== undefined && context !== null && context !== false && context !== '';
  const footer = Boolean(hasPermissions || actions);
  const field = (
    <TextField multiline maxRows={5} variant="outlined" sx={speaking && !draft.trim() ? [CHAT_COMPOSER_COMPACT_FIELD_SX, CHAT_COMPOSER_FIELD_HIDDEN_SX] : CHAT_COMPOSER_COMPACT_FIELD_SX} size="small" value={draft}
      inputRef={setInputNode} disabled={blocked} placeholder={placeholder ?? t('Chat.message')}
      slotProps={{ htmlInput: { 'aria-label': ariaLabel || t('Chat.message'), readOnly: speaking } }}
      onFocus={handleFocus} onChange={(event) => changeDraft(event.target.value)} onKeyDown={handleKeyDown} />
  );
  // Microphone and Send (Stop takes the place of Send); while dictating, the recording row replaces both.
  const controls = speaking
    ? <DictationRow t={t} phase={voice.phase} elapsed={voice.elapsed} maxSeconds={voice.maxSeconds} onCancel={voice.cancel} onStop={voice.stop} stopAnswer={running ? stopAnswerButton : null} />
    : <>
      {voice.supported ? <IconButton aria-label={t('Chat.dictation.start')} title={t('Chat.dictation.start')} sx={CHAT_COMPOSER_ACTION_SX} data-dictation-focus="mic" disabled={blocked || !dictation.ready} onClick={voice.begin}><MicIcon fontSize="small" /></IconButton> : null}
      {running ? stopAnswerButton
        : <IconButton aria-label={t('Chat.send')} title={t('Chat.send')} sx={CHAT_COMPOSER_SEND_SX} onClick={submit} disabled={!canSend}><SendIcon fontSize="small" /></IconButton>}
    </>;
  return (
    <Stack ref={rootRef} sx={sx ? [CHAT_COMPOSER_STANDARD_ROOT_SX, sx] : CHAT_COMPOSER_STANDARD_ROOT_SX} spacing={0.75}>
      <CompactNotice notice={notice} t={t} />
      <UsageLimit usageLimit={usageLimit} t={t} language={language} />
      {voice.supported && voice.phase === 'consent' ? <DictationNotice t={t} provider={dictation.provider} appName={dictation.appName} onCancel={voice.cancel} onStart={voice.confirm} /> : null}
      {voice.supported && voice.problem ? <DictationProblem t={t} kind={voice.problem} onAgain={voice.begin} onClose={voice.closeProblem} /> : null}
      <Box sx={footer ? CHAT_COMPOSER_INPUT_ROW_SX : [CHAT_COMPOSER_INPUT_ROW_SX, FRAME_ONE_LINE_SX]}>
        {hasContext ? <Box sx={CONTEXT_SLOT_SX}>{context}</Box> : null}
        <Box sx={[CHAT_COMPOSER_CONTEXT_ROW_SX, gridFor(footer, speaking), speaking && CHAT_COMPOSER_INPUT_ROW_BUSY_SX]}>
          {field}
          {permissions ? <Box sx={footer ? CHAT_COMPOSER_CONTEXT_SX : [CHAT_COMPOSER_CONTEXT_SX, HIDDEN_SX]}>{permissions}</Box> : null}
          {actions ? <Box sx={CHAT_COMPOSER_CONTEXT_ACTIONS_SX}>{actions}</Box> : null}
          <Box sx={CONTROLS_SX}>{controls}</Box>
        </Box>
      </Box>
      {voice.supported ? <DictationLiveRegion text={voice.announcement} /> : null}
    </Stack>
  );
}

export default ChatComposer;
