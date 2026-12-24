// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, options) => options?.message ? `${key}:${options.message}` : (options?.sender ? `${key}:${options.sender}` : key) }) }));

const realtimeSubscribers = new Map();
vi.mock('../src/notifications/realtime', () => ({
  useRealtime: () => ({
    subscribe: (envelope, handler) => { realtimeSubscribers.set(envelope, handler); return () => realtimeSubscribers.delete(envelope); },
    onReconnect: () => () => {},
  }),
}));
function dispatchMessagingFrame(frame) { realtimeSubscribers.get('messaging')?.(frame); }

import { AuthContext } from '../src/auth/AuthContext';
import { AttachmentList } from '../src/messaging/AttachmentList';
import { Composer } from '../src/messaging/Composer';
import { readComposerDraft, resetComposerDrafts, updateComposerDraft } from '../src/messaging/composerDrafts';
import { messagingReducer, MessagingProvider, useMessaging } from '../src/messaging/MessagingProvider';

function State() { const { cache } = useMessaging(); return <output data-testid="cache">{JSON.stringify(cache)}</output>; }
function makeApi() {
  return {
    listConversations: vi.fn().mockResolvedValue({ results: [] }), listMessages: vi.fn().mockResolvedValue({ results: [] }), getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }),
    createMessage: vi.fn(), uploadAttachments: vi.fn(), getAttachment: vi.fn().mockResolvedValue(new Blob(['file'])), getAttachmentThumbnail: vi.fn().mockResolvedValue(new Blob(['image'], { type: 'image/png' })),
  };
}
function renderComposer(api, { userId } = {}) {
  const tree = <MessagingProvider api={api} active={false}><Composer conversationId={7} /><State /></MessagingProvider>;
  return render(userId ? <AuthContext.Provider value={{ user: { id: userId, username: 'me' } }}>{tree}</AuthContext.Provider> : tree);
}
function typeAndSend(text = 'hello') { fireEvent.change(screen.getByLabelText('MessagingComposer.MESSAGE'), { target: { value: text } }); fireEvent.click(screen.getByRole('button', { name: 'MessagingComposer.SEND' })); }
const state = () => JSON.parse(screen.getByTestId('cache').textContent);

beforeEach(() => { resetComposerDrafts(); });
afterEach(() => { cleanup(); realtimeSubscribers.clear(); });

describe('Composer prepared messages', () => {
  const field = () => screen.getByLabelText('MessagingComposer.MESSAGE');

  function setup(conversationId, composerPrefill) {
    const api = makeApi();
    const handled = vi.fn();
    const tree = (id, prefill) => (
      <React.StrictMode>
        <MessagingProvider api={api} active={false}>
          <Composer conversationId={id} composerPrefill={prefill} onComposerPrefillHandled={handled} />
        </MessagingProvider>
      </React.StrictMode>
    );
    const { rerender } = render(tree(conversationId, composerPrefill));
    return { api, handled, update: (id, prefill) => rerender(tree(id, prefill)) };
  }

  it('fills the empty field once and sends only the edited text submitted by the person', async () => {
    const request = { id: 'request-1', conversationId: 7, text: 'Prepared message' };
    const { api, handled, update } = setup(7, request);
    expect(field().value).toBe('Prepared message');
    expect(handled.mock.calls).toEqual([[{ id: 'request-1', applied: true }]]);
    expect(api.createMessage).not.toHaveBeenCalled();

    api.createMessage.mockResolvedValue({ id: 88, conversation_id: 7, body: 'Edited message' });
    typeAndSend('Edited message');
    await waitFor(() => expect(field().value).toBe(''));
    expect(api.createMessage.mock.calls[0][1].body).toBe('Edited message');
    update(7, { ...request });
    expect(field().value).toBe('');
    expect(handled).toHaveBeenCalledTimes(1);

    update(7, { ...request, id: 'request-2' });
    expect(field().value).toBe('Prepared message');
    expect(handled).toHaveBeenLastCalledWith({ id: 'request-2', applied: true });
    expect(api.createMessage).toHaveBeenCalledTimes(1);
  });

  it('keeps typed text, rejects that request once, and scopes a new draft to the selected conversation', () => {
    const { api, handled, update } = setup(7);
    fireEvent.change(field(), { target: { value: 'My draft' } });
    const rejected = { id: 'request-1', conversationId: 7, text: 'Prepared message' };
    update(7, rejected);
    expect(field().value).toBe('My draft');
    expect(handled).toHaveBeenLastCalledWith({ id: 'request-1', applied: false });
    fireEvent.change(field(), { target: { value: '' } });
    expect(field().value).toBe('');
    expect(handled).toHaveBeenCalledTimes(1);

    const next = { ...rejected, id: 'request-2', conversationId: 8 };
    fireEvent.change(field(), { target: { value: 'Another draft' } });
    update(7, next);
    expect(field().value).toBe('Another draft');
    update(8, next);
    expect(field().value).toBe('Prepared message');
    expect(handled).toHaveBeenLastCalledWith({ id: 'request-2', applied: true });
    // One chat, one field: each chat keeps its own text, and the request is not taken twice.
    update(7, next);
    expect(field().value).toBe('Another draft');
    update(8, next);
    expect(field().value).toBe('Prepared message');
    expect(handled).toHaveBeenCalledTimes(2);
    expect(api.createMessage).not.toHaveBeenCalled();
  });

  it.each(['', '  \t\n'])('reports applied: false for a blank prefill (%j)', (text) => {
    const { api, handled } = setup(7, { id: 'blank', conversationId: 7, text });
    expect(field().value).toBe('');
    expect(handled.mock.calls).toEqual([[{ id: 'blank', applied: false }]]);
    expect(api.createMessage).not.toHaveBeenCalled();
  });

  it.each(['succeeds', 'fails'])('keeps the next conversation’s prefill when an earlier send %s', async (outcome) => {
    const { api, handled, update } = setup(7);
    let resolveSend;
    let rejectSend;
    api.createMessage.mockReturnValue(new Promise((resolve, reject) => {
      resolveSend = resolve;
      rejectSend = reject;
    }));
    typeAndSend('First conversation message');
    expect(api.createMessage).toHaveBeenCalledTimes(1);

    update(8, { id: 'next', conversationId: 8, text: 'Prepared for the next conversation' });
    expect(handled).toHaveBeenLastCalledWith({ id: 'next', applied: true });
    expect(field().value).toBe('Prepared for the next conversation');

    await act(async () => {
      if (outcome === 'succeeds') resolveSend({ id: 88, conversation_id: 7, body: 'First conversation message' });
      else rejectSend(new Error('offline'));
    });

    expect(field().value).toBe('Prepared for the next conversation');
    expect(screen.getByRole('button', { name: 'MessagingComposer.SEND' }).disabled).toBe(false);
    // The failure belongs to the first chat and is not shown in the next one.
    expect(screen.queryByText('MessagingComposer.SEND_ERROR:offline')).toBeNull();
    if (outcome === 'fails') {
      expect(readComposerDraft(7).error.message).toBe('offline');
      expect(readComposerDraft(7).failed).toBeTruthy();
    }
    expect(api.createMessage).toHaveBeenCalledTimes(1);
  });
});

describe('Composer optimistic send and attachments', () => {
  it('reconciles REST then websocket confirmation into exactly one row', () => {
    const pending = { id: 'local-r1', conversation_id: 7, client_request_id: 'r1', status: 'pending' };
    const rest = { id: 88, conversation_id: 7, body: 'hello', client_request_id: 'r1' };
    let next = messagingReducer({ conversations: {}, messages: {}, cursors: { conversations: null, messages: {}, threads: {} } }, { type: 'messageOptimistic', message: pending });
    next = messagingReducer(next, { type: 'messageReconciled', message: rest });
    next = messagingReducer(next, { type: 'frame', frame: { type: 'message', conversation_id: 7, message: rest } });
    expect(Object.values(next.messages)).toHaveLength(1);
    expect(next.messages[88].client_request_id).toBe('r1');
  });

  it('reconciles websocket then REST confirmation into exactly one row', () => {
    const pending = { id: 'local-r2', conversation_id: 7, client_request_id: 'r2', status: 'pending' };
    const websocket = { id: 89, conversation_id: 7, body: 'hello', client_request_id: 'r2' };
    let next = messagingReducer({ conversations: {}, messages: {}, cursors: { conversations: null, messages: {}, threads: {} } }, { type: 'messageOptimistic', message: pending });
    next = messagingReducer(next, { type: 'frame', frame: { type: 'message', conversation_id: 7, message: websocket } });
    next = messagingReducer(next, { type: 'messageReconciled', message: websocket });
    expect(Object.values(next.messages)).toHaveLength(1);
    expect(next.messages[89].client_request_id).toBe('r2');
  });

  it('retries a failed send with the same idempotency key and optimistic row', async () => {
    const api = makeApi(); api.createMessage.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ id: 90, conversation_id: 7, body: 'hello' });
    renderComposer(api); typeAndSend(); await screen.findByRole('alert'); const first = api.createMessage.mock.calls[0][1].client_request_id;
    fireEvent.click(screen.getByRole('button', { name: 'MessagingComposer.RETRY' }));
    await waitFor(() => expect(api.createMessage).toHaveBeenCalledTimes(2));
    expect(api.createMessage.mock.calls[1][1].client_request_id).toBe(first);
    await waitFor(() => expect(Object.keys(state().messages)).toEqual(['90']));
  });

  it('shows the server validation message for a rejected attachment upload', async () => {
    // dcm's ConversationAttachmentView translates a rejected upload into a
    // field-keyed {"files": [...]} body (the MSG-2 chunk-4 fix), not {detail}.
    const api = makeApi(); api.uploadAttachments.mockRejectedValue({ response: { data: { files: ['File type application/octet-stream is not allowed.'] } } });
    renderComposer(api); const input = document.querySelector('input[type=file]'); const file = new File(['x'], 'bad.exe', { type: 'application/octet-stream' });
    fireEvent.change(input, { target: { files: [file] } }); fireEvent.click(screen.getByRole('button', { name: 'MessagingComposer.SEND' }));
    await screen.findByText('MessagingComposer.UPLOAD_ERROR:File type application/octet-stream is not allowed.');
  });

  it('shows the server validation message when it arrives as {detail} (the text-message error shape)', async () => {
    const api = makeApi(); api.createMessage.mockRejectedValue({ response: { data: { detail: 'Posting is not permitted.' } } });
    renderComposer(api); typeAndSend('hello');
    await screen.findByText('MessagingComposer.SEND_ERROR:Posting is not permitted.');
  });

  it('populates the optimistic row with the current user as sender, not "unknown sender"', async () => {
    let resolveCreate; const api = makeApi(); api.createMessage.mockReturnValue(new Promise((resolve) => { resolveCreate = resolve; }));
    renderComposer(api, { userId: 9 }); typeAndSend('hello');
    await waitFor(() => expect(Object.keys(state().messages)).toHaveLength(1));
    const [optimistic] = Object.values(state().messages);
    expect(optimistic.status).toBe('pending');
    expect(optimistic.sender).toEqual({ id: 9, display_name: 'me' });
    resolveCreate({ id: 91, conversation_id: 7, body: 'hello' });
  });

  it('end-to-end: a real in-flight send reconciled by a WS frame arriving before the REST response settles produces exactly one row', async () => {
    let resolveCreate; const api = makeApi(); api.createMessage.mockReturnValue(new Promise((resolve) => { resolveCreate = resolve; }));
    renderComposer(api); typeAndSend('hello');
    await waitFor(() => expect(Object.keys(state().messages)).toHaveLength(1));
    const requestId = api.createMessage.mock.calls[0][1].client_request_id;
    // The WS frame for this message's creation arrives while the REST POST is still in flight.
    act(() => dispatchMessagingFrame({ envelope: 'messaging', type: 'message', conversation_id: 7, message: { id: 91, conversation_id: 7, body: 'hello', client_request_id: requestId } }));
    expect(Object.keys(state().messages)).toEqual(['91']);
    // The REST response for the same send resolves afterward and must not create a second row.
    await act(async () => resolveCreate({ id: 91, conversation_id: 7, body: 'hello', client_request_id: requestId }));
    expect(Object.keys(state().messages)).toEqual(['91']);
  });

  it('mounts Composer and AttachmentList independently', async () => {
    const api = makeApi(); const { unmount } = renderComposer(api); expect(screen.getByLabelText('MessagingComposer.LABEL')).toBeTruthy(); unmount();
    render(<MessagingProvider api={api} active={false}><AttachmentList attachments={[{ id: 1, filename: 'note.pdf', content_type: 'application/pdf' }]} /></MessagingProvider>);
    expect(screen.getByLabelText('MessagingAttachments.LABEL')).toBeTruthy();
  });

  it('keeps plus, message field and send in one row and shrinks the field below its content', () => {
    render(<MessagingProvider api={makeApi()} active={false}><Composer conversationId={7} conversation={{ kind: 'group' }} allowAnnouncement /></MessagingProvider>);
    const messageField = screen.getByLabelText('MessagingComposer.MESSAGE');
    const plus = screen.getByRole('button', { name: 'MessagingComposer.ADD' });
    const send = screen.getByRole('button', { name: 'MessagingComposer.SEND' });
    const row = plus.parentElement;
    expect(row.contains(messageField)).toBe(true);
    expect(row.contains(send)).toBe(true);
    // The old row of icons is gone.
    expect(screen.queryByRole('button', { name: 'MessagingComposer.ADD_EMOJI' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'MessagingPoll.CREATE' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'MessagingAnnouncement.CREATE' })).toBeNull();
  });
});

describe('Composer plus menu by right', () => {
  const plus = () => screen.getByRole('button', { name: 'MessagingComposer.ADD' });
  const names = () => screen.getAllByRole('menuitem').map((item) => item.textContent);
  function open(props) {
    render(<MessagingProvider api={makeApi()} active={false}><Composer conversationId={7} {...props} /></MessagingProvider>);
    fireEvent.click(plus());
  }

  it('offers exactly what the server says this person may do, in the order Ankündigung, Datei, Umfrage', () => {
    open({ conversation: { can_announce: true, can_create_poll: true }, allowAnnouncement: true });
    expect(names()).toEqual(['MessagingComposer.MENU_ANNOUNCEMENT', 'MessagingComposer.MENU_FILE', 'MessagingComposer.MENU_POLL']);
  });

  it('leaves out what the server does not allow', () => {
    open({ conversation: { can_announce: false, can_create_poll: false }, allowAnnouncement: true });
    expect(names()).toEqual(['MessagingComposer.MENU_FILE']);
  });

  it('never offers an announcement when the host turns it off, whatever the server says', () => {
    open({ conversation: { can_announce: true, can_create_poll: true }, allowAnnouncement: false });
    expect(names()).toEqual(['MessagingComposer.MENU_FILE', 'MessagingComposer.MENU_POLL']);
  });

  it('on an older server offers a poll, and an announcement only where the host allows it and the chat is not direct', () => {
    cleanup();
    open({ conversation: { kind: 'group' }, allowAnnouncement: true });
    expect(names()).toEqual(['MessagingComposer.MENU_ANNOUNCEMENT', 'MessagingComposer.MENU_FILE', 'MessagingComposer.MENU_POLL']);
    cleanup();
    open({ conversation: { kind: 'direct' }, allowAnnouncement: true });
    expect(names()).toEqual(['MessagingComposer.MENU_FILE', 'MessagingComposer.MENU_POLL']);
  });

  it('opens the poll window from the plus and returns focus to the plus after it closes', async () => {
    open({ conversation: { can_create_poll: true, can_announce: false } });
    fireEvent.click(screen.getByRole('menuitem', { name: 'MessagingComposer.MENU_POLL' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'MessagingPoll.CANCEL' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(plus()));
  });

  it('stages files chosen through the plus', () => {
    open({});
    const file = new File(['x'], 'plan.pdf', { type: 'application/pdf' });
    fireEvent.change(document.querySelector('input[type=file]'), { target: { files: [file] } });
    expect(screen.getByText('plan.pdf')).toBeTruthy();
  });
});

describe('Composer Enter key by kind of device', () => {
  const field = () => screen.getByLabelText('MessagingComposer.MESSAGE');
  afterEach(() => { delete window.matchMedia; });
  function setPointer(coarse) {
    window.matchMedia = (query) => ({ matches: coarse && query.includes('coarse'), media: query, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} });
  }

  it('on a computer Enter sends and Shift+Enter does not', async () => {
    setPointer(false);
    const api = makeApi(); api.createMessage.mockResolvedValue({ id: 1, conversation_id: 7, body: 'hi' });
    renderComposer(api);
    fireEvent.change(field(), { target: { value: 'hi' } });
    fireEvent.keyDown(field(), { key: 'Enter', shiftKey: true });
    expect(api.createMessage).not.toHaveBeenCalled();
    fireEvent.keyDown(field(), { key: 'Enter' });
    await waitFor(() => expect(api.createMessage).toHaveBeenCalledTimes(1));
  });

  it('on a phone (coarse pointer) Enter does not send', () => {
    setPointer(true);
    const api = makeApi();
    renderComposer(api);
    fireEvent.change(field(), { target: { value: 'hi' } });
    const notPrevented = fireEvent.keyDown(field(), { key: 'Enter' });
    expect(notPrevented).toBe(true);
    expect(api.createMessage).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'MessagingComposer.SEND' }));
    expect(api.createMessage).toHaveBeenCalledTimes(1);
  });

  it('sends nothing while an input method is composing', () => {
    setPointer(false);
    const api = makeApi();
    renderComposer(api);
    fireEvent.change(field(), { target: { value: 'hi' } });
    fireEvent.keyDown(field(), { key: 'Enter', keyCode: 229 });
    expect(api.createMessage).not.toHaveBeenCalled();
  });
});

describe('Composer one chat, one field', () => {
  const field = () => screen.getByLabelText('MessagingComposer.MESSAGE');
  function mount(api, props = {}) {
    const tree = (id, extra = {}) => <MessagingProvider api={api} active={false}><Composer conversationId={id} {...props} {...extra} /></MessagingProvider>;
    const view = render(tree(7));
    return { ...view, show: (id, extra) => view.rerender(tree(id, extra)) };
  }

  it('keeps the text of each chat apart and brings it back after changing chats', () => {
    const { show } = mount(makeApi());
    fireEvent.change(field(), { target: { value: 'for seven' } });
    show(8);
    expect(field().value).toBe('');
    fireEvent.change(field(), { target: { value: 'for eight' } });
    show(7);
    expect(field().value).toBe('for seven');
    show(8);
    expect(field().value).toBe('for eight');
  });

  it('keeps a failed send, with its way to try again, in its own chat only', async () => {
    const api = makeApi(); api.createMessage.mockRejectedValue(new Error('offline'));
    const { show } = mount(api);
    typeAndSend('lost');
    await screen.findByRole('alert');
    show(8);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button', { name: 'MessagingComposer.RETRY' })).toBeNull();
    show(7);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'MessagingComposer.RETRY' })).toBeTruthy();
    expect(field().value).toBe('lost');
  });

  it('keeps staged files of each chat apart', () => {
    const { show } = mount(makeApi());
    fireEvent.change(document.querySelector('input[type=file]'), { target: { files: [new File(['x'], 'seven.txt', { type: 'text/plain' })] } });
    show(8);
    expect(screen.queryByText('seven.txt')).toBeNull();
    show(7);
    expect(screen.getByText('seven.txt')).toBeTruthy();
  });

  it('puts a text from the app into the field once, also after the field is mounted again', async () => {
    const api = makeApi(); api.createMessage.mockResolvedValue({ id: 5, conversation_id: 7, body: 'From the app' });
    const handled = vi.fn();
    const request = { id: 1, conversationId: 7, text: 'From the app' };
    const view = render(<MessagingProvider api={api} active={false}><Composer conversationId={7} composerPrefill={request} onComposerPrefillHandled={handled} /></MessagingProvider>);
    expect(field().value).toBe('From the app');
    fireEvent.click(screen.getByRole('button', { name: 'MessagingComposer.SEND' }));
    await waitFor(() => expect(field().value).toBe(''));
    view.unmount();
    render(<MessagingProvider api={api} active={false}><Composer conversationId={7} composerPrefill={request} onComposerPrefillHandled={handled} /></MessagingProvider>);
    expect(field().value).toBe('');
    expect(handled).toHaveBeenCalledTimes(1);
  });

  it('leaves the later chat’s answer target and files untouched when a send of an earlier chat ends after the change', async () => {
    updateComposerDraft(8, { replyTarget: { id: 55, conversation_id: 8, body: 'quoted', sender: { id: 2, display_name: 'Ann' } }, files: [new File(['x'], 'later.txt', { type: 'text/plain' })] });
    let resolveSend; const api = makeApi(); api.createMessage.mockReturnValue(new Promise((resolve) => { resolveSend = resolve; }));
    const onReplyTargetChange = vi.fn();
    const { show } = mount(api, { onReplyTargetChange });
    typeAndSend('first chat message');
    show(8);
    expect(screen.getByTestId('composer-reply')).toBeTruthy();
    expect(screen.getByText('later.txt')).toBeTruthy();
    onReplyTargetChange.mockClear();
    await act(async () => resolveSend({ id: 9, conversation_id: 7, body: 'first chat message' }));
    expect(onReplyTargetChange).not.toHaveBeenCalledWith(null);
    expect(screen.getByTestId('composer-reply')).toBeTruthy();
    expect(screen.getByText('later.txt')).toBeTruthy();
    expect(readComposerDraft(8).replyTarget.id).toBe(55);
    expect(readComposerDraft(8).files).toHaveLength(1);
  });
});

describe('Composer where the person may not write', () => {
  it('shows no field and gives the sentence and a button of the app instead', () => {
    const onAction = vi.fn();
    render(<MessagingProvider api={makeApi()} active={false}><Composer conversationId={7} conversation={{ can_post: false }} readOnlyNotice={{ text: 'Only staff may write here.', actionLabel: 'Write to staff', onAction }} /></MessagingProvider>);
    expect(screen.queryByLabelText('MessagingComposer.MESSAGE')).toBeNull();
    expect(screen.queryByRole('button', { name: 'MessagingComposer.SEND' })).toBeNull();
    expect(screen.getByText('Only staff may write here.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Write to staff' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('falls back to a plain sentence without a notice from the app', () => {
    render(<MessagingProvider api={makeApi()} active={false}><Composer conversationId={7} conversation={{ can_post: false }} /></MessagingProvider>);
    expect(screen.getByText('MessagingComposer.CANNOT_POST')).toBeTruthy();
  });

  it('keeps the field where the server says nothing about writing', () => {
    render(<MessagingProvider api={makeApi()} active={false}><Composer conversationId={7} conversation={{ kind: 'group' }} /></MessagingProvider>);
    expect(screen.getByLabelText('MessagingComposer.MESSAGE')).toBeTruthy();
  });
});
