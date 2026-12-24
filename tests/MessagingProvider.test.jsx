// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';

import { RealtimeContext } from '../src/notifications/realtime';
import { MessagingProvider, useMessaging } from '../src/messaging/MessagingProvider';

function Harness() { const { cache } = useMessaging(); return <output data-testid="cache">{JSON.stringify(cache)}</output>; }
function makeTransport() {
  const handlers = new Set(); const reconnectHandlers = new Set();
  return { subscribe: vi.fn((_envelope, handler) => { handlers.add(handler); return () => handlers.delete(handler); }), onReconnect: vi.fn((handler) => { reconnectHandlers.add(handler); return () => reconnectHandlers.delete(handler); }), frame: (frame) => handlers.forEach((handler) => handler(frame)), reconnect: () => reconnectHandlers.forEach((handler) => handler()) };
}
function renderProvider({ transport = makeTransport(), api, activeConversationId = 1, active } = {}) {
  const props = { api, activeConversationId, ...(active === undefined ? {} : { active }) };
  render(<RealtimeContext.Provider value={transport}><MessagingProvider {...props}><Harness /></MessagingProvider></RealtimeContext.Provider>);
  return transport;
}
const cache = () => JSON.parse(screen.getByTestId('cache').textContent);
afterEach(cleanup);

describe('MessagingProvider', () => {
  it('deduplicates repeated event IDs and only changes the affected message slice', async () => {
    const api = { listConversations: vi.fn().mockResolvedValue({ results: [{ id: 1 }, { id: 2 }] }), listMessages: vi.fn().mockResolvedValue({ results: [{ id: 10, conversation_id: 2, body: 'unchanged' }] }), getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }) };
    const transport = renderProvider({ api }); await waitFor(() => expect(api.listConversations).toHaveBeenCalled());
    const frame = { envelope: 'messaging', type: 'message', event_id: 'once', conversation_id: 1, message: { id: 11, body: 'new' } };
    act(() => { transport.frame(frame); transport.frame(frame); });
    expect(Object.keys(cache().messages)).toEqual(['10', '11']);
    expect(cache().messages['10'].body).toBe('unchanged');
  });

  it('refetches list, active thread and unread state when Layer 1 reconnects', async () => {
    const api = { listConversations: vi.fn().mockResolvedValue({ results: [] }), listMessages: vi.fn().mockResolvedValue({ results: [] }), getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }) };
    const transport = renderProvider({ api }); await waitFor(() => expect(api.listMessages).toHaveBeenCalledTimes(1));
    await act(async () => transport.reconnect());
    await waitFor(() => { expect(api.listConversations).toHaveBeenCalledTimes(2); expect(api.listMessages).toHaveBeenLastCalledWith(1); expect(api.getUnreadCount).toHaveBeenCalledTimes(2); });
  });

  describe('put away and brought back', () => {
    const listApi = (results) => ({ listConversations: vi.fn().mockResolvedValue({ results }), listMessages: vi.fn().mockResolvedValue({ results: [] }), getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }) });

    it('a conversation_archived frame with archived true puts the chat away', async () => {
      const api = listApi([{ id: 1, title: 'A' }]);
      const transport = renderProvider({ api }); await waitFor(() => expect(cache().conversations['1']).toBeTruthy());
      act(() => transport.frame({ envelope: 'messaging', type: 'conversation_archived', event_id: 'a1', conversation_id: 1, archived: true }));
      expect(cache().conversations['1'].archived).toBe(true);
      expect(cache().conversations['1'].archived_at).toBeTruthy();
    });

    it('a conversation_archived frame with archived false brings the chat back, it never counts as put away', async () => {
      const api = listApi([{ id: 1, title: 'A', archived: true, archived_at: '2026-08-01T00:00:00Z' }]);
      const transport = renderProvider({ api }); await waitFor(() => expect(cache().conversations['1']).toBeTruthy());
      act(() => transport.frame({ envelope: 'messaging', type: 'conversation_archived', event_id: 'a2', conversation_id: 1, archived: false }));
      expect(cache().conversations['1'].archived).toBe(false);
      expect(cache().conversations['1'].archived_at).toBeNull();
      expect(cache().conversations['1'].title).toBe('A');
    });

    it('reads the first page again for a chat brought back that the page never read', async () => {
      const api = listApi([{ id: 1, title: 'A' }]);
      const transport = renderProvider({ api }); await waitFor(() => expect(api.listConversations).toHaveBeenCalledTimes(1));
      api.listConversations.mockResolvedValue({ results: [{ id: 1, title: 'A' }, { id: 9, title: 'Back again', archived: false }] });
      act(() => transport.frame({ envelope: 'messaging', type: 'conversation_archived', event_id: 'a3', conversation_id: 9, archived: false }));
      await waitFor(() => expect(cache().conversations['9']?.title).toBe('Back again'));
      expect(cache().conversations['9'].archived).toBe(false);
    });
  });

  it('reads the first page of chats again after a conversation_upsert that may change the order', async () => {
    const api = { listConversations: vi.fn().mockResolvedValue({ results: [{ id: 1, title: 'A', last_message_at: '2026-08-01T09:00:00Z' }] }), listMessages: vi.fn().mockResolvedValue({ results: [] }), getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }) };
    const transport = renderProvider({ api }); await waitFor(() => expect(api.listConversations).toHaveBeenCalledTimes(1));
    act(() => transport.frame({ envelope: 'messaging', type: 'conversation_upsert', event_id: 'u1', conversation_id: 1, id: 1, last_message_at: '2026-08-01T12:00:00Z' }));
    await waitFor(() => expect(api.listConversations).toHaveBeenCalledTimes(2));
  });

  it('keeps the cursor of the later page when a conversation_upsert makes it read the first page again', async () => {
    let probe;
    function CursorProbe() { probe = useMessaging(); return <output data-testid="cache">{JSON.stringify(probe.cache)}</output>; }
    const api = {
      listConversations: vi.fn().mockImplementation(async (filters = {}) => (filters.cursor === 'p2'
        ? { results: [{ id: 2, title: 'B' }], next_cursor: 'p3' }
        : { results: [{ id: 1, title: 'A', last_message_at: '2026-08-01T09:00:00Z' }], next_cursor: 'p2' })),
      listMessages: vi.fn().mockResolvedValue({ results: [] }),
      getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }),
    };
    const transport = makeTransport();
    render(<RealtimeContext.Provider value={transport}><MessagingProvider api={api} activeConversationId={1}><CursorProbe /></MessagingProvider></RealtimeContext.Provider>);
    await waitFor(() => expect(cache().cursors.conversations).toBe('p2'));
    await act(async () => { await probe.loadMoreConversations(); });
    expect(cache().cursors.conversations).toBe('p3');
    act(() => transport.frame({ envelope: 'messaging', type: 'conversation_upsert', event_id: 'u2', conversation_id: 1, id: 1, last_message_at: '2026-08-01T12:00:00Z' }));
    await waitFor(() => expect(api.listConversations).toHaveBeenCalledTimes(3));
    await act(async () => {});
    // The first page answered "p2" again, but the pages already read stay read.
    expect(cache().cursors.conversations).toBe('p3');
    expect(Object.keys(cache().conversations).sort()).toEqual(['1', '2']);
  });

  it('does not call the authenticated-only REST surface while active=false, and starts fetching once it flips true', async () => {
    const api = { listConversations: vi.fn().mockResolvedValue({ results: [] }), listMessages: vi.fn().mockResolvedValue({ results: [] }), getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }) };
    const transport = makeTransport();
    const { rerender } = render(<RealtimeContext.Provider value={transport}><MessagingProvider api={api} activeConversationId={1} active={false}><Harness /></MessagingProvider></RealtimeContext.Provider>);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(api.listConversations).not.toHaveBeenCalled();
    expect(api.listMessages).not.toHaveBeenCalled();
    expect(api.getUnreadCount).not.toHaveBeenCalled();

    rerender(<RealtimeContext.Provider value={transport}><MessagingProvider api={api} activeConversationId={1} active><Harness /></MessagingProvider></RealtimeContext.Provider>);
    await waitFor(() => expect(api.listConversations).toHaveBeenCalledTimes(1));
  });
});
