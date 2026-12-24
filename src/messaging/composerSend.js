import { compressImageForUpload } from './composerImageCompression';
import { composerDraftEpoch, readComposerDraft, updateComposerDraft } from './composerDrafts';
import { extractApiErrorMessage } from './MessagingProvider';

export function newRequestId() {
  return globalThis.crypto?.randomUUID?.() || `message-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Sends the draft of one chat. All state goes to the draft of that chat, not to a
 * component: a send that fails after the person changed the chat shows nothing in the
 * other chat and is waiting, with the way to try again, in its own.
 *
 * A request id of a failed send is reused while text, answer target and files are what
 * they were, so a second try never makes a second message.
 *
 * When the drafts are emptied meanwhile (another person signed in), the send is nobody's
 * business any more: it writes nothing to the drafts and reports nothing (no progress, no
 * `onSent`, no error).
 */
export async function sendComposerDraft({ conversationId, sendMessage, sendAttachments, onSent }) {
  const draft = readComposerDraft(conversationId);
  const body = draft.body.trim();
  const files = draft.files;
  if (draft.sending || (!body && !files.length)) return false;

  const replyId = draft.replyTarget?.id;
  const same = draft.failed && draft.failed.body === body && draft.failed.replyId === replyId && draft.failed.fileCount === files.length;
  const requestId = same ? draft.failed.requestId : newRequestId();
  const retry = Boolean(same);
  const epoch = composerDraftEpoch();
  const stale = () => composerDraftEpoch() !== epoch;
  const write = (patch) => { if (!stale()) updateComposerDraft(conversationId, patch); };
  write({ sending: true, error: null });
  try {
    if (files.length) {
      const formData = new FormData();
      const uploadFiles = await Promise.all(files.map(compressImageForUpload));
      uploadFiles.forEach((file) => formData.append('files[]', file));
      if (body) formData.append('body', body);
      if (replyId) formData.append('reply_to', String(replyId));
      formData.append('client_request_id', requestId);
      write({ uploadProgress: 0 });
      const onUploadProgress = (event) => write({ uploadProgress: event.total ? Math.round((event.loaded / event.total) * 100) : null });
      await sendAttachments(conversationId, formData, {
        clientRequestId: requestId,
        retry,
        onUploadProgress,
        optimisticMessage: { body: body || undefined, reply_to: replyId, attachments: files.map((file, index) => ({ id: `local-${requestId}-${index}`, filename: file.name, content_type: file.type })) },
      });
    } else {
      await sendMessage(conversationId, { kind: 'chat', body, reply_to: replyId || undefined, client_request_id: requestId }, { clientRequestId: requestId, retry });
    }
    if (stale()) return true;
    write({ body: '', files: [], replyTarget: null, failed: null, error: null, sending: false, uploadProgress: null });
    onSent?.();
    return true;
  } catch (error) {
    write({
      sending: false,
      uploadProgress: null,
      error: { kind: files.length ? 'upload' : 'send', message: extractApiErrorMessage(error) },
      failed: { requestId, body, replyId, fileCount: files.length },
    });
    return false;
  }
}
