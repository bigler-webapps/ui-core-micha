// Pure helpers for the course of a chat: ordering, day headings, runs of one
// sender and the "new from here" mark. No React, no requests.

export const WINDOW_PAGE_SIZE = 50;

export function isWindowPage(response) {
  return Boolean(response) && typeof response === 'object' && ('has_older' in response || 'has_newer' in response);
}

export function compareMessages(left, right) {
  const delta = new Date(left.created_at || 0) - new Date(right.created_at || 0);
  if (delta) return delta;
  return String(left.id).localeCompare(String(right.id));
}

export function senderIdOf(message) {
  return message?.sender?.id ?? message?.sender_id ?? null;
}

export function isOwnMessage(message, userId) {
  return userId != null && senderIdOf(message) != null && String(senderIdOf(message)) === String(userId);
}

/**
 * Whether a message (or quote) is of a deleted account: the server marks it, and in the private chat of a deleted
 * account every message of the other side is one, also a copy loaded before the deletion. An unknown sender is not.
 */
export function isDeletedSender(message, conversation, userId) {
  if (message?.sender_deleted === true) return true;
  return conversation?.kind === 'direct' && conversation.other_user_deleted === true
    && userId != null && senderIdOf(message) != null && !isOwnMessage(message, userId);
}

export function dayKeyOf(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'unknown';
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

/** 0 = today, 1 = yesterday, anything else = null (the caller prints the date). */
export function dayOffset(value, now = new Date()) {
  const date = new Date(value);
  const startOf = (input) => new Date(input.getFullYear(), input.getMonth(), input.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(date)) / 86400000);
  return days === 0 || days === 1 ? days : null;
}

/**
 * Turns an ordered list of messages into render items: day headings (also above
 * the first day), the "new" mark, and messages that know whether they open a run
 * of one sender (the name is printed once per run).
 */
export function buildTimelineItems(messages, { userId = null, conversationKind = null, firstUnreadId = null } = {}) {
  const items = [];
  let previous = null;
  let previousDay = null;
  messages.forEach((message) => {
    const day = dayKeyOf(message.created_at);
    if (day !== previousDay) items.push({ type: 'day', key: `day:${day}`, date: message.created_at });
    const isMarked = firstUnreadId != null && String(message.id) === String(firstUnreadId);
    if (isMarked) items.push({ type: 'new', key: 'new-marker' });
    const own = isOwnMessage(message, userId);
    const standsOut = message.kind === 'announcement';
    const sameRun = previous && !isMarked && day === previousDay && !standsOut && previous.kind !== 'announcement'
      && senderIdOf(previous) != null && String(senderIdOf(previous)) === String(senderIdOf(message));
    items.push({
      type: 'message',
      key: `message:${message.id}`,
      message,
      own,
      runStart: !sameRun,
      showName: !sameRun && !own && conversationKind !== 'direct',
    });
    previous = message;
    previousDay = day;
  });
  return items;
}

/**
 * The loaded window plus what the live cache knows. Every page the window loads is also
 * merged into the provider's cache (see `mergePageMessage`), so the cache entry of a window
 * message is the one place the actions and the live frames work on: it is shown as it is
 * (the same object on every render while it does not change). The window's own copy only
 * stands in where the cache has none. Live messages are placed only directly after a window
 * that reaches the end of the chat: never after a window that still has newer messages (no gap).
 */
export function overlayWindowMessages({ byId, hasNewer }, cacheMessages, conversationId) {
  const list = [];
  const requestIds = new Set();
  let newest = 0;
  let pendingOwn = 0;
  Object.values(byId).forEach((windowMessage) => {
    list.push(cacheMessages[windowMessage.id] ?? windowMessage);
    newest = Math.max(newest, new Date(windowMessage.created_at || 0).getTime());
    if (windowMessage.client_request_id) requestIds.add(windowMessage.client_request_id);
  });
  const hasWindow = list.length > 0;
  Object.values(cacheMessages).forEach((message) => {
    if (String(message.conversation_id) !== String(conversationId) || byId[message.id]) return;
    const own = message.status === 'pending' || message.status === 'error';
    if (message.status === 'pending') pendingOwn += 1;
    if (hasNewer) return;
    if (message.client_request_id && requestIds.has(message.client_request_id)) return;
    if (!own && hasWindow && new Date(message.created_at || 0).getTime() < newest) return;
    list.push(message);
  });
  list.sort(compareMessages);
  return { messages: list, pendingOwn };
}

/** The text a screen reader or a quote shows for a message. */
export function messageText(message, attachmentWord = '') {
  if (!message || message.deleted_at) return '';
  const text = message.kind === 'poll' ? (message.poll?.question || message.body) : (message.body || message.title);
  if (text) return text;
  return message.attachments?.length ? attachmentWord : '';
}
