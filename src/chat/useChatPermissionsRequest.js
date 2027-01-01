import { useEffect, useRef } from 'react';

/**
 * The host's request to open the chat permissions (`{ id, chatId }`), answered once per `id` with `{ id, opened }`.
 * The memory lives here, in the workspace, because the window is mounted per chat. A request for the shown chat is handed
 * to the window as `openRequest`; one for the chat that `activeChatId` names but that is not shown yet waits for it; every
 * other request, and every request where there is no window, is answered `opened: false`.
 */
export function useChatPermissionsRequest({ request, onHandled, shownChatId, activeChatId, unloadableIds, hasWindow, neverHasWindow }) {
  const answeredIds = useRef(new Set());
  const waiting = useRef(null); // `{ id, shown }`: a request that has no answer yet
  const callback = useRef(onHandled);
  callback.current = onHandled;

  const isShown = request != null && activeChatId !== null && shownChatId != null
    && String(shownChatId) === String(request.chatId);

  const answer = (id, opened) => {
    answeredIds.current.add(id);
    if (waiting.current?.id === id) waiting.current = null;
    callback.current?.({ id, opened });
  };

  // No dependencies: whether a chat can still be loaded is held in a ref. Each id is answered once.
  useEffect(() => {
    // A waiting request that the host replaced or withdrew is answered as not opened.
    if (waiting.current && waiting.current.id !== request?.id) answer(waiting.current.id, false);
    if (request == null || answeredIds.current.has(request.id)) return;
    if (isShown) {
      if (hasWindow) waiting.current = { id: request.id, shown: true };
      else answer(request.id, false);
      return;
    }
    const awaited = !neverHasWindow && !waiting.current?.shown && activeChatId != null
      && String(activeChatId) === String(request.chatId) && !unloadableIds.current.has(String(activeChatId));
    if (awaited) waiting.current = { id: request.id, shown: false };
    else answer(request.id, false);
  });

  return {
    openRequest: isShown && hasWindow && !answeredIds.current.has(request.id) ? { id: request.id } : undefined,
    onOpenRequestHandled: ({ id, opened }) => answer(id, opened),
  };
}
