// Field-wise merging of cache entries. Live frames never carry the REST-only fields of
// the viewer (`reactions[].reacted`, `poll.voted_option_ids`); a frame must not wipe them.
// Conversations: a frame says `archived` true or false, a list row says `archived_at`;
// both are kept in line so a chat that was brought back is not still hidden.

function idOf(item) { return item?.id ?? item?.conversation_id ?? item?.message_id ?? item?.poll_id; }

/** Merges one incoming message over the cached one and keeps what only REST knows. */
export function mergeMessageFields(previous, incoming) {
  if (!previous) return incoming;
  const merged = { ...previous, ...incoming };
  if (Array.isArray(incoming.reactions) && Array.isArray(previous.reactions)) {
    const before = new Map(previous.reactions.map((reaction) => [reaction.emoji, reaction.reacted]));
    merged.reactions = incoming.reactions.map((reaction) => (reaction.reacted === undefined && before.has(reaction.emoji) ? { ...reaction, reacted: before.get(reaction.emoji) } : reaction));
  }
  if (incoming.poll && previous.poll && incoming.poll.voted_option_ids === undefined && previous.poll.voted_option_ids !== undefined) {
    merged.poll = { ...incoming.poll, voted_option_ids: previous.poll.voted_option_ids };
  }
  return merged;
}

/**
 * A message of a loaded page against the cache entry. `snapshot` is the entry as it was when
 * the page was requested: an entry unchanged since then takes the page data; a changed one
 * arrived while the request was in flight (a frame, an own action) and keeps its newer data,
 * with the fields only the page knows (`reacted`, `voted_option_ids`, `thread_last_read_at`).
 */
export function mergePageMessage(current, page, snapshot) {
  if (!current) return page;
  return current === snapshot ? mergeMessageFields(current, page) : mergeMessageFields(page, current);
}

export function mergeMessageById(slice, item) {
  const id = idOf(item);
  return id == null ? slice : { ...slice, [id]: mergeMessageFields(slice[id], item) };
}

/** The archive state of a conversation as the two fields that carry it. */
export function archivedPatch(archived, source = {}) {
  const flag = Boolean(archived);
  return { archived: flag, archived_at: flag ? (source.archived_at || new Date().toISOString()) : null };
}

/** A conversation object with `archived` derived from `archived_at` where only that came. */
export function normalizeConversation(item) {
  if (item && 'archived_at' in item && !('archived' in item)) return { ...item, archived: Boolean(item.archived_at) };
  return item;
}

export function mergeConversationById(slice, item) {
  const id = idOf(item);
  return id == null ? slice : { ...slice, [id]: { ...slice[id], ...normalizeConversation(item) } };
}
