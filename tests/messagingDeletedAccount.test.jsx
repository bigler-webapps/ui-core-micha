// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => {
      const value = options?.sender ?? options?.name;
      return value ? `${key}:${value}` : key;
    },
    i18n: { language: 'en' },
  }),
}));
const realtime = vi.hoisted(() => {
  const handlers = [];
  return {
    handlers,
    subscribe: (envelope, handler) => {
      const entry = { envelope, handler };
      handlers.push(entry);
      return () => { handlers.splice(handlers.indexOf(entry), 1); };
    },
    onReconnect: () => () => {},
  };
});
vi.mock('../src/notifications/realtime', () => ({ useRealtime: () => realtime }));

import { AuthContext } from '../src/auth/AuthContext';
import { Thread } from '../src/messaging/Thread';
import { messagingReducer, useMessaging } from '../src/messaging/MessagingProvider';
import { Composer } from '../src/messaging/Composer';
import { resetComposerDrafts } from '../src/messaging/composerDrafts';
import { ConversationRow } from '../src/messaging/ConversationRow';
import { conversationTitle, lastMessagePreview } from '../src/messaging/conversationPreview';
import { MessageBubble } from '../src/messaging/MessageBubble';
import { messageMenuActions } from '../src/messaging/messageMenuModel';
import { MessagingProvider } from '../src/messaging/MessagingProvider';
import { ReadersDialog } from '../src/messaging/ReadTicks';

const t = (key) => key;
const DELETED = 'MessagingThread.DELETED_ACCOUNT';
const UNKNOWN = 'MessagingThread.UNKNOWN_SENDER';
const DELETED_CHAT = { id: 'conv-1', kind: 'direct', other_user_deleted: true, can_post: false, can_announce: false, can_create_poll: false };
const GROUP = { id: 'conv-3', kind: 'group', title: 'Choir' };

const POLL_MESSAGE = {
  id: 'm1',
  conversation_id: 'conv-1',
  kind: 'poll',
  sender_id: 1,
  created_at: '2026-12-20T10:00:00Z',
  poll: { id: 'p1', question: 'Which day?', allow_multiple: false, options: [{ id: 'a', text: 'Monday', voters: [], vote_count: 0 }] },
};

function makeApi(overrides = {}) {
  return {
    listConversations: vi.fn().mockResolvedValue({ results: [] }),
    listMessages: vi.fn().mockResolvedValue({ results: [] }),
    getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }),
    ...overrides,
  };
}

const provided = (ui, { api = makeApi(), active = false } = {}) => (
  <AuthContext.Provider value={{ user: { id: 1 } }}>
    <MessagingProvider api={api} active={active}>{ui}</MessagingProvider>
  </AuthContext.Provider>
);

const message = (overrides = {}) => ({
  id: 'm1', conversation_id: 'conv-3', kind: 'chat', body: 'Hello', created_at: '2026-12-20T10:00:00Z', sender: null, sender_id: null, ...overrides,
});

beforeEach(() => { resetComposerDrafts(); });
afterEach(() => {
  cleanup();
  realtime.handlers.length = 0;
});

describe('the name of a deleted account', () => {
  it('names the private chat so in the head and the list, whatever the app still holds', () => {
    const resolveManagedLabel = () => 'Max Muster';
    expect(conversationTitle(DELETED_CHAT, t, { resolveManagedLabel })).toBe(DELETED);

    const { container } = render(<ul><ConversationRow conversation={DELETED_CHAT} picture="/max.png" resolveManagedLabel={resolveManagedLabel} /></ul>);
    expect(screen.getByText(DELETED)).toBeTruthy();
    expect(screen.queryByText('Max Muster')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });

  it('keeps the picture and the name of every other chat', () => {
    const chat = { id: 'conv-2', kind: 'direct', other_user: { id: 4, display_name: 'Anna Beispiel' } };
    const { container } = render(<ul><ConversationRow conversation={chat} picture="/anna.png" /></ul>);
    expect(screen.getByText('Anna Beispiel')).toBeTruthy();
    expect(container.querySelector('img')).not.toBeNull();
  });

  it('stands in front of the last message of a group', () => {
    const chat = { ...GROUP, last_message: { excerpt: 'See you', sender: null, sender_deleted: true } };
    const named = (key, options) => (options?.name ? `${options.name}: ${options.text}` : key);
    expect(lastMessagePreview(chat, named, 1)).toBe(`${DELETED}: See you`);
  });

  it('stands at a message, at a quote and at an answer in a group', () => {
    render(provided(
      <MessageBubble
        conversation={GROUP}
        message={message({ sender_deleted: true, quote: { id: 'q1', sender: null, sender_id: null, sender_deleted: true, excerpt: 'Earlier' } })}
      />,
    ));
    expect(screen.getAllByText(DELETED)).toHaveLength(2);
    expect(screen.queryByText(UNKNOWN)).toBeNull();
    cleanup();

    render(provided(
      <MessageBubble conversation={GROUP} message={message({ sender_id: 1 })} replyTo={message({ id: 'm0', sender_deleted: true })} />,
    ));
    expect(screen.getByText(`MessagingThread.REPLY_TO:${DELETED}`)).toBeTruthy();
  });

  it('also covers a copy of the other side loaded before the deletion', () => {
    render(provided(
      <MessageBubble
        conversation={DELETED_CHAT}
        message={message({ conversation_id: 'conv-1', sender_id: 1, quote: { id: 'q1', sender_id: 2, sender: { id: 2, display_name: 'Max Muster' }, excerpt: 'Earlier' } })}
      />,
    ));
    expect(screen.getByText(DELETED)).toBeTruthy();
    expect(screen.queryByText('Max Muster')).toBeNull();
  });

  it('stands in the author line of an announcement', () => {
    render(provided(
      <MessageBubble conversation={GROUP} message={message({ kind: 'announcement', title: 'Rehearsal moved', sender_deleted: true, sender_id: 7 })} />,
    ));
    expect(screen.getByText(`MessagingAnnouncement.FROM:${DELETED}`)).toBeTruthy();
    expect(screen.queryByText(`MessagingAnnouncement.FROM:${UNKNOWN}`)).toBeNull();
  });

  it('stands in the live announcement of a new message of the other side', async () => {
    const day = new Date().toISOString();
    const page = (results) => ({ results, has_older: false, has_newer: false, older_cursor: null, newer_cursor: null });
    const first = message({ id: 'm1', conversation_id: 'c1', sender_id: 2, created_at: day });
    const api = makeApi({
      getConversation: vi.fn().mockResolvedValue({ id: 'c1', kind: 'direct', other_user_deleted: true, is_member: true, first_unread_message_id: null }),
      listMessages: vi.fn().mockImplementation(async (_id, options = {}) => page(options.latest ? [first] : [])),
      markConversationRead: vi.fn().mockResolvedValue({}),
      getReadStatus: vi.fn().mockResolvedValue({}),
    });
    render(provided(<Thread conversationId="c1" />, { api }));
    await waitFor(() => expect(document.querySelector('article[data-message-id="m1"]')).not.toBeNull());

    const arriving = message({ id: 'm2', conversation_id: 'c1', sender_id: 2, sender: { id: 2, display_name: 'Max Muster' }, body: 'Still there?', created_at: day });
    act(() => {
      realtime.handlers.filter((entry) => entry.envelope === 'messaging').forEach((entry) => entry.handler({
        envelope: 'messaging', type: 'message', event_id: 'e1', conversation_id: 'c1', message: arriving,
      }));
    });
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('MessagingThread.ANNOUNCE_NEW'));
    expect(screen.getByRole('status').textContent).toContain(DELETED);
    expect(screen.getByRole('status').textContent).not.toContain('Max Muster');
  });

  it('leaves an unknown sender unknown', () => {
    render(provided(<MessageBubble conversation={GROUP} message={message()} />));
    expect(screen.getByText(UNKNOWN)).toBeTruthy();
    expect(screen.queryByText(DELETED)).toBeNull();
  });

  it('adds no member and no read mark: the window lists what the server still has', async () => {
    const api = makeApi({ getReadStatus: vi.fn().mockResolvedValue({ recipient_detail: [{ user_id: 3, display_name: 'Anna Beispiel', last_read_at: null }] }) });
    render(provided(<ReadersDialog open onClose={() => {}} messageId="m1" message={message({ sender_id: 1 })} conversation={GROUP} />, { api }));
    expect(await screen.findByText('Anna Beispiel')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.queryByText(DELETED)).toBeNull();
  });
});

describe('dropping a refused message', () => {
  const state = {
    messages: {
      'local-r1': { id: 'local-r1', client_request_id: 'r1' },
      'local-r2': { id: 'local-r2', client_request_id: 'r2' },
      m9: { id: 'm9' },
    },
  };

  it('removes the message of that request only', () => {
    const next = messagingReducer(state, { type: 'messageDropped', clientRequestId: 'r1' });
    expect(Object.keys(next.messages)).toEqual(['local-r2', 'm9']);
  });

  it.each([undefined, null, ''])('changes nothing without a request id (%s)', (clientRequestId) => {
    expect(messagingReducer(state, { type: 'messageDropped', clientRequestId })).toBe(state);
  });
});

describe('writing in the chat of a deleted account', () => {
  const field = () => screen.queryByLabelText('MessagingComposer.MESSAGE');

  it('has one sentence instead of the field, also where the app has its own read-only notice', () => {
    render(provided(<Composer conversationId="conv-1" conversation={DELETED_CHAT} readOnlyNotice={{ text: 'App notice' }} />));
    expect(screen.getByRole('status').textContent).toBe('Messaging.ACCOUNT_DELETED');
    expect(field()).toBeNull();
    expect(screen.queryByText('App notice')).toBeNull();
  });

  it('turns into that chat when the server refuses, and leaves a chat with somebody else alone', async () => {
    const api = makeApi({
      listConversations: vi.fn().mockResolvedValue({ results: [
        { id: 'conv-1', kind: 'direct', can_post: true },
        { id: 'conv-2', kind: 'direct', can_post: true },
      ] }),
      createMessage: vi.fn().mockRejectedValue({ response: { status: 403, data: { code: 'Messaging.ACCOUNT_DELETED' } } }),
    });
    const Timeline = () => <output data-testid="cached-messages">{Object.keys(useMessaging().cache.messages).join(',')}</output>;
    const view = render(provided(<><Composer conversationId="conv-1" /><Timeline /></>, { api, active: true }));
    await waitFor(() => expect(api.listConversations).toHaveBeenCalled());
    fireEvent.change(field(), { target: { value: 'Are you there?' } });
    fireEvent.submit(field().closest('form'));

    await waitFor(() => expect(field()).toBeNull());
    // The harness `output` elements have the role "status" too.
    expect(screen.getByText('Messaging.ACCOUNT_DELETED').closest('[role="status"]')).not.toBeNull();
    // The refused message does not stay in the timeline, neither as sent nor as failed.
    expect(screen.getByTestId('cached-messages').textContent).toBe('');

    view.rerender(provided(<Composer conversationId="conv-2" />, { api, active: true }));
    expect(field()).not.toBeNull();
    expect(screen.queryByText('Messaging.ACCOUNT_DELETED')).toBeNull();
  });

  it.each([
    ['a reaction', (context) => context.toggleReaction('m1', '👍', false)],
    ['an edit', (context) => context.editMessage('m1', { body: 'Changed' })],
    ['a poll vote', (context) => context.castPollVote('m1', POLL_MESSAGE.poll, ['a'])],
  ])('turns the chat into the deleted one when the server refuses %s with that code', async (_name, act1) => {
    const refused = () => Promise.reject({ response: { status: 403, data: { code: 'Messaging.ACCOUNT_DELETED' } } });
    const api = makeApi({ addReaction: vi.fn(refused), patchMessage: vi.fn(refused), votePoll: vi.fn(refused) });
    let context;
    const Probe = () => { context = useMessaging(); return null; };
    render(provided(<Probe />, { api }));
    act(() => { context.mergeLoadedMessages([POLL_MESSAGE], {}); });
    expect(context.cache.conversations['conv-1']?.other_user_deleted).toBeUndefined();

    await act(async () => { await expect(act1(context)).rejects.toBeTruthy(); });
    expect(context.cache.conversations['conv-1']).toMatchObject({ other_user_deleted: true, can_post: false });
  });

  it('shows reactions of that chat without letting them be changed, and a poll without letting it be voted on', () => {
    const toggle = vi.fn();
    const votePoll = vi.fn();
    const reacted = message({ id: 'm5', conversation_id: 'conv-1', sender_id: 2, reactions: [{ emoji: '👍', count: 1, reacted: false }] });
    render(provided(<MessageBubble conversation={DELETED_CHAT} message={reacted} />, { api: makeApi({ addReaction: toggle }) }));
    const chip = screen.getByRole('button', { name: 'MessagingReactions.TOGGLE' });
    // A chip is no native button: it says that it is disabled, and the styles take the pointer away.
    expect(chip.getAttribute('aria-disabled')).toBe('true');
    fireEvent.keyDown(chip, { key: 'Enter' });
    expect(toggle).not.toHaveBeenCalled();
    cleanup();

    render(provided(<MessageBubble conversation={DELETED_CHAT} message={{ ...POLL_MESSAGE, sender_id: 2 }} />, { api: makeApi({ votePoll }) }));
    const option = screen.getByRole('radio');
    expect(option.disabled).toBe(true);
    fireEvent.click(option);
    expect(votePoll).not.toHaveBeenCalled();
  });

  it('names the deleted account in the reply target of the field', () => {
    const target = message({ id: 't1', conversation_id: 'conv-3', sender_id: 7, sender_deleted: true, body: 'Earlier words' });
    render(provided(<Composer conversationId="conv-3" conversation={GROUP} replyTarget={target} />));
    const reply = screen.getByTestId('composer-reply');
    expect(reply.textContent).toContain(`MessagingComposer.REPLYING_TO:${DELETED}`);
    expect(reply.textContent).not.toContain(UNKNOWN);
  });

  it('offers no reply, reaction or change there, but deleting an own message', () => {
    const options = { canReply: true, canReact: true, userId: 1 };
    const own = messageMenuActions({ ...options, message: message({ sender_id: 1 }), conversation: DELETED_CHAT, own: true });
    const theirs = messageMenuActions({ ...options, message: message({ sender_deleted: true }), conversation: DELETED_CHAT, own: false });
    expect(own).toEqual(['copy', 'delete']);
    expect(theirs).toEqual(['copy']);
  });
});
