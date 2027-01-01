import ChatGroupGrants from './ChatGroupGrants';
import MenuIcon from '@mui/icons-material/Menu';
import AddIcon from '@mui/icons-material/Add';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, Drawer, IconButton, Stack, Typography, useMediaQuery, useTheme } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { createChatApi } from './api';
import { useChatSocket } from './useChatSocket';
import ChatList from './ChatList';
import ChatThread, { PROTECTED_HISTORY_REFUSAL } from './ChatThread';
import ChatSourcesPanel from './ChatSourcesPanel';
import ChatComposer from './ChatComposer';
import ModelPicker from './ModelPicker';
import { entryModelName } from './modelName';
import { issued, publicChoice, sameChoice, selectionHistory } from './managedSelection';
import { chatPageFromServer, withServerChoice } from './serverChoice';
import { usePendingChoices } from './usePendingChoices';
import { readDictationStatus } from './dictationRules';
import { useChatPermissionsRequest } from './useChatPermissionsRequest';

const PENDING_ID = 'pending';
const buildSendFrame = (message, getContext) => {
  if (typeof getContext !== 'function') return { frame: { type: 'send', message } };
  try {
    const context = getContext();
    if (context == null) return { frame: { type: 'send', message } };
    if (typeof context !== 'object' || Array.isArray(context)) return { error: true };
    const prototype = Object.getPrototypeOf(context);
    if (prototype !== Object.prototype && prototype !== null) return { error: true };
    if (typeof JSON.stringify(context) !== 'string') return { error: true };
    return { frame: { type: 'send', message, context } };
  } catch {
    return { error: true };
  }
};
const bySeq = (a, b) => (a.seq ?? Number.MAX_SAFE_INTEGER) - (b.seq ?? Number.MAX_SAFE_INTEGER);
const chronological = (turns) => [...(turns || [])].sort(bySeq);
const isGenerating = (turn) => turn.state === 'generating';

/** Replaces the turn that was generating (or has the same id) with the final one; appends it when neither exists. */
const settleTurn = (turns, final) => {
  let index = turns.findIndex((turn) => turn.id === final.id);
  if (index < 0) index = turns.findIndex((turn) => turn.id === PENDING_ID && isGenerating(turn));
  if (index < 0) return chronological([...turns, final]);
  return [...turns.slice(0, index), final, ...turns.slice(index + 1)];
};
const failGenerating = (turns, code) => turns.map((turn) => (isGenerating(turn)
  ? { ...turn, state: 'failed', error_code: code === 'quota_exceeded' ? null : code }
  : turn));
/** Marks the turn that is generating with the reason it was refused; a settled or later turn is never marked. */
const markRefusal = (turns, code) => {
  const index = turns.findLastIndex(isGenerating);
  return index < 0 ? turns : turns.map((turn, i) => (i === index ? { ...turn, refusal: code } : turn));
};
/** Stores an app frame on the turn that is generating; frames outside a running turn are dropped. */
const attachAppFrame = (turns, frame) => {
  const index = turns.findLastIndex(isGenerating);
  if (index < 0) return turns;
  const turn = turns[index];
  const appFrames = [...(turn.appFrames || []), { name: frame.name, payload: frame.payload }];
  return turns.map((item, i) => (i === index ? { ...turn, appFrames } : item));
};
const appendDelta = (turns, text) => {
  const index = turns.findLastIndex(isGenerating);
  if (index < 0) return turns;
  return turns.map((turn, i) => (i === index ? { ...turn, assistant_text: `${turn.assistant_text || ''}${text}` } : turn));
};
const sameChatId = (left, right) => (left == null && right == null)
  || (left != null && right != null && String(left) === String(right));
const validSelection = (entries, selection) => {
  const entry = entries.find((item) => item.id === selection?.entry);
  return entry && entry.efforts?.includes(selection?.effort)
    && (entry.policy_revision === undefined || entry.policy_revision === selection?.policy_revision) ? selection : null;
};
const validCatalogue = (value) => {
  if (!value || typeof value !== 'object' || !Array.isArray(value.entries)
    || !Object.prototype.hasOwnProperty.call(value, 'default')) return false;
  if (!Object.prototype.hasOwnProperty.call(value, 'policy')) return true;
  return value.policy && typeof value.policy === 'object'
    && Object.prototype.hasOwnProperty.call(value.policy, 'revision')
    && (value.policy.revision === null || Number.isInteger(value.policy.revision));
};

/**
 * The complete chat surface: chat list, thread, composer and model picker for one user.
 *
 * Props: `apiBase` and `wsUrl` (where the app mounted the chat routes), `api` (partial overrides of the REST
 * calls; every function not given keeps its default), `scope` (passed when creating a chat),
 * `preloadedChats` (optional active-list response `{ scope, results, next }` already loaded for that exact scope), `sx`,
 * `renderTurnError({ turn, chat, retry })` (optional failed-turn message; return `null` to show the default alert),
 * One look in every app: one header (chats, title, new chat, then the host's `renderHeaderAction({ chat })`, for example a Close button),
 * the thread, and one composer frame. `composerLayout` is still accepted and has no effect.
 * `renderComposerContext({ chat })` fills the top of the composer frame (released passages and the like).
 * `settingsLabel` is the host's text for the button that opens the chat settings (else "Settings"); it is the only way to them.
 * `renderSettingsExtra({ chat, close })` (opt-in) adds a link at the end of the settings window.
 * "Ask in a new chat" after a refused answer shows only where the app lets the person choose chats (not with `hideChatNavigation`).
 * `hideModelPicker` hides the model choice, including the action in the credit notice. Sends use the stored choice
 * or the server's default. `hideChatPermissions` hides the chat permissions control.
 * `chatPermissionsReadOnly` (default false) shows the permissions window with everything locked and no "Speichern"; display
 * only, the server decides what may be changed. `chatPermissionsRequest` (`{ id, chatId }`) opens the window of that chat,
 * handled once per `id` and answered with `onChatPermissionsRequestHandled({ id, opened })`. It waits while the chat named by
 * `activeChatId` or its settings support is loading; for another chat, a chat without settings, an archived chat or with
 * `hideChatPermissions` it answers `opened: false` and is dropped.
 * `hideChatNavigation` hides the title, list and new-chat controls. Select the conversation with `activeChatId`.
 * `renderEmptyChat({ chat, send, canSend })` replaces the default empty state and keeps the composer at the bottom.
 * `send(text)` starts a turn when available and returns whether it started. Return `null` for the default empty state.
 * `composerPlaceholder` and `composerAriaLabel` supply localized text for the message field.
 * `appName` names the app in the dictation notice ("<appName> keeps only the text you send"); without it the notice says "The app".
 * Dictation shows only when `GET status` answers `dictation.available: true` for a provider this package knows.
 * `isChatInUse(chat)` (optional, UCM-CHAT-17: return `true` for a chat without messages that the app created on purpose, for example with
 * released excerpts; such a chat stays listed and "New chat" never reuses it. Read at every render and decision, so it also holds for a chat
 * that becomes in use while it is open and empty. Without it a chat without messages is hidden and reused, as in 4.29.0).
 */
// One header row for every app: chats, title, new chat and the host's own action (for example Close).
const HEADER_SX = { px: 0.5, minHeight: 52, flex: 'none', borderBottom: 1, borderColor: 'divider', gap: 0.5 };
export const CHAT_WORKSPACE_HEADER_BUTTON_SX = { width: 44, height: 44, color: 'text.secondary', flex: 'none' };
const HEADER_TITLE_SX = { flex: 1, minWidth: 0, mx: 0.5, fontSize: 15, fontWeight: 600, lineHeight: 1.5 };
export const CHAT_WORKSPACE_SIDE_PANEL_SX = { borderLeft: 1, borderColor: 'divider', minHeight: 0, overflow: 'auto', contain: 'strict' };

export function ChatWorkspace({ apiBase, wsUrl, api: apiOverrides, scope, preloadedChats, sx, unavailableReasonText, sidePanel, sidePanelLabel, renderAnswerExtra, renderTurnError, renderComposerExtra, renderComposerContext, settingsLabel, renderSettingsExtra, renderHeaderAction, onAppFrame, onNavigate, activeChatId, onActiveChatChange, onComposeStart, composerPrefill, getSendContext, sendRequest, onSendRequestHandled, layout = 'viewport', compactBelow = 720, tokenBalance = null, usageToTokens, longChatTokens = 40000, isChatInUse, showReplyCaption = true, authorizationVersion, hideModelPicker = false, hideChatPermissions = false, hideChatNavigation = false, renderEmptyChat, composerPlaceholder, composerAriaLabel, appName, chatPermissionsReadOnly = false, chatPermissionsRequest, onChatPermissionsRequestHandled }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const viewportNarrow = useMediaQuery(theme.breakpoints.down('md'));
  const rootRef = useRef(null);
  const [containerNarrow, setContainerNarrow] = useState(false);
  const [status, setStatus] = useState('loading'); // loading | available | not_configured | error
  const [dictationStatus, setDictationStatus] = useState(null); // { provider, maxSeconds } when the server offers dictation
  const narrow = layout === 'compact' || (layout === 'container' ? containerNarrow : viewportNarrow);
  const appFrameCallback = useRef(onAppFrame);
  useEffect(() => { appFrameCallback.current = onAppFrame; }, [onAppFrame]);
  const composeStartCallback = useRef(onComposeStart);
  composeStartCallback.current = onComposeStart;
  const composeChatRef = useRef(null);
  const composeStart = useCallback(() => composeStartCallback.current?.({ chatId: composeChatRef.current }), []);
  useEffect(() => {
    if (layout !== 'container') return undefined;
    if (typeof ResizeObserver === 'undefined' || !rootRef.current) { setContainerNarrow(viewportNarrow); return undefined; }
    const observer = new ResizeObserver((entries) => { const width = entries[0]?.contentRect?.width; if (width !== undefined) setContainerNarrow(width < compactBelow); });
    observer.observe(rootRef.current); return () => observer.disconnect();
  }, [layout, compactBelow, viewportNarrow, status]);
  const api = useMemo(() => withServerChoice(createChatApi(apiOverrides, { apiBase })), [apiOverrides, apiBase]);

  const [catalogue, setCatalogue] = useState({ entries: [], default: null, pending: true });
  const catalogueRef = useRef(catalogue);
  catalogueRef.current = catalogue;
  const [summary, setSummary] = useState(null);
  // The chat the current catalogue was requested for: a general catalogue must never drive the stored selection of a chat.
  const [catalogueChatId, setCatalogueChatId] = useState(null);
  const catalogueChatIdRef = useRef(catalogueChatId);
  catalogueChatIdRef.current = catalogueChatId;
  const [chats, setChats] = useState([]);
  // Chats without a message are not listed (UCM-CHAT-16): the server creates the chat when "New chat" is pressed, the list shows it from its
  // first message on. emptyIds are the chats known to be empty; emptyChecks remembers what was found per chat so each is read once.
  const [emptyIds, setEmptyIds] = useState(() => new Set());
  const inUseRef = useRef(isChatInUse);
  inUseRef.current = isChatInUse;
  const inUse = (item) => Boolean(item && inUseRef.current?.(item));
  const emptyChecks = useRef(new Map()); // id -> 'pending' | 'empty' | 'used'
  const markUsed = (id) => {
    emptyChecks.current.set(id, 'used');
    setEmptyIds((current) => { if (!current.has(id)) return current; const next = new Set(current); next.delete(id); return next; });
  };
  const [archived, setArchived] = useState([]);
  const [nextChats, setNextChats] = useState(null);
  const [chat, setChat] = useState(null);
  const currentChat = useRef(chat);
  currentChat.current = chat;
  const [listsLoaded, setListsLoaded] = useState(false);
  const [turns, setTurns] = useState([]);
  const [chatHistory, setChatHistory] = useState(null);
  const [olderCursor, setOlderCursor] = useState(null);
  const [olderBusy, setOlderBusy] = useState(false);
  const [tool, setTool] = useState(null);
  const [draftRequest, setDraftRequest] = useState(null);
  const draftRequestSeq = useRef(0);
  const composerInputRef = useRef(null);
  const lastPrefillId = useRef(undefined);
  const lastSendRequestId = useRef(undefined);
  const deferredSendRequest = useRef(null); // `{ id, wanted }`: a request that had to wait for the chat named by `activeChatId`
  const connectedChatId = useRef(null);
  const getSendContextRef = useRef(getSendContext);
  getSendContextRef.current = getSendContext;
  const sendRequestHandledRef = useRef(onSendRequestHandled);
  sendRequestHandledRef.current = onSendRequestHandled;
  const [focusRequest, setFocusRequest] = useState(0);
  const focusPending = useRef(false);
  const onDraftRequestApplied = useCallback((seq) => {
    setDraftRequest((current) => current?.seq === seq ? null : current);
  }, []);
  const [problem, setProblem] = useState(null);
  const [unavailableReason, setUnavailableReason] = useState(null);
  const [sidePanelOpen, setSidePanelOpen] = useState(false);
  const [sourcesSelection, setSourcesSelection] = useState(null);
  const sourcesTurn = sourcesSelection && sourcesSelection.chatId === chat?.id ? turns.find((turn) => turn.id === sourcesSelection.turnId && (turn.sources?.length || turn.tool_steps?.length)) : null;
  const setSourcesTurn = (turn) => setSourcesSelection(turn ? { chatId: chat?.id, turnId: turn.id } : null);
  const [listVisible, setListVisible] = useState(true);
  const focusListToggle = useRef(false);
  const toggleList = () => {
    focusListToggle.current = true;
    setListVisible((visible) => !visible);
  };
  const attachListToggle = (node) => {
    if (node && focusListToggle.current) {
      focusListToggle.current = false;
      node.focus();
    }
  };
  const renamingIds = useRef(new Set());
  useEffect(() => { setSourcesSelection(null); }, [chat?.id]);
  useEffect(() => { if (sourcesSelection && !sourcesTurn) setSourcesSelection(null); }, [sourcesSelection, sourcesTurn]);
  const historyEpoch = useRef(0);
  const socketRevision = useRef(0);
  const socketTurnRevision = useRef(new Map());
  const socketSnapshots = useRef(new Map());
  const restSnapshots = useRef(new Map());
  const conflictingTurns = useRef(new Set());
  const resolvedSocketSnapshots = useRef(new Map());
  const conflictSocketText = useRef(new Map());
  const suppressProtectedSocket = useRef(false);
  const freshSocketAfterClose = useRef(false);
  const accessLost = useRef(false);
  const localTurnPending = useRef(false);
  const turnsRef = useRef(turns);
  useEffect(() => { turnsRef.current = turns; }, [turns]);
  const activeChangeCallback = useRef(onActiveChatChange);
  activeChangeCallback.current = onActiveChatChange;
  const lastReportedId = useRef(null);
  const latestWantedId = useRef(activeChatId);
  latestWantedId.current = activeChatId;
  const appliedId = useRef(undefined);
  const unloadableIds = useRef(new Set()); // ids the host asked for that no list contains
  const [listOpen, setListOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  // Whether the open chat offers settings; the composer shows no settings button (and no footer row for it) until it does.
  const [grantsOffered, setGrantsOffered] = useState({ chatId: null, supported: false });
  const grantsOfferedRef = useRef(grantsOffered);
  // Update only when the answer changes what this chat shows: a late "no settings" must not render the host slots again.
  const reportGrantsSupport = (chatId, supported) => {
    const current = grantsOfferedRef.current;
    if ((current.chatId === chatId && current.supported) === supported) return;
    grantsOfferedRef.current = { chatId, supported };
    setGrantsOffered(grantsOfferedRef.current);
  };
  const [openedOnce, setOpenedOnce] = useState(false); // distinguishes a reconnect from the first connect
  const [dismissedComposerNotices, setDismissedComposerNotices] = useState(() => new Set());

  const running = turns.some(isGenerating);
  const isArchived = Boolean(chat?.archived_at);
  const history = useRef(null);
  if (!history.current) history.current = selectionHistory();
  const opaquePolicy = history.current.opaque || issued(chat?.selection);
  const chatCatalogue = sameChatId(catalogueChatId, chat?.id);
  const { pending: pendingChoices, enqueue: enqueueChoice, reset: resetChoices } = usePendingChoices();
  const pendingChoice = chat ? pendingChoices[chat.id] : undefined;
  const hiddenOpaqueDefault = hideModelPicker && opaquePolicy && chatCatalogue && problem !== 'quota_exceeded'
    ? validSelection(catalogue.entries, catalogue.default) : null;
  const selection = opaquePolicy && chat
    ? (chatCatalogue && !history.current.invalidated(chat.id) ? validSelection(catalogue.entries, chat.selection) : null)
      || hiddenOpaqueDefault
    : validSelection(catalogue.entries, pendingChoice || chat?.selection) || validSelection(catalogue.entries, catalogue.default);
  const activeEntry = catalogue.entries.find((entry) => entry.id === selection?.entry);
  const managedPolicy = catalogue.policy != null;
  const latestUsageTurn = [...turns].reverse().find((turn) => turn.usage);
  const longChat = longChatTokens > 0 && Number.isFinite(latestUsageTurn?.usage?.context_tokens) && latestUsageTurn.usage.context_tokens >= longChatTokens;
  // Only the newest catalogue request may update the state, so a slow answer for a chat that was left cannot overwrite the active one.
  const catalogueRequest = useRef(0);
  const pendingCatalogue = useRef(null);
  const shownChatId = useRef(null);
  // Bumped on every scope change so that a list response of the previous scope is dropped.
  const scopeVersion = useRef(0);
  const selectionUpdate = useRef(0);
  const [changingChoice, setChangingChoice] = useState(false);
  const invalidateChoice = useCallback((chatId, rejected) => {
    if (!sameChatId(shownChatId.current, chatId) || !history.current.opaque) return;
    selectionUpdate.current += 1;
    history.current.invalidate(chatId, rejected);
    setChangingChoice(false);
    setChat((current) => current && sameChatId(current.id, chatId) ? { ...current, selection: null } : current);
    if (rejected) setCatalogue((current) => ({ ...current, entries: current.entries.filter((entry) => entry.id !== rejected.entry) }));
  }, []);
  const [catalogueLoading, setCatalogueLoading] = useState(false);
  const refreshCatalogue = useCallback(async (chatId) => {
    const version = scopeVersion.current;
    const pending = pendingCatalogue.current;
    if (pending?.version === version && sameChatId(pending.chatId, chatId)) return null;
    const request = ++catalogueRequest.current;
    pendingCatalogue.current = { request, version, chatId };
    setCatalogueLoading(true);
    try {
      const next = await api.getCatalogue(chatId !== undefined ? { chat: chatId } : {});
      const current = request === catalogueRequest.current
        && version === scopeVersion.current
        && sameChatId(shownChatId.current, chatId);
      if (!current) return null;
      if (!validCatalogue(next)) throw new Error('invalid catalogue');
      const safe = history.current.accept(chatId, next);
      if (!safe) return null;
      if (safe.opaque && chatId != null) {
        const stored = currentChat.current?.selection;
        if (stored && !validSelection(safe.entries, stored)) invalidateChoice(chatId);
      }
      setCatalogue(safe);
      setCatalogueChatId(chatId ?? null);
      return safe;
    } catch {
      // A failed load for another chat must not leave the previous chat's models on offer.
      if (request === catalogueRequest.current && version === scopeVersion.current
        && sameChatId(shownChatId.current, chatId)) {
        setCatalogue((currentCatalogue) => !currentCatalogue.policy && !currentCatalogue.opaque
          && chatId != null && sameChatId(catalogueChatIdRef.current, chatId)
          ? currentCatalogue
          : { entries: [], default: null, ...(currentCatalogue.policy ? { policy: currentCatalogue.policy, opaque: currentCatalogue.opaque } : {}) });
      }
      return null;
    } finally {
      if (pendingCatalogue.current?.request === request) pendingCatalogue.current = null;
      if (request === catalogueRequest.current) setCatalogueLoading(false);
    }
  }, [api, invalidateChoice]);
  const generalCatalogueRequested = useRef(false);
  const requestGeneralCatalogue = useCallback(() => {
    if (generalCatalogueRequested.current) return null;
    generalCatalogueRequested.current = true;
    return refreshCatalogue();
  }, [refreshCatalogue]);

  useEffect(() => {
    scopeVersion.current += 1;
    history.current = selectionHistory();
    selectionUpdate.current += 1;
    setChangingChoice(false);
    resetChoices();
    setCatalogue({ entries: [], default: null, pending: true });
    setCatalogueChatId(null);
    setChat(null);
    setListsLoaded(false);
    appliedId.current = undefined;
    unloadableIds.current.clear();
  }, [scope]);

  const loadLists = useCallback(async ({ initial = false, preloaded } = {}) => {
    const version = scopeVersion.current;
    // Without a scope the api is called exactly as before the scope existed.
    const activeRequest = preloaded === undefined
      ? (scope === undefined ? api.listChats() : api.listChats({ scope }))
      : Promise.resolve(chatPageFromServer(preloaded));
    const archivedRequest = scope === undefined ? api.listChats({ archived: true }) : api.listChats({ scope, archived: true });
    const [active, old] = await Promise.all([activeRequest, archivedRequest]);
    if (version !== scopeVersion.current) return undefined;
    if (!initial) {
      setChats(active.results || []);
      setNextChats(active.next || null);
      setArchived(old.results || []);
    }
    return { active, old, all: [...(active.results || []), ...(old.results || [])] };
  }, [api, scope]);

  // Read through a ref: the preloaded list only matters when a start begins, and an inline object from the app must
  // not restart the start requests on every render.
  const preloadedChatsRef = useRef(preloadedChats);
  preloadedChatsRef.current = preloadedChats;

  useEffect(() => {
    let live = true;
    const offered = preloadedChatsRef.current;
    const preloaded = offered && offered.scope === scope
      ? { results: offered.results, next: offered.next }
      : undefined;
    const statusRequest = Promise.resolve().then(() => (scope === undefined ? api.getStatus() : api.getStatus({ scope })));
    const catalogueRequest = latestWantedId.current == null
      ? Promise.resolve().then(() => requestGeneralCatalogue())
      : Promise.resolve(null);
    const listsRequest = Promise.resolve().then(() => loadLists({ initial: true, preloaded }));
    // These may finish after an unavailable status; attach rejection handlers immediately and never expose their answers.
    catalogueRequest.catch(() => {});
    listsRequest.catch(() => {});
    statusRequest
      .then((state) => {
        if (!live) return;
        setDictationStatus(state.status === 'available' ? readDictationStatus(state.dictation) : null);
        const managedUnavailable = state.policy && ['policy_unavailable', 'no_model_enabled'].includes(state.reason);
        if (state.status !== 'available' && !managedUnavailable) {
          setStatus(state.status);
          setUnavailableReason(state.reason || null);
          return;
        }
        Promise.all([catalogueRequest, listsRequest]).then(([, lists]) => {
          if (!live || lists === undefined) return;
          const { active, old } = lists;
          setChats(active.results || []);
          setNextChats(active.next || null);
          setArchived(old.results || []);
          setStatus('available');
          setListsLoaded(true);
          setUnavailableReason(null);
        }).catch(() => { if (live) setStatus('error'); });
      })
      .catch(() => { if (live) setStatus('error'); });
    return () => { live = false; };
  }, [api, loadLists, requestGeneralCatalogue, scope]);

  // Once a chat was shown, closing it needs the general catalogue again (also when that chat's own request failed);
  // before any chat was shown, the start effect has already decided about the general request.
  const chatWasShown = useRef(false);
  useEffect(() => {
    if (chat?.id !== undefined) {
      chatWasShown.current = true;
      generalCatalogueRequested.current = false;
      refreshCatalogue(chat.id);
    } else if (!generalCatalogueRequested.current && chatWasShown.current) requestGeneralCatalogue();
  }, [chat?.id, refreshCatalogue, requestGeneralCatalogue]);
  useEffect(() => {
    if (hideModelPicker) setPickerOpen(false);
    else if (pickerOpen) refreshCatalogue(chat?.id);
  }, [pickerOpen, hideModelPicker]);
  useEffect(() => {
    const refreshIfForeground = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      refreshCatalogue(chat?.id);
    };
    document.addEventListener('visibilitychange', refreshIfForeground);
    const interval = managedPolicy ? window.setInterval(refreshIfForeground, 10000) : null;
    return () => {
      document.removeEventListener('visibilitychange', refreshIfForeground);
      if (interval !== null) window.clearInterval(interval);
    };
  }, [chat?.id, managedPolicy, refreshCatalogue]);

  useEffect(() => {
    const id = chat?.id ?? null;
    if (id === lastReportedId.current) return;
    lastReportedId.current = id;
    activeChangeCallback.current?.(id);
  }, [chat?.id]);

  // A layout effect: a host-driven switch to a known chat is applied before the browser paints.
  useLayoutEffect(() => {
    if (activeChatId === undefined || status !== 'available' || !listsLoaded) return undefined;
    const wantedKey = activeChatId === null ? null : String(activeChatId);
    if (wantedKey === null) {
      appliedId.current = null;
      setChat(null);
      return;
    }
    if (String(chat?.id) === wantedKey) return;
    const existing = [...chats, ...archived].find((item) => String(item.id) === wantedKey);
    if (existing) { setChat(existing); return; }
    if (appliedId.current === wantedKey) return;
    appliedId.current = wantedKey;
    let live = true;
    loadLists().then((loaded) => {
      if (!live || loaded === undefined || latestWantedId.current === undefined || String(latestWantedId.current) !== wantedKey) return;
      const found = loaded.all.find((item) => String(item.id) === wantedKey);
      if (!found) { unloadableIds.current.add(wantedKey); requestGeneralCatalogue(); }
      setChat(found || null);
    }).catch(() => {
      if (live && latestWantedId.current !== undefined && String(latestWantedId.current) === wantedKey) {
        unloadableIds.current.add(wantedKey);
        requestGeneralCatalogue();
        setChat(null);
      }
    });
    return () => { live = false; };
  }, [activeChatId, status, listsLoaded, requestGeneralCatalogue]);

  // Clear the previous chat's content before the browser paints, so a host-driven switch never flashes it under the new title.
  useLayoutEffect(() => {
    historyEpoch.current += 1;
    socketRevision.current = 0;
    socketTurnRevision.current.clear();
    socketSnapshots.current.clear(); restSnapshots.current.clear(); conflictingTurns.current.clear(); resolvedSocketSnapshots.current.clear(); conflictSocketText.current.clear();
    suppressProtectedSocket.current = false;
    freshSocketAfterClose.current = false;
    accessLost.current = false;
    localTurnPending.current = false;
    connectedChatId.current = null; // the socket of the new chat has not opened yet
    shownChatId.current = chat?.id ?? null;
    selectionUpdate.current += 1;
    setChangingChoice(false);
    composeChatRef.current = chat?.id ?? null;
    setTurns([]); setChatHistory(null); setOlderCursor(null); setTool(null); setProblem(null); setSidePanelOpen(false); setOpenedOnce(false); setSummary(null);
  }, [chat?.id]);

  const refreshTurns = useCallback(async (chatId, allLoaded = false, terminalId = null, revalidation = false) => {
    const epoch = ++historyEpoch.current;
    const revision = socketRevision.current;
    const wanted = allLoaded ? new Set(turnsRef.current.filter((turn) => turn.id !== PENDING_ID).map((turn) => turn.id)) : new Set();
    if (terminalId != null) wanted.add(terminalId);
    let cursor; let next; const results = []; let summary = null;
    try {
      do {
        const page = cursor ? await api.listTurns(chatId, { cursor }) : await api.listTurns(chatId);
        if (epoch !== historyEpoch.current || !sameChatId(shownChatId.current, chatId) || accessLost.current) return;
        results.push(...(page.results || []));
        (page.results || []).forEach((turn) => wanted.delete(turn.id));
        next = page.next || null;
        if (!cursor) summary = page.summary || null;
        cursor = next;
      } while (allLoaded && wanted.size && cursor);
      const restrictToKnown = localTurnPending.current;
      const known = new Set(turnsRef.current.map((turn) => turn.id));
      const acceptedResults = restrictToKnown ? results.filter((turn) => known.has(turn.id)) : results;
      const collisions = new Set();
      acceptedResults.forEach((turn) => {
        const snapshot = socketSnapshots.current.get(turn.id);
        if (!suppressProtectedSocket.current && turn.protected_response && snapshot?.turn.protected_response
          && snapshot.revision > revision && snapshot.turn.assistant_text !== turn.assistant_text) collisions.add(turn.id);
        restSnapshots.current.set(turn.id, turn);
      });
      if (revalidation) acceptedResults.forEach((turn) => {
        if (conflictingTurns.current.has(turn.id)) resolvedSocketSnapshots.current.set(turn.id, socketSnapshots.current.get(turn.id)?.turn.assistant_text);
        conflictingTurns.current.delete(turn.id);
      });
      collisions.forEach((id) => { conflictingTurns.current.add(id); conflictSocketText.current.set(id, socketSnapshots.current.get(id)?.turn.assistant_text); });
      const hidden = new Set(conflictingTurns.current);
      setTurns((current) => {
        const existing = new Map(current.map((turn) => [turn.id, turn]));
        // A local send is settled by its socket frame, not by a REST snapshot
        // that can contain the same turn before its ID is known locally.
        const accepted = restrictToKnown
          ? results.filter((turn) => existing.has(turn.id))
          : results;
        const incoming = new Set(accepted.map((turn) => turn.id));
        const merged = accepted.map((turn) => {
          const old = existing.get(turn.id);
          if (hidden.has(turn.id)) return { ...turn, assistant_text: '', appFrames: old?.appFrames || [] };
          if ((socketTurnRevision.current.get(turn.id) || 0) > revision && old) return old;
          if (allLoaded && old && !turn.protected_response && !old.protected_response) return old;
          return { ...turn, appFrames: old?.appFrames || [] };
        });
        return chronological([...merged, ...current.filter((turn) => !incoming.has(turn.id))]);
      });
      setChatHistory({ chatId, loaded: true });
      setOlderCursor(next); if (revision === socketRevision.current) setSummary(summary);
      if (collisions.size) refreshTurns(chatId, true, null, true);
    } catch {
      if (epoch === historyEpoch.current && sameChatId(shownChatId.current, chatId) && !accessLost.current) {
        setChatHistory({ chatId, loaded: false });
        setProblem('load_error');
      }
    }
  }, [api]);

  useEffect(() => {
    if (chat?.id) refreshTurns(chat.id);
    return () => { historyEpoch.current += 1; };
  }, [chat?.id, refreshTurns]);

  const previousAuthorization = useRef(authorizationVersion);
  useLayoutEffect(() => {
    if (Object.is(previousAuthorization.current, authorizationVersion)) return;
    previousAuthorization.current = authorizationVersion;
    catalogueRequest.current += 1;
    pendingCatalogue.current = null;
    if (chat?.id) invalidateChoice(chat.id);
    history.current.resetAuthorization();
    setCatalogue({ entries: [], default: null, policy: { revision: null } });
    setCatalogueChatId(null);
    if (chat?.id) refreshCatalogue(chat.id);
    if (!chat?.id || accessLost.current) return;
    suppressProtectedSocket.current = true;
    socketSnapshots.current.clear(); restSnapshots.current.clear(); conflictingTurns.current.clear(); resolvedSocketSnapshots.current.clear(); conflictSocketText.current.clear();
    historyEpoch.current += 1;
    setTurns((current) => current.map((turn) => turn.protected_response ? { ...turn, assistant_text: '' } : turn));
    refreshTurns(chat.id, true);
  }, [authorizationVersion, chat?.id, refreshTurns, refreshCatalogue, invalidateChoice]);

  // Chats that still carry the server's default title may be empty ones left behind by earlier "New chat" presses: read their first
  // page once and keep the empty ones out of the list. A failed read keeps the chat listed (never hide what might hold a conversation).
  useEffect(() => {
    const untitled = (item) => !item.title || (item.title === 'New chat' && item.title_source !== 'user');
    [...chats, ...archived].filter(untitled).forEach((item) => {
      if (emptyChecks.current.has(item.id) || inUse(item)) return;          // a chat the app marked in use is never read as empty
      emptyChecks.current.set(item.id, 'pending');
      api.listTurns(item.id)
        .then((page) => {
          if (emptyChecks.current.get(item.id) !== 'pending') return;   // a first message was sent meanwhile
          const empty = !(page?.results || []).length && !page?.next;
          emptyChecks.current.set(item.id, empty ? 'empty' : 'used');
          if (empty) setEmptyIds((current) => new Set(current).add(item.id));
        })
        .catch(() => { if (emptyChecks.current.get(item.id) === 'pending') emptyChecks.current.set(item.id, 'used'); });
    });
  }, [api, chats, archived]);

  const onFrame = useCallback((frame, chatId) => {
    if (chatId !== chat?.id || accessLost.current) return;
    if (frame.type === 'chat' && frame.chat && sameChatId(frame.chat.id, chatId)) {
      const applyTitle = (item) => {
        if (!item || !sameChatId(item.id, frame.chat.id) || item.title_source === 'user' || renamingIds.current.has(String(item.id))) return item;
        return { ...item, title: frame.chat.title, title_source: frame.chat.title_source };
      };
      setChat(applyTitle);
      setChats((current) => current.map(applyTitle));
      setArchived((current) => current.map(applyTitle));
      return;
    }
    const noteProtectedConflict = (turn) => {
      const rest = restSnapshots.current.get(turn.id);
      if (suppressProtectedSocket.current || !turn.protected_response || !rest?.protected_response
        || rest.assistant_text === turn.assistant_text
        || (resolvedSocketSnapshots.current.has(turn.id) && resolvedSocketSnapshots.current.get(turn.id) === turn.assistant_text)
        || (conflictingTurns.current.has(turn.id) && conflictSocketText.current.get(turn.id) === turn.assistant_text)) return false;
      conflictingTurns.current.add(turn.id);
      conflictSocketText.current.set(turn.id, turn.assistant_text);
      return true;
    };
    if (['history', 'turn', 'delta'].includes(frame.type)) {
      socketRevision.current += 1;
      const snapshots = frame.type === 'history' ? (frame.turns || []) : frame.type === 'turn' && frame.turn ? [frame.turn] : [];
      snapshots.filter((turn) => !suppressProtectedSocket.current || !turn.protected_response).forEach((turn) => {
        socketTurnRevision.current.set(turn.id, socketRevision.current);
        socketSnapshots.current.set(turn.id, { turn, revision: socketRevision.current });
      });
    }
    if (frame.type === 'history') {
      let collision = false;
      (frame.turns || []).forEach((turn) => { if (noteProtectedConflict(turn)) collision = true; });
      const hidden = new Set(conflictingTurns.current);
      const resolved = new Map(resolvedSocketSnapshots.current);
      const suppressProtected = suppressProtectedSocket.current;
      setTurns((current) => {
        const existing = new Map(current.map((turn) => [turn.id, turn]));
        const incoming = (frame.turns || []).map((turn) => {
          const old = existing.get(turn.id);
          const keepDisplay = turn.protected_response && (suppressProtected
            || (resolved.has(turn.id) && resolved.get(turn.id) === turn.assistant_text));
          const assistantText = keepDisplay ? (old?.assistant_text ?? '') : turn.assistant_text;
          return { ...turn, selection: old?.selection ?? turn.selection, assistant_text: hidden.has(turn.id) ? '' : assistantText, appFrames: old?.appFrames || [], ...(old?.refusal ? { refusal: old.refusal } : {}) };
        });
        const ids = new Set(incoming.map((turn) => turn.id));
        return chronological([...incoming, ...current.filter((turn) => !ids.has(turn.id))]);
      });
      setSummary(frame.summary || null);
      if (collision) refreshTurns(chatId, true, null, true);
    }
    else if (frame.type === 'delta') setTurns((current) => appendDelta(current, frame.text || ''));
    else if (frame.type === 'app') {
      setTurns((current) => attachAppFrame(current, frame));
      const running = turnsRef.current.findLast(isGenerating);
      appFrameCallback.current?.({ name: frame.name, payload: frame.payload, chatId, turnId: running?.id });
    }
    // The refusal belongs to the running turn only: it marks that turn and nothing earlier or later.
    else if (frame.type === 'notice' && frame.code === PROTECTED_HISTORY_REFUSAL) setTurns((current) => markRefusal(current, frame.code));
    else if (frame.type === 'notice' && frame.code === 'summarised') { api.listTurns(chatId).then((page) => { if (shownChatId.current === chatId) setSummary(page.summary || null); }).catch(() => {}); }
    else if (frame.type === 'tool') setTool(frame.phase === 'start' ? { label: frame.label, name: frame.name } : null);
    else if (frame.type === 'turn' && frame.turn) {
      setTool(null);
      const needsRefresh = frame.turn.protected_response && suppressProtectedSocket.current;
      const previousConflict = frame.turn.protected_response && resolvedSocketSnapshots.current.has(frame.turn.id)
        && resolvedSocketSnapshots.current.get(frame.turn.id) === frame.turn.assistant_text;
      const changedConflict = noteProtectedConflict(frame.turn);
      const hideDisplay = needsRefresh || conflictingTurns.current.has(frame.turn.id);
      localTurnPending.current = false;
      setTurns((current) => {
        const matching = current.find((turn) => turn.id === frame.turn.id)
          || current.find((turn) => turn.id === PENDING_ID && isGenerating(turn));
        const assistantText = previousConflict ? (matching?.assistant_text ?? '') : frame.turn.assistant_text;
        return settleTurn(current, {
          ...frame.turn,
          selection: matching?.selection || frame.turn.selection,
          assistant_text: hideDisplay ? '' : assistantText,
          appFrames: matching?.appFrames || [],
          ...(matching?.refusal ? { refusal: matching.refusal } : {}),
        });
      });
      if (needsRefresh) refreshTurns(chatId, true, frame.turn.id);
      else if (changedConflict) refreshTurns(chatId, true, frame.turn.id, true);
      refreshCatalogue(chatId);
      if (['quota_exceeded', 'invalid_selection'].includes(frame.turn.error_code)) {
        invalidateChoice(chatId, turnsRef.current.find(isGenerating)?.selection ?? currentChat.current?.selection);
        setProblem(frame.turn.error_code);
      }
    } else if (frame.type === 'error') {
      localTurnPending.current = false;
      setTool(null);
      setTurns((current) => failGenerating(current, frame.code));
      setProblem(frame.code); if (frame.code === 'unavailable') setUnavailableReason(frame.reason || unavailableReason);
      if (frame.code === 'quota_exceeded' || frame.code === 'invalid_selection') {
        invalidateChoice(chatId, turnsRef.current.find(isGenerating)?.selection ?? currentChat.current?.selection);
        refreshCatalogue(chatId);
      }
    }
  }, [chat?.id, api, refreshCatalogue, refreshTurns, invalidateChoice]);
  const onOpen = useCallback((chatId, reconnected) => { if (reconnected || freshSocketAfterClose.current) suppressProtectedSocket.current = false; freshSocketAfterClose.current = false; if (reconnected) refreshTurns(chatId, true); connectedChatId.current = String(chatId); setOpenedOnce(true); setProblem((current) => (current === 'connection_lost' ? null : current)); }, [refreshTurns]);
  const onClose = useCallback(({ reason, retrying }) => {
    const wasOpen = connectedChatId.current != null;
    connectedChatId.current = null;
    freshSocketAfterClose.current = true;
    const accessGone = reason === 'access_lost' || reason === 'session_ended';
    if (wasOpen || accessGone) {
      localTurnPending.current = false;
      historyEpoch.current += 1;
      socketSnapshots.current.clear(); restSnapshots.current.clear(); conflictingTurns.current.clear(); resolvedSocketSnapshots.current.clear(); conflictSocketText.current.clear();
      suppressProtectedSocket.current = true;
      setTurns((current) => current
        .filter((turn) => turn.id !== PENDING_ID)
        .map((turn) => (accessGone && turn.protected_response ? { ...turn, assistant_text: '' } : turn)));
    }
    if (accessGone) accessLost.current = true;
    if (!retrying) setProblem(reason);
  }, []);
  const socket = useChatSocket(chat?.id, { wsUrl, onFrame, onOpen, onClose });

  useEffect(() => {
    if (composerPrefill == null || composerPrefill.id === lastPrefillId.current) return;
    // `null` means the host wants no chat shown: nothing to fill, and the chat being left must not receive the text.
    if (activeChatId === null) { lastPrefillId.current = composerPrefill.id; return; }
    // The host switches chats and prefills in one go: wait for the requested chat instead of filling the one being left.
    const wanted = activeChatId == null ? null : String(activeChatId);
    if (wanted !== null && String(chat?.id) !== wanted && !unloadableIds.current.has(wanted)) return;
    lastPrefillId.current = composerPrefill.id;
    if (!chat || isArchived) return;
    // A running counter: the request is cleared once applied, and the next one must still carry a new sequence number.
    draftRequestSeq.current += 1;
    setDraftRequest({ seq: draftRequestSeq.current, text: composerPrefill.text, chatId: chat.id });
    focusPending.current = true;
    setFocusRequest((count) => count + 1);
  }, [composerPrefill, chat, isArchived, activeChatId]);

  // Host send request, handled once per id. A request that arrives before the chat named by `activeChatId` is shown waits
  // for that chat AND for its socket to open (sending needs a connected socket of that chat); a chat that cannot be found
  // ends the wait. Every other request is decided at once. Decided = sent if the surface can send right now, otherwise
  // reported as not sent.
  useEffect(() => {
    const answerFor = (id, sent) => {
      lastSendRequestId.current = id;
      if (deferredSendRequest.current?.id === id) deferredSendRequest.current = null;
      sendRequestHandledRef.current?.({ id, sent });
    };
    // A waiting request that the host replaced or withdrew is answered as not sent, exactly once.
    const waiting = deferredSendRequest.current;
    if (waiting && waiting.id !== sendRequest?.id) answerFor(waiting.id, false);
    if (sendRequest == null || sendRequest.id === lastSendRequestId.current) return;
    const answer = (sent) => answerFor(sendRequest.id, sent);
    const blank = typeof sendRequest.text !== 'string' || !sendRequest.text.trim();
    if (activeChatId === null || blank) { answer(false); return; }
    const wanted = activeChatId === undefined ? null : String(activeChatId);
    const deferred = deferredSendRequest.current?.id === sendRequest.id ? deferredSendRequest.current : null;
    // The host named another chat while the request was waiting: it belonged to the earlier one, so it is not sent.
    if (deferred && deferred.wanted !== wanted) { answer(false); return; }
    if (wanted !== null && !unloadableIds.current.has(wanted)) {
      if (String(chat?.id) !== wanted) { deferredSendRequest.current = { id: sendRequest.id, wanted }; return; }
      // Only a request that could be sent once connected is worth waiting for.
      if (deferred && connectedChatId.current !== wanted && !isArchived && !running) return;
    }
    const text = sendRequest.text;
    const sent = Boolean(canSendRef.current && typeof text === 'string' && text.trim() && startTurn(text));
    if (sent) canSendRef.current = false;
    answer(sent);
  }, [sendRequest, chat, activeChatId, socket.connected, running]);

  const neverHasWindow = hideChatPermissions || ['error', 'unavailable', 'not_configured'].includes(status)
    || ['unavailable', 'not_configured'].includes(problem);
  const permissionsRequest = useChatPermissionsRequest({
    request: chatPermissionsRequest, onHandled: onChatPermissionsRequestHandled, shownChatId: chat?.id, activeChatId, unloadableIds,
    hasWindow: !neverHasWindow && Boolean(chat) && !isArchived && chat.id !== PENDING_ID, neverHasWindow,
  });

  // Runs after the render that carries the prefilled draft; a counter, so the same text requested twice focuses twice.
  // A disabled input (connection down) cannot take focus, so the request stays pending until it is enabled again.
  useEffect(() => {
    const input = composerInputRef.current;
    if (!focusPending.current || !input || input.disabled) return;
    focusPending.current = false;
    input.focus();
    const end = input.value.length;
    input.setSelectionRange?.(end, end);
  }, [focusRequest, socket.connected]);

  const guarded = (action) => async (...args) => {
    try { return await action(...args); } catch { setProblem('action_error'); return null; }
  };

  const selectChat = (next) => { setChat(next); setListOpen(false); };
  // "New chat" while an empty chat is open (or exists) shows that one instead of creating another.
  const createChat = guarded(async () => {
    // Only a list of the current scope may offer a chat: after a scope change the old list stays until the new one has loaded.
    const open = chat ? (chats.find((item) => item.id === chat.id) ?? chat) : null;       // the listed copy is the fresher one
    const reusable = chat && emptyIds.has(chat.id) && !running && !inUse(open) ? chat :(listsLoaded ? chats.find((item) => emptyIds.has(item.id) && !inUse(item)) : undefined);
    if (reusable) {
      selectChat(reusable);
      focusPending.current = true;
      setFocusRequest((count) => count + 1);
      return reusable;
    }
    const version = scopeVersion.current;
    const created = await api.createChat(scope !== undefined ? { scope } : {});
    if (version !== scopeVersion.current) return null;
    emptyChecks.current.set(created.id, 'empty');
    setEmptyIds((current) => new Set(current).add(created.id));
    setChats((current) => [created, ...current]);
    selectChat(created);
    return created;
  });
  // "Ask in a new chat": the question of a refused turn becomes the unsent draft of a new chat.
  const askInNewChat = async (turn) => {
    const target = await createChat();
    if (!target) return;
    draftRequestSeq.current += 1;
    setDraftRequest({ seq: draftRequestSeq.current, text: turn.user_text, chatId: target.id });
    focusPending.current = true;
    setFocusRequest((count) => count + 1);
  };
  const updateChat = guarded(async (target, patch) => {
    const renaming = Object.prototype.hasOwnProperty.call(patch, 'title');
    const selecting = Object.prototype.hasOwnProperty.call(patch, 'selection');
    const version = scopeVersion.current;
    if (selecting && !issued(patch.selection)) {
      await enqueueChoice(target.id, patch.selection, async () => {
        const response = await api.updateChat(target.id, patch);
        if (version !== scopeVersion.current) return;
        setChat((current) => (sameChatId(current?.id, target.id) ? response : current));
      });
      if (version === scopeVersion.current) await loadLists();
      return;
    }
    const update = selecting ? ++selectionUpdate.current : selectionUpdate.current;
    if (selecting) setChangingChoice(true);
    if (renaming) renamingIds.current.add(String(target.id));
    try {
      const response = await api.updateChat(target.id, patch);
      if (version !== scopeVersion.current) return;
      if (selecting) {
        if (update !== selectionUpdate.current || !sameChatId(shownChatId.current, target.id)) return;
        if (!sameChatId(response?.id, target.id) || !sameChoice(response.selection, patch.selection)
          || !validSelection(catalogueRef.current.entries, patch.selection)) {
          invalidateChoice(target.id);
          refreshCatalogue(target.id);
          return;
        }
        history.current.confirm(target.id);
        setProblem(null);
      }
      setChat((current) => {
        if (!sameChatId(current?.id, target.id)) return current;
        const updated = renaming ? { ...response, title: patch.title, title_source: 'user' } : response;
        return history.current.opaque ? { ...updated, selection: selecting ? patch.selection : current.selection } : updated;
      });
      await loadLists();
      if (renaming) {
        const keepTitle = (item) => sameChatId(item.id, target.id) ? { ...item, title: patch.title, title_source: 'user' } : item;
        setChats((items) => items.map(keepTitle));
        setArchived((items) => items.map(keepTitle));
      }
    } catch (error) {
      if (selecting && update === selectionUpdate.current) {
        invalidateChoice(target.id);
        refreshCatalogue(target.id);
      }
      throw error;
    } finally {
      if (selecting && update === selectionUpdate.current) setChangingChoice(false);
      if (renaming) renamingIds.current.delete(String(target.id));
    }
  });
  const deleteChat = guarded(async (target) => {
    await api.deleteChat(target.id);
    setChats((current) => current.filter((item) => item.id !== target.id));
    setArchived((current) => current.filter((item) => item.id !== target.id));
    if (chat?.id === target.id) setChat(null);
  });
  const loadMoreChats = guarded(async () => {
    const page = await api.listChats({ ...(scope !== undefined ? { scope } : {}), cursor: nextChats });
    setChats((current) => [...current, ...(page.results || [])]);
    setNextChats(page.next || null);
  });
  const loadOlder = guarded(async () => {
    setOlderBusy(true);
    const epoch = historyEpoch.current; const id = chat.id;
    try {
      const page = await api.listTurns(id, { cursor: olderCursor });
      if (epoch !== historyEpoch.current || !sameChatId(shownChatId.current, id) || accessLost.current) return;
      const results = page.results || [];
      const displayed = new Map(turnsRef.current.map((turn) => [turn.id, turn]));
      const collisions = new Set();
      results.forEach((turn) => {
        restSnapshots.current.set(turn.id, turn);
        const old = displayed.get(turn.id);
        if (!turn.protected_response || !old?.protected_response || old.assistant_text === turn.assistant_text) return;
        conflictingTurns.current.add(turn.id);
        conflictSocketText.current.set(turn.id, socketSnapshots.current.get(turn.id)?.turn.assistant_text);
        collisions.add(turn.id);
      });
      setTurns((current) => {
        const ids = new Set(current.map((turn) => turn.id));
        const retained = current.map((turn) => (collisions.has(turn.id) ? { ...turn, assistant_text: '' } : turn));
        return chronological([...results.filter((turn) => !ids.has(turn.id)), ...retained]);
      });
      setOlderCursor(page.next || null);
      if (collisions.size) refreshTurns(id, true, results[0]?.id, true);
    } finally { setOlderBusy(false); }
  });

  // A send carries no choice outside the revisioned path: it waits until a changed one is stored.
  const storingChoice = changingChoice || Boolean(pendingChoice);
  const selectionReady = !managedPolicy && !opaquePolicy ? !catalogue.pending && !storingChoice
    : Boolean(chatCatalogue && !storingChoice && selection && (!opaquePolicy || (catalogue.opaque && !catalogueLoading)));
  const startTurn = (message, requestedSelection = selection) => {
    if (!selectionReady || (opaquePolicy && !validSelection(catalogue.entries, requestedSelection))) return false;
    const built = buildSendFrame(message, getSendContextRef.current);
    if (built.error) { setProblem('action_error'); return false; }
    if (opaquePolicy) {
      const forbidden = ['mode', 'masking', 'masking_mode', 'field_rules', 'detector_exclusions', 'exclusions'];
      if (built.frame.context && forbidden.some((key) => Object.hasOwn(built.frame.context, key))) {
        setProblem('action_error');
        return false;
      }
      built.frame.selection = publicChoice(requestedSelection);
    }
    if (!socket.send(built.frame)) return false;
    localTurnPending.current = true;
    setProblem(null);
    if (chat) markUsed(chat.id);
    setTurns((current) => [...current, {
      id: PENDING_ID, user_text: message, assistant_text: '', state: 'generating', sources: [],
      driver: activeEntry?.driver, model: activeEntry?.label || activeEntry?.model, effort: selection?.effort,
      provider: activeEntry?.provider, family: activeEntry?.family,
      selection: requestedSelection,
    }]);
    return true;
  };
  const canSendFromSlot = Boolean(chat && !isArchived && socket.connected && !running && selectionReady);
  // A slot may keep an old `send` around: read the latest availability, and close it right away after a send.
  const canSendRef = useRef(false);
  canSendRef.current = canSendFromSlot;
  const latestStartTurn = useRef(startTurn);
  latestStartTurn.current = startTurn;
  const sendFromSlot = (text) => {
    const message = typeof text === 'string' ? text : '';
    if (!canSendRef.current || !message.trim() || !sameChatId(shownChatId.current, chat?.id)) return false;
    const started = latestStartTurn.current(message);
    if (started) canSendRef.current = false;
    return started;
  };
  const answerExtra = renderAnswerExtra
    ? (args) => renderAnswerExtra({ ...args, send: sendFromSlot, canSend: canSendFromSlot })
    : undefined;
  const retry = (turn) => {
    const retrySelection = hideModelPicker && opaquePolicy
      ? validSelection(catalogue.entries, turn.selection) || hiddenOpaqueDefault : turn.selection;
    if (!canSendRef.current || !sameChatId(shownChatId.current, chat?.id)
      || (history.current.opaque && !issued(retrySelection))) return;
    if (latestStartTurn.current(turn.user_text, retrySelection)) setTurns((current) => current.filter((item) => item.id !== turn.id));
  };

  const noticeFor = () => {
    const texts = {
      session_ended: 'Chat.sessionEnded', access_lost: 'Chat.accessLost', rate_limited: 'Chat.rateLimited',
      load_error: 'Chat.loadError', action_error: 'Chat.actionError',
    };
    if (problem === 'quota_exceeded') {
      if (hideModelPicker) return { text: t('Chat.usageLimitWithoutChoice') };
      return { text: t('Chat.usageLimit', { model: activeEntry ? entryModelName(activeEntry) : '' }), action: { label: t('Chat.changeModel'), onClick: () => setPickerOpen(true) } };
    }
    if (problem === 'connection_lost') return { text: t('Chat.connectionLost'), action: { label: t('Chat.reconnect'), onClick: socket.reconnect } };
    if (problem === 'not_configured') return null;
    if (texts[problem]) return { text: t(texts[problem]), severity: 'warning' };
    return null;
  };

  const list = hideChatNavigation ? null : (
    <ChatList
      chats={chats.filter((item) => !emptyIds.has(item.id) || inUse(item))}
      archivedChats={archived.filter((item) => !emptyIds.has(item.id) || inUse(item))}
      activeId={chat?.id}
      hasMore={Boolean(nextChats)}
      onSelect={selectChat}
      onNew={createChat}
      onHide={!narrow ? toggleList : undefined} toggleRef={attachListToggle}
      onRename={(target, title) => updateChat(target, { title })}
      onArchive={(target) => updateChat(target, { archived: true })}
      onRestore={(target) => updateChat(target, { archived: false })}
      onDelete={deleteChat}
      onLoadMore={loadMoreChats}
    />
  );
  const showList = !hideChatNavigation && listVisible;
  const reconnecting = socket.status === 'connecting' && openedOnce;
  const sidePanelButton = chat && sidePanel && narrow ? <Button color="inherit" onClick={() => setSidePanelOpen(true)}>{sidePanelLabel || t('Chat.sidePanel')}</Button> : null;
  const reconnectingStatus = reconnecting ? <Chip role={hideChatNavigation ? 'status' : undefined} size="small" color="warning" variant="outlined" label={t('Chat.reconnecting')} /> : null;
  const emptyConversation = turns.length === 0 && !isArchived;
  let emptyContent = null;
  if (renderEmptyChat && chat && emptyConversation) {
    if (!sameChatId(chatHistory?.chatId, chat.id)) emptyContent = <></>;
    else if (chatHistory.loaded && !olderCursor && !summary) {
      emptyContent = renderEmptyChat({ chat, send: sendFromSlot, canSend: canSendFromSlot });
    }
  }
  const centerEmptyChat = emptyConversation && (emptyContent == null || emptyContent === false);

  const notConfigured = status === 'not_configured' || problem === 'not_configured';
  const unavailable = status === 'unavailable' || problem === 'unavailable';
  const unavailableText = typeof unavailableReasonText === 'function' ? unavailableReasonText(unavailableReason) : unavailableReasonText?.[unavailableReason];
  if (status === 'loading') return <Box sx={sx} aria-busy="true" />;
  if (status === 'error') return <Box sx={sx}><Alert severity="error">{t('Chat.loadError')}</Alert></Box>;
  if (notConfigured) {
    return (
      <Stack alignItems="center" justifyContent="center" spacing={1} sx={{ minHeight: 320, p: 3, textAlign: 'center', ...sx }}>
        <Typography variant="h6">{t('Chat.unavailable')}</Typography>
        <Typography color="text.secondary">{t('Chat.noModel')}</Typography>
      </Stack>
    );
  }
  if (unavailable) {
    return (
      <Stack alignItems="center" justifyContent="center" spacing={1} sx={{ minHeight: 320, p: 3, textAlign: 'center', ...sx }}>
        <Typography color="text.secondary">{unavailableText || t('Chat.notAvailableHere')}</Typography>
      </Stack>
    );
  }

  // The host's callback is called once; the header row shows only when it returned something.
  const headerAction = renderHeaderAction?.({ chat });
  const hasHeaderAction = headerAction !== undefined && headerAction !== null && headerAction !== false && headerAction !== '';

  return (
    <Box ref={rootRef} sx={{ display: 'grid', gridTemplateColumns: narrow ? 'minmax(0, 1fr)' : `${showList ? 'minmax(240px, 320px) ' : ''}minmax(0, 1fr)${chat && (sidePanel || sourcesTurn) ? ' minmax(240px, 320px)' : ''}`, height: '100%', minHeight: 480, border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden', bgcolor: 'background.paper', ...sx }}>
      {!narrow && showList ? <Box sx={{ borderRight: 1, borderColor: 'divider', minHeight: 0 }}>{list}</Box> : null}
      <Stack sx={{ minWidth: 0, minHeight: 0 }}>
        {!hideChatNavigation ? <Stack direction="row" alignItems="center" sx={HEADER_SX}>
          {narrow || !listVisible ? <IconButton ref={attachListToggle} aria-label={t('Chat.chats')} title={t('Chat.chats')} sx={CHAT_WORKSPACE_HEADER_BUTTON_SX} onClick={narrow ? () => setListOpen(true) : toggleList}><MenuIcon /></IconButton> : null}
          <Typography component="h2" noWrap title={chat ? (chat.title || t('Chat.untitled')) : undefined} sx={[HEADER_TITLE_SX, narrow || !listVisible ? null : { ml: 1.5 }]}>{chat ? (chat.title || t('Chat.untitled')) : ''}</Typography>
          {reconnectingStatus}
          {sidePanelButton}
          {narrow || !listVisible ? <IconButton aria-label={t('Chat.newChat')} title={t('Chat.newChat')} sx={CHAT_WORKSPACE_HEADER_BUTTON_SX} onClick={createChat}><AddIcon /></IconButton> : null}
          {headerAction}
        </Stack> : (reconnectingStatus || sidePanelButton || hasHeaderAction) && <Stack direction="row" alignItems="center" sx={HEADER_SX}>
          <Box sx={{ flex: 1, minWidth: 0 }}>{reconnectingStatus}</Box>
          {sidePanelButton}
          {headerAction}
        </Stack>}
        {chat ? (
          <Stack sx={{ minHeight: 0, minWidth: 0, flex: 1, justifyContent: centerEmptyChat ? 'center' : undefined }}>
            <ChatThread sx={centerEmptyChat ? { flex: '0 1 auto', contain: 'layout' } : undefined} emptyContent={emptyContent} turns={turns} chat={chat} renderAnswerExtra={answerExtra} renderTurnError={renderTurnError} tool={tool} notice={noticeFor()} hasOlder={Boolean(olderCursor)} olderBusy={olderBusy} onLoadOlder={loadOlder} onRetry={retry} onAskInNewChat={hideChatNavigation ? undefined : askInNewChat} readOnly={isArchived} summary={summary} onNavigate={onNavigate} onSources={setSourcesTurn} />
            {isArchived ? <Stack direction="row" alignItems="center" gap={1} sx={{ p: 2 }}><Chip size="small" label={t('Chat.archived')} /><Button size="small" onClick={() => updateChat(chat, { archived: false })}>{t('Chat.restore')}</Button></Stack> : null}
            {renderComposerExtra ? <Box key={chat.id}>{renderComposerExtra({ chat })}</Box> : null}
            {!isArchived ? <ChatComposer key={`composer-${chat.id}`} permissions={!hideChatPermissions && chat.id !== PENDING_ID ? <ChatGroupGrants key={String(chat.id)} chatId={chat.id} api={api} settingsLabel={settingsLabel} readOnly={chatPermissionsReadOnly} {...permissionsRequest} onSupportChange={(supported) => reportGrantsSupport(chat.id, supported)} renderExtra={renderSettingsExtra ? ({ close }) => renderSettingsExtra({ chat, close }) : undefined} /> : null} hasPermissions={grantsOffered.chatId === chat.id && grantsOffered.supported} onComposeStart={composeStart} context={renderComposerContext?.({ chat })}
              placeholder={composerPlaceholder} ariaLabel={composerAriaLabel}
              dictation={dictationStatus ? { ...dictationStatus, chatId: chat.id, ready: chat.id !== PENDING_ID, appName, transcribe: (blob, options) => api.transcribeDictation(chat.id, blob, options) } : undefined}
              notice={longChat && !dismissedComposerNotices.has(`${chat.id}:long-chat`) ? {
                id: 'long-chat', text: t('Chat.longChatShort'), action: hideChatNavigation ? undefined : t('Chat.newChat'), onAction: createChat,
                onDismiss: () => setDismissedComposerNotices((current) => new Set(current).add(`${chat.id}:long-chat`)),
              } : null}
              draftRequest={draftRequest?.chatId === chat.id ? draftRequest : null} onDraftRequestApplied={onDraftRequestApplied} onSend={(text) => startTurn(text)} onStop={() => socket.send({ type: 'stop' })} running={running} archived={isArchived} connected={socket.connected && Boolean(selectionReady || running)} inputRef={composerInputRef}
              actions={hideModelPicker ? null : <ModelPicker entries={opaquePolicy && !chatCatalogue ? [] : catalogue.entries} selection={selection} managed={managedPolicy || opaquePolicy} disabled={isArchived || running || (catalogueLoading && !chatCatalogue)} open={pickerOpen} onOpenChange={setPickerOpen} onChange={(next) => updateChat(chat, { selection: next })} balance={tokenBalance} />} /> : null}
          </Stack>
        ) : hideChatNavigation ? null : (
          <Stack alignItems="center" justifyContent="center" spacing={2} sx={{ flex: 1, p: 3 }}>
            <Typography color="text.secondary" align="center">{t('Chat.selectChat')}</Typography>
            <Button variant="contained" onClick={createChat}>{t('Chat.newChat')}</Button>
          </Stack>
        )}
      </Stack>
      {chat && !narrow && (sourcesTurn || sidePanel) ? <Box key={chat.id} sx={CHAT_WORKSPACE_SIDE_PANEL_SX}>{sourcesTurn ? <ChatSourcesPanel turn={sourcesTurn} onClose={() => setSourcesTurn(null)} /> : sidePanel(chat)}</Box> : null}
      {narrow ? <Drawer anchor="bottom" open={Boolean(sourcesTurn)} onClose={() => setSourcesTurn(null)}>{sourcesTurn ? <ChatSourcesPanel turn={sourcesTurn} onClose={() => setSourcesTurn(null)} /> : null}</Drawer> : null}
      {narrow && chat && sidePanel ? <Drawer anchor="right" open={sidePanelOpen} onClose={() => setSidePanelOpen(false)} slotProps={{ paper: { 'aria-label': sidePanelLabel || t('Chat.sidePanel') } }}><Box key={chat.id}>{sidePanel(chat)}</Box></Drawer> : null}
      {narrow && !hideChatNavigation ? <Drawer open={listOpen} onClose={() => setListOpen(false)} slotProps={{ paper: { sx: { width: 'min(320px, 86vw)' } } }}>{list}</Drawer> : null}
    </Box>
  );
}

export default ChatWorkspace;
