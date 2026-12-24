// @vitest-environment jsdom
// The provider over a session: a failed first vote, the person who changes or signs out, frames for
// chats the page never read, the cursor of the list of chats and `active={false}`.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';

import { AuthContext } from '../src/auth/AuthContext';
import { RealtimeContext } from '../src/notifications/realtime';
import { MessagingProvider, useMessaging } from '../src/messaging/MessagingProvider';

let ctx;
function Probe() { ctx = useMessaging(); return <output data-testid="cache">{JSON.stringify(ctx.cache)}</output>; }
const cache = () => JSON.parse(screen.getByTestId('cache').textContent);
function makeTransport() {
  const handlers = new Set();
  return { subscribe: vi.fn((_envelope, handler) => { handlers.add(handler); return () => handlers.delete(handler); }), onReconnect: vi.fn(() => () => {}), frame: (frame) => act(() => { handlers.forEach((handler) => handler(frame)); }) };
}
function makeApi(extra = {}) {
  return {
    listConversations: vi.fn().mockResolvedValue({ results: [{ id: 1, title: 'A' }] }),
    listMessages: vi.fn().mockResolvedValue({ results: [] }),
    getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }),
    ...extra,
  };
}
function tree({ api, transport, auth = { user: { id: 1 } }, active = true, activeConversationId = 1 }) {
  return (
    <RealtimeContext.Provider value={transport}>
      <AuthContext.Provider value={auth}>
        <MessagingProvider api={api} active={active} activeConversationId={activeConversationId}><Probe /></MessagingProvider>
      </AuthContext.Provider>
    </RealtimeContext.Provider>
  );
}
afterEach(cleanup);

describe('a failed first vote', () => {
  it('goes back to "no vote" on a poll that arrived live and had no vote of the person', async () => {
    const poll = { id: 'p1', options: [{ id: 'o1', vote_count: 0, voters: [] }, { id: 'o2', vote_count: 0, voters: [] }] };
    const api = makeApi({ votePoll: vi.fn().mockRejectedValue(new Error('offline')) });
    const transport = makeTransport();
    render(tree({ api, transport }));
    await waitFor(() => expect(api.listConversations).toHaveBeenCalled());
    transport.frame({ type: 'message', event_id: 'e1', conversation_id: 1, message: { id: 'm1', kind: 'poll', poll } });
    await act(async () => { await ctx.castPollVote('m1', poll, ['o1']).catch(() => {}); });
    expect(cache().messages.m1.poll.voted_option_ids).toEqual([]);
    expect(cache().messages.m1.poll.options[0].vote_count).toBe(0);
  });
});

describe('the signed-in person changes', () => {
  const twoPeople = () => makeApi({
    listConversations: vi.fn().mockResolvedValueOnce({ results: [{ id: 1, title: 'A' }] }).mockResolvedValue({ results: [{ id: 2, title: 'B' }] }),
    getUnreadCount: vi.fn().mockResolvedValueOnce({ unread_count: 3, by_conversation: { 1: 3 } }).mockResolvedValue({ unread_count: 0, by_conversation: {} }),
  });

  it('empties what the previous person had and reads again', async () => {
    const api = twoPeople();
    const transport = makeTransport();
    const view = render(tree({ api, transport, auth: { user: { id: 1 } } }));
    await waitFor(() => expect(cache().conversations['1']).toBeTruthy());
    await waitFor(() => expect(cache().unread.by_conversation['1']).toBe(3));
    transport.frame({ type: 'message', event_id: 'e1', conversation_id: 1, message: { id: 'm1', body: 'private' } });
    expect(cache().messages.m1).toBeTruthy();
    view.rerender(tree({ api, transport, auth: { user: { id: 2 } } }));
    await waitFor(() => expect(cache().conversations['2']).toBeTruthy());
    expect(cache().conversations['1']).toBeUndefined();
    expect(cache().messages.m1).toBeUndefined();
    expect(cache().unread.by_conversation['1']).toBeUndefined();
    expect(api.listConversations).toHaveBeenCalledTimes(2);
  });

  it('empties it on sign-out too, and reads nothing while the provider is not active', async () => {
    const api = twoPeople();
    const transport = makeTransport();
    const view = render(tree({ api, transport, auth: { user: { id: 1 } } }));
    await waitFor(() => expect(cache().conversations['1']).toBeTruthy());
    view.rerender(tree({ api, transport, auth: { user: null }, active: false }));
    await waitFor(() => expect(cache().conversations['1']).toBeUndefined());
    expect(api.listConversations).toHaveBeenCalledTimes(1);
  });

  it('keeps what came in while the sign-in was still loading', async () => {
    const api = twoPeople();
    const transport = makeTransport();
    const view = render(tree({ api, transport, auth: { user: null, loading: true }, active: false }));
    transport.frame({ type: 'message', event_id: 'e1', conversation_id: 1, message: { id: 'm5', body: 'early' } });
    view.rerender(tree({ api, transport, auth: { user: { id: 1 }, loading: false }, active: false }));
    await act(async () => {});
    expect(cache().messages.m5).toBeTruthy();
  });
});

describe('the list of chats', () => {
  it('creates no nameless row for a chat that was put away but the page never read; it reads the head of the list instead', async () => {
    const api = makeApi();
    const transport = makeTransport();
    render(tree({ api, transport }));
    await waitFor(() => expect(cache().conversations['1']).toBeTruthy());
    transport.frame({ type: 'conversation_archived', event_id: 'a1', conversation_id: 9, archived: true });
    expect(cache().conversations['9']).toBeUndefined();
    await waitFor(() => expect(api.listConversations).toHaveBeenCalledTimes(2));
    expect(cache().conversations['9']).toBeUndefined();
  });

  it('does not bring "load more" back after the last page was read and the head of the list is read again', async () => {
    const api = makeApi({
      listConversations: vi.fn().mockImplementation(async (filters = {}) => (filters.cursor === 'p2'
        ? { results: [{ id: 2, title: 'B' }], next_cursor: null }
        : { results: [{ id: 1, title: 'A' }], next_cursor: 'p2' })),
    });
    const transport = makeTransport();
    render(tree({ api, transport }));
    await waitFor(() => expect(cache().cursors.conversations).toBe('p2'));
    await act(async () => { await ctx.loadMoreConversations(); });
    expect(cache().cursors.conversations).toBeNull();
    transport.frame({ type: 'conversation_upsert', event_id: 'u1', conversation_id: 1, id: 1, last_message_at: '2026-08-01T12:00:00Z' });
    await waitFor(() => expect(api.listConversations).toHaveBeenCalledTimes(3));
    await act(async () => {});
    expect(cache().cursors.conversations).toBeNull();
  });

  it('does not ask for put-away chats while the provider is not active, and asks with the flag once it is', async () => {
    const api = makeApi();
    const transport = makeTransport();
    const view = render(tree({ api, transport, active: false }));
    await act(async () => { await ctx.showArchivedConversations(true); });
    expect(api.listConversations).not.toHaveBeenCalled();
    view.rerender(tree({ api, transport, active: true }));
    await waitFor(() => expect(api.listConversations).toHaveBeenCalledWith(expect.objectContaining({ include_archived: true })));
  });
});
