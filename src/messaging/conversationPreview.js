// The words of a list row: the name of a chat and its last message in one line.
import { dayOffset, isOwnMessage } from './messageTimeline';

/**
 * Name of a chat. The private chat of a deleted account says so, whatever else is known. Else `resolveManagedLabel`
 * of the app wins; then the name the server gives (`other_user.display_name`, the title); `resolveDirectUserName` is
 * the fallback where the server gives no name.
 */
export function conversationTitle(conversation, t, { resolveManagedLabel, resolveDirectUserName } = {}) {
  if (conversation.kind === 'direct' && conversation.other_user_deleted === true) {
    return t('MessagingThread.DELETED_ACCOUNT');
  }
  // Not gated on kind: a host resolver already returns null to mean "no label for this
  // chat", so the decision stays with the host.
  if (resolveManagedLabel) {
    const label = resolveManagedLabel(conversation);
    if (label) return label;
  }
  const direct = conversation.kind === 'direct';
  const serverName = conversation.other_user?.display_name || conversation.other_user?.username;
  if (direct && serverName) return serverName;
  const otherUserId = conversation.other_user_id ?? conversation.other_user?.id;
  if (direct && otherUserId != null && resolveDirectUserName) {
    const name = resolveDirectUserName(otherUserId);
    if (name) return name;
  }
  return conversation.title || serverName || t('MessagingList.UNTITLED');
}

function firstNameOf(sender) {
  const name = sender?.display_name || sender?.username || '';
  return name.trim().split(/\s+/)[0] || '';
}

/** The last message in words, on one line: "Du: ...", "Anna: ...", "Ankündigung: ...". */
export function lastMessagePreview(conversation, t, currentUserId = null) {
  const last = conversation.last_message;
  if (!last) return t('MessagingList.NO_MESSAGES');
  if (last.deleted || last.deleted_at) return t('MessagingList.PREVIEW_DELETED');
  const excerpt = (last.excerpt || '').trim();
  if (!excerpt && !last.kind) return t('MessagingList.NO_MESSAGES');
  if (last.kind === 'announcement') return t('MessagingList.PREVIEW_ANNOUNCEMENT', { text: excerpt });
  if (last.kind === 'poll') return t('MessagingList.PREVIEW_POLL', { text: excerpt });
  const text = excerpt || t('MessagingList.PREVIEW_FILE');
  if (isOwnMessage(last, currentUserId)) return t('MessagingList.PREVIEW_SELF', { text });
  if (conversation.kind !== 'direct') {
    const name = last.sender_deleted === true ? t('MessagingThread.DELETED_ACCOUNT') : firstNameOf(last.sender);
    if (name) return t('MessagingList.PREVIEW_NAMED', { name, text });
  }
  return text;
}

/** Clock time today, "Gestern" for yesterday, else the date. */
export function rowTime(value, t, locale) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const offset = dayOffset(date);
  if (offset === 0) return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  if (offset === 1) return t('MessagingThread.YESTERDAY');
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'numeric', ...(sameYear ? {} : { year: '2-digit' }) });
}
